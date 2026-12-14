import {useCallback,useEffect,useState} from "react";
import {useFocusEffect} from "expo-router";
import {captureMessageScope,assertMessageScope,readMessageScope,type MessageScope} from "../lib/message-session";
import {requireSupabase} from "../lib/supabase";
import {contactCount} from "../lib/professional-contacts";
import {readSharedCover,type SharedCover} from "../lib/jcard-shared-cover";
import {refreshOwnJCardAppearances} from "../lib/jcard-appearance";
import {readOwnAppearanceMemory,readOwnCoverMemory,readOwnCountsMemory,rememberOwnCover,rememberOwnCounts,type OwnAppearancePair,type OwnCounts} from "../lib/own-profile-memory";

type Presentation={scope:MessageScope;appearance:OwnAppearancePair;cover:SharedCover;counts:OwnCounts};
const matches=(value:Presentation|null,scope?:MessageScope|null)=>!!value&&!!scope&&value.scope.owner===scope.owner&&value.scope.session===scope.session;
/** An early scheduling hint, not permission to render a card. Each protected
 * read still verifies the scope in the server and profile rendering checks the workspace. */
export function useOwnProfileReadScope(authSession:string|null){
 const [scope,setScope]=useState<MessageScope|null>(null);
 useEffect(()=>{
  let active=true;
  if(authSession)void readMessageScope().then(candidate=>{
   if(active&&candidate.session===authSession)setScope(candidate);
  }).catch(()=>{if(active)setScope(null);});
  return()=>{active=false;};
 },[authSession]);
 return authSession&&scope?.session===authSession?scope:null;
}
export async function loadOwnProfileCounts(scope:MessageScope):Promise<OwnCounts>{
 const [followers,contacts]=await Promise.all([
  requireSupabase().from("profile_follows" as never).select("*",{head:true,count:"exact"}).eq("followed_id",scope.owner),
  contactCount(scope.owner)
 ]);
 if(followers.error)throw Error("No se pudieron cargar los contadores.");
 await assertMessageScope(scope);
 return {followers:followers.count,contacts};
}
/** One commit for the whole cosmetic header. Existing same-session snapshot stays
 * visible during refresh; never substitute original or zero values on cold load. */
export function useOwnProfilePresentation(scope?:MessageScope|null){
 const [state,setState]=useState<Presentation|null>(null),[error,setError]=useState(""),[version,setVersion]=useState(0);
 const reload=useCallback(()=>setVersion(n=>n+1),[]);
 const current=matches(state,scope)?state:null;
 useFocusEffect(useCallback(()=>{
  if(!scope)return;
  let live=true;
  const expected=scope,owner=scope.owner;
  setError("");
  const timer=setTimeout(()=>{if(live){live=false;setError("No se pudo completar la carga del perfil. Reintenta.");}},20000);
  void(async()=>{
   try{
    const [appearance,cover,counts]=await Promise.all([readOwnAppearanceMemory(owner,expected),readOwnCoverMemory(owner,expected),readOwnCountsMemory(owner,expected)]);
    if(!live)return;
    if(appearance&&cover&&counts&&(!cover.path||cover.url))setState({scope:expected,appearance,cover,counts});
    const verified=await captureMessageScope(expected);
    const [nextAppearance,nextCover,nextCounts]=await Promise.all([refreshOwnJCardAppearances(owner,verified),readSharedCover(owner,verified),loadOwnProfileCounts(verified)]);
    if(!live)return;
    await Promise.all([rememberOwnCover(owner,verified,nextCover),rememberOwnCounts(owner,verified,nextCounts)]);
    await assertMessageScope(verified);
    if(live)setState({scope:verified,appearance:nextAppearance,cover:nextCover,counts:nextCounts});
   }catch(e){if(live)setError(e instanceof Error?e.message:"No se pudo cargar el perfil.");}
   finally{clearTimeout(timer);}
  })();
  return()=>{live=false;clearTimeout(timer);};
 },[scope?.owner,scope?.session,version]));
 const updateCover=useCallback((cover:SharedCover,origin:MessageScope)=>setState(old=>matches(old,origin)?{...old!,cover}:old),[]);
 const updateCounts=useCallback((counts:OwnCounts,origin:MessageScope)=>setState(old=>matches(old,origin)?{...old!,counts}:old),[]);
 return {current,error,reload,updateCover,updateCounts};
}

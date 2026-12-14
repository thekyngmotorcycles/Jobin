import AsyncStorage from "@react-native-async-storage/async-storage";
import {createContext,useCallback,useContext,useEffect,useRef,useState,type ReactNode} from "react";
import {router,usePathname} from "expo-router";
import {useAuthSessionKey} from "../components/AuthGate";
import {requireSupabase} from "../lib/supabase";
import {sessionMarkerKey} from "../lib/session-lifetime";
import {assertAccountOwner} from "../lib/account-scope";
import {serializePrivateWrite} from "../lib/private-write-queue";
import {createVideoSectionPreference,videoSectionForPath,videoSectionKey,videoSectionRoute,type VideoSection} from "../lib/video-section-preference";
import type {MessageScope} from "../lib/message-session";
const preference=createVideoSectionPreference(AsyncStorage,async scope=>{await assertAccountOwner(scope.owner,scope.session);});
const Context=createContext<{openVideos:()=>void;formatMenuSection:VideoSection|null;toggleFormatMenu:(section:VideoSection)=>void;closeFormats:()=>void;openHomeFlash:(post:string)=>void;homeFlash:boolean;returnToHome:()=>void}>({openVideos:()=>{},formatMenuSection:null,toggleFormatMenu:()=>{},closeFormats:()=>{},openHomeFlash:()=>{},homeFlash:false,returnToHome:()=>{}});
export function useVideoSectionNavigation(){return useContext(Context);}
/** AuthGate remounts this provider on session changes. Only the generic Videos
 * action consults preferences. Explicit links and switches always use their routes.
 */
export function VideoSectionNavigationProvider({children}:{children:ReactNode}){
 const authKey=useAuthSessionKey(),path=usePathname();
 const active=useRef(false),currentPath=useRef(path),request=useRef(0);
 const queue=useRef<Promise<unknown>>(Promise.resolve());
 // Temporary UI only: no account storage, no resurrection of the retired pin.
 const [formatMenuSection,setFormatMenuSection]=useState<VideoSection|null>(null);
 const closeFormats=useCallback(()=>setFormatMenuSection(null),[]);
 const toggleFormatMenu=useCallback((section:VideoSection)=>{
  if(videoSectionForPath(currentPath.current)!==section)return;
  setFormatMenuSection(previous=>previous===section?null:section);
 },[]);
 useEffect(()=>{closeFormats();},[path,authKey,closeFormats]);
 const [homeOrigin,setHomeOrigin]=useState<string|null>(null);
 const homeFlash=!!authKey&&homeOrigin===authKey&&videoSectionForPath(path)==="videos";
 useEffect(()=>{if(videoSectionForPath(path)!=="videos")setHomeOrigin(null);},[path]);
 const openHomeFlash=useCallback((post:string)=>{if(!authKey||!active.current||!post||!(currentPath.current==="/"||currentPath.current==="/(tabs)"))return;request.current++;setHomeOrigin(authKey);router.navigate({pathname:"/(tabs)/videos",params:{post}});},[authKey]);
 const returnToHome=useCallback(()=>{if(!homeFlash)return;setHomeOrigin(null);router.navigate("/(tabs)");},[homeFlash]);
 if(currentPath.current!==path){currentPath.current=path;request.current++;}
 useEffect(()=>{active.current=true;return()=>{active.current=false;request.current++;};},[]);
 const enqueue=useCallback((task:()=>Promise<void>)=>{
  const next=queue.current.then(task,task);
  queue.current=next.catch(()=>{});
  return next;
 },[]);
 const boundScope=useCallback(async():Promise<MessageScope>=>{
  if(!authKey||!active.current)throw Error("Sesión no disponible.");
  const {data,error}=await requireSupabase().auth.getSession();
  const session=data.session;
  if(error||!session||sessionMarkerKey(session.user.id,session.access_token)!==authKey)throw Error("La sesión cambió.");
  const scope={owner:session.user.id,session:authKey};
  await assertAccountOwner(scope.owner,scope.session);
  if(!active.current)throw Error("La navegación cambió.");
  return scope;
 },[authKey]);
 useEffect(()=>{
  const section=videoSectionForPath(path);
  if(!authKey||!section)return;
  void enqueue(async()=>{
   const scope=await boundScope();
   await serializePrivateWrite(videoSectionKey(scope.owner),async()=>{
    if(!active.current)return;
    await preference.write(scope,section);
   });
  }).catch(()=>{});
 },[authKey,path,enqueue,boundScope]);
 const openVideos=useCallback(()=>{
  closeFormats();
  if(!authKey||videoSectionForPath(currentPath.current))return;
  const ticket=++request.current,from=currentPath.current;
  void enqueue(async()=>{
   const scope=await boundScope();
   const section=await serializePrivateWrite(videoSectionKey(scope.owner),()=>preference.read(scope));
   await assertAccountOwner(scope.owner,scope.session);
   if(!active.current||request.current!==ticket||currentPath.current!==from)return;
   if(section==="videos")router.navigate({pathname:videoSectionRoute(section),params:{post:""}});
   else router.navigate(videoSectionRoute(section));
  }).catch(()=>{});
 },[authKey,enqueue,boundScope,closeFormats]);
 return <Context.Provider value={{openVideos,formatMenuSection,toggleFormatMenu,closeFormats,openHomeFlash,homeFlash,returnToHome}}>{children}</Context.Provider>;
}

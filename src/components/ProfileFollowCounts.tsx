import {JCardMaterialColumns,JCardMaterialText} from "./JCardMaterialDetails";
import {Ionicons} from "@expo/vector-icons";
import {router,useFocusEffect} from "expo-router";
import {createContext,useContext,useCallback,useImperativeHandle,useRef,useState,type Ref,type ReactNode} from "react";
import {CardFlipInteractionContext} from "./BusinessCard3D";
import {Pressable,Text,TextInput,View,type LayoutChangeEvent} from "react-native";
import {requireSupabase} from "../lib/supabase";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {contactCount,myContacts,replyContactRequest,removeContactRequest,type ContactPerson} from "../lib/professional-contacts";
import {rememberOwnCounts,type OwnCounts} from "../lib/own-profile-memory";
import {PageState,useUi} from "./ui";
import {BottomSheet} from "./social-ui";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {AccountAvatar} from "./AccountAvatar";
import {jobeenTokens} from "../theme/jobeen";
import {useTheme} from "../state/ThemeProvider";

const lists=["followers","following","contacts"] as const;
type ListType=typeof lists[number];
const networkTabs=lists.map(option=>({id:option,label:option==="followers"?"Seguidores":option==="following"?"Siguiendo":"Contactos"}));
type Connection={id:string;name:string;following:boolean};
export type ProfileContactsHandle={openContacts:(expectedOwner:string)=>void};
type CountSummary={followers:number|null;contacts:number};
const ProfileCountContext=createContext<{counts:CountSummary|null;isOwner:boolean;openList:(kind:ListType)=>void}|null>(null);
/** Two visual rows can share one provider; no network or private lists in either face. */
export function ProfileConnectionCountRow({ink,muted,line,numberSize=14,labelSize=12,divider=true,inlineFollowersWidth="50%"}:{
 ink?:string;muted?:string;line?:string;numberSize?:number;labelSize?:number;divider?:boolean;inlineFollowersWidth?:number|"50%";
}){
 const context=useContext(ProfileCountContext),markInteractive=useContext(CardFlipInteractionContext);
 const {colors}=useUi(),{theme}=useTheme(),jt=jobeenTokens(theme);
 const [followersEnd,setFollowersEnd]=useState<number|null>(null);
 if(!context)return null;
 const {counts,isOwner,openList}=context;
 const count= (item:{id:"followers"|"contacts";label:string;value?:number|null},onLayout?:(event:LayoutChangeEvent)=>void)=>
  <Pressable accessibilityRole={isOwner?"button":undefined} accessibilityLabel={item.label+": "+(item.value??"no disponible")+(isOwner?", ver lista":"")}
   disabled={!isOwner} onTouchStart={isOwner?()=>markInteractive?.():undefined} onPress={event=>{event.stopPropagation();openList(item.id);}}
   onLayout={onLayout}
   style={{maxWidth:"100%",minWidth:JOBEEN_CONTROL.touchTarget,minHeight:JOBEEN_CONTROL.touchTarget,
    alignItems:!divider&&item.id==="contacts"?"flex-start":"center",justifyContent:"center",paddingHorizontal:divider?4:0}}>
   {!divider?<Text testID={"profile-inline-"+item.id} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={2} style={{maxWidth:"100%",fontSize:labelSize,color:muted??colors.muted,textAlign:"center",includeFontPadding:false}}><Text style={{fontSize:numberSize,fontWeight:"600",color:ink??colors.ink}}>{item.value==null?"—":new Intl.NumberFormat("es",item.value>=1000?{notation:"compact",maximumFractionDigits:1}:{}).format(item.value)}</Text>{" "}{item.label}</Text>:<>
   <JCardMaterialText inkRole="primary" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85} maxFontSizeMultiplier={divider?undefined:2} style={{fontSize:numberSize,fontWeight:"800",color:ink??colors.ink}}>{item.value==null?"—":new Intl.NumberFormat("es").format(item.value)}</JCardMaterialText>
   <JCardMaterialText maxFontSizeMultiplier={divider?undefined:2} numberOfLines={divider?undefined:1} style={{fontSize:labelSize,color:muted??colors.muted,textAlign:"center"}}>{item.label}</JCardMaterialText></>}
  </Pressable>;
 const followers={id:"followers",label:counts?.followers===1?"Seguidor":"Seguidores",value:counts?.followers} as const;
 const contacts={id:"contacts",label:counts?.contacts===1?"Contacto":"Contactos",value:counts?.contacts} as const;
 if(divider)return <JCardMaterialColumns id="jcard-connections" line={line??jt.line} first={count(followers)} second={count(contacts)}/>;
 return <View testID="jcard-connections" style={{width:"100%"}}>
  <View pointerEvents="box-none" style={{width:inlineFollowersWidth,alignItems:"center"}}>
   {count(followers,({nativeEvent:{layout:{x,width}}})=>setFollowersEnd(x+width))}
  </View>
  {/* Use the spare room to the right without moving the followers' original anchor. */}
  <View pointerEvents="box-none" style={{position:"absolute",top:0,bottom:0,
   left:followersEnd===null?inlineFollowersWidth:followersEnd+11.5,right:0,justifyContent:"center"}}>
   {count(contacts)}
  </View>
 </View>;
}

type ProfileFollowCountsProps={userId:string;refreshKey?:number;contactsMenuRef?:Ref<ProfileContactsHandle>;children?:ReactNode;countsInCard?:boolean;expectedScope?:MessageScope|null;ownCounts?:OwnCounts;onOwnCountsChange?:(counts:OwnCounts,scope:MessageScope)=>void};
export function ProfileFollowCounts(props:ProfileFollowCountsProps){
 // A new target or verified session must never inherit a previous owner's sheet or rows.
 const key=JSON.stringify([props.userId,props.expectedScope?.owner??null,props.expectedScope?.session??null,!!props.countsInCard]);
 return <ScopedProfileFollowCounts key={key} {...props}/>;
}
function ScopedProfileFollowCounts({userId,refreshKey=0,contactsMenuRef,children,countsInCard=false,expectedScope,ownCounts,onOwnCountsChange}:ProfileFollowCountsProps){
 const {colors,s}=useUi();
 const scopeRef=useRef<MessageScope|null>(null),countRevision=useRef(0),listRevision=useRef(0);
 const [summary,setSummary]=useState<{target:string;viewer:string;followers:number|null;contacts:number}|null>(null);
 const managed=!!ownCounts&&expectedScope?.owner===userId;
 const counts=managed&&ownCounts?{...ownCounts,target:userId,viewer:userId}:summary?.target===userId?summary:null;
 const viewer=counts?.viewer??"";
 const [sheet,setSheet]=useState(false);
 const [tab,setTab]=useState<ListType>("followers");
 const [rows,setRows]=useState<Connection[]>([]);
 const [contactRows,setContactRows]=useState<ContactPerson[]>([]);
 const [query,setQuery]=useState("");
 const [loading,setLoading]=useState(false);
 const [busy,setBusy]=useState("");
 const [error,setError]=useState("");
 const [pendingRemove,setPendingRemove]=useState<{person:ContactPerson;scope:MessageScope}|null>(null);
 const contactMutation=useRef<object|null>(null);
 const refreshCounts=useCallback(async()=>{
  const generation=++countRevision.current;
  if(!userId||(countsInCard&&!expectedScope))return;
  try{
   const db=requireSupabase();
   const scope=await captureMessageScope(expectedScope??undefined);
   // Only request the two counts actually rendered. Following is loaded on demand in My network.
   const [followers,contacts]=await Promise.all([
    db.from("profile_follows" as never).select("*",{head:true,count:"exact"}).eq("followed_id",userId),
    contactCount(userId)
   ]);
   if(followers.error)throw new Error("No se pudieron cargar los contadores.");
   await assertMessageScope(scope);
   if(countRevision.current===generation){scopeRef.current=scope;setSummary({target:userId,viewer:scope.owner,followers:followers.count,contacts});if(managed&&scope.owner===userId){const value={followers:followers.count,contacts};await rememberOwnCounts(userId,scope,value);if(countRevision.current===generation)onOwnCountsChange?.(value,scope);}}
  }catch{if(countRevision.current===generation){scopeRef.current=null;setSummary(null);}}
 },[userId,countsInCard,expectedScope?.owner,expectedScope?.session,managed,onOwnCountsChange]);
 // Focus and explicit refresh share one trigger; do not also request on mount.
 useFocusEffect(useCallback(()=>{if(managed&&expectedScope)scopeRef.current=expectedScope;else void refreshCounts();return()=>{scopeRef.current=null;countRevision.current++;listRevision.current++;setSummary(null);setSheet(false);setPendingRemove(null);contactMutation.current=null;setBusy("");setRows([]);setContactRows([]);};},[refreshCounts,refreshKey,managed,expectedScope?.owner,expectedScope?.session]));
 const isOwner=!!viewer&&viewer===userId;

 async function loadConnections(kind:ListType){
  const scope=scopeRef.current,generation=++listRevision.current;
  if(!isOwner||!scope||scope.owner!==userId)return;
  const active=()=>listRevision.current===generation&&scopeRef.current?.session===scope.session;
  setLoading(true);setError("");setRows([]);setContactRows([]);
  try{
   await captureMessageScope(scope);
   if(kind==="contacts"){
    const contacts=await myContacts(scope);
    if(active())setContactRows(contacts);
    return;
   }
   const db=requireSupabase();
   const col=kind==="followers"?"followed_id":"follower_id";
   const other=kind==="followers"?"follower_id":"followed_id";
   const {data:links,error:linkError}=await db.from("profile_follows" as never)
    .select("follower_id,followed_id,created_at").eq(col,userId)
    .order("created_at",{ascending:false}).limit(200);
   if(linkError)throw linkError;
   const ids=(links??[]).map((item:any)=>item[other] as string);
   if(!ids.length){if(active())setRows([]);return;}
   await assertMessageScope(scope);
   const [names,following]=await Promise.all([
    db.from("profiles").select("id,display_name").in("id",ids),
    db.from("profile_follows" as never).select("followed_id").eq("follower_id",viewer)
   ]);
   if(names.error||following.error)throw names.error??following.error;
   const byId=new Map((names.data??[]).map(x=>[x.id,x.display_name]));
   const followed=new Set(((following.data??[]) as unknown as {followed_id:string}[]).map(x=>x.followed_id));
   await assertMessageScope(scope);
   if(active())setRows(ids.map(id=>({id,name:byId.get(id)??"Usuario de Jobeen",following:followed.has(id)})));
  }catch(e){if(active())setError(e instanceof Error?e.message:"No se pudieron cargar las conexiones.");}
  finally{if(active())setLoading(false);}
 }
 function openList(kind:ListType){
  if(!isOwner)return;
  setTab(kind);setQuery("");setSheet(true);void loadConnections(kind);
 }
 useImperativeHandle(contactsMenuRef,()=>({openContacts(expectedOwner){if(expectedOwner===userId&&isOwner&&scopeRef.current?.owner===expectedOwner)openList("contacts");}}));
 async function toggleFollow(person:Connection){
  const scope=scopeRef.current;if(!scope||scope.owner!==viewer||scope.owner!==userId)return;
  setError("");
  try{
   const db=requireSupabase();
   await captureMessageScope(scope);
   if(scopeRef.current?.session!==scope.session)return;
   const request=person.following?
    db.from("profile_follows" as never).delete().eq("follower_id",viewer).eq("followed_id",person.id):
    db.from("profile_follows" as never).insert({follower_id:viewer,followed_id:person.id} as never);
   const {error:followError}=await request;
   if(followError)throw followError;
   await assertMessageScope(scope);
   if(scopeRef.current?.session!==scope.session)return;
   setRows(current=>current.map(row=>row.id===person.id?{...row,following:!person.following}:row));
   void refreshCounts();
  }catch(e){setError(e instanceof Error?e.message:"No se pudo actualizar el seguimiento.");}
 }
 async function contactAction(person:ContactPerson,approve?:boolean,expectedScope=scopeRef.current){
  const scope=expectedScope;
  if(!scope||scopeRef.current?.session!==scope.session||scope.owner!==userId||contactMutation.current)return false;
  const operation={};contactMutation.current=operation;setBusy(person.requestId);setError("");
  const active=()=>contactMutation.current===operation&&scopeRef.current?.session===scope.session;
  try{
   await captureMessageScope(scope);if(!active())return false;
   if(person.direction==="incoming")await replyContactRequest(person.requestId,approve===true,scope);
   else await removeContactRequest(person.requestId,scope);
   if(!active())return false;
   await loadConnections("contacts");
   if(!active())return false;
   await refreshCounts();
   return active();
  }catch(e){if(active())setError(e instanceof Error?e.message:"No se pudo actualizar la relación profesional.");return false;}
  finally{if(contactMutation.current===operation){contactMutation.current=null;setBusy("");}}
 }
 function confirmRemove(person:ContactPerson){
  const scope=scopeRef.current;if(!scope||scope.owner!==userId||person.direction!=="accepted"||contactMutation.current)return;
  setError("");setPendingRemove({person,scope});
 }
 async function removeConfirmed(){
  if(!pendingRemove)return;
  const request=pendingRemove,{person,scope}=request;
  if(await contactAction(person,undefined,scope))setPendingRemove(current=>current===request?null:current);
 }
 function changeTab(next:ListType){setTab(next);setQuery("");void loadConnections(next);}
 const visible=rows.filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase()));
 const visibleContacts=contactRows.filter(r=>r.name.toLowerCase().includes(query.trim().toLowerCase()));
 return <ProfileCountContext.Provider value={{counts,isOwner,openList}}>
  {children}
  {!countsInCard&&<ProfileConnectionCountRow/>}
  <BottomSheet visible={sheet&&!pendingRemove} onClose={()=>{if(!contactMutation.current)setSheet(false);}} title="Mi red">
   <View style={{gap:12,paddingVertical:8}}>
    <ProfileSegmentedSelector options={networkTabs} value={tab} onSelect={changeTab} label="Mi red" testID="profile-network-tabs"/>
    <TextInput accessibilityLabel="Buscar en mi red" value={query} onChangeText={setQuery} placeholder="Buscar personas" placeholderTextColor={colors.muted} style={s.formInput}/>
    {loading&&<PageState kind="loading"/>}
    {!!error&&<PageState kind="error" message={error}/>}
    {!loading&&!error&&!(tab==="contacts"?visibleContacts:visible).length&&<PageState kind="empty"
     message={query.trim()?"No se encontraron personas.":tab==="contacts"?"Aún no tienes contactos ni solicitudes.":"Todavía no hay personas en esta lista."}/>}
    {tab==="contacts"?visibleContacts.map(person=><View key={person.requestId} style={[s.row,{minHeight:60}]}>
     <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de "+person.name}
      onPress={()=>{setSheet(false);router.push({pathname:"/jcard",params:{user:person.id}});}}
      style={{flexGrow:1,flexShrink:1,flexBasis:152,minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:8}}>
      <AccountAvatar accountId={person.id} fallbackName={person.name} size={38}/>
      <View style={{flex:1,gap:2}}>
       <Text numberOfLines={1} style={[s.text,{fontWeight:"600"}]}>{person.name}</Text>
       <Text style={s.muted}>{person.direction==="incoming"?"Solicita conectar":person.direction==="outgoing"?"Pendiente de aceptación":"Contacto profesional"}</Text>
      </View>
     </Pressable>
     {person.direction==="incoming"?<View style={{flexDirection:"row",gap:4}}>
      <Pressable accessibilityRole="button" accessibilityLabel={"Aceptar invitación de "+person.name} disabled={!!busy}
       onPress={()=>void contactAction(person,true)} style={[s.button,{minWidth:JOBEEN_CONTROL.touchTarget,paddingHorizontal:9},!!busy&&s.disabledButton]}>
       <Ionicons name="checkmark" size={18} color={busy?colors.onDisabled:colors.onPrimary}/>
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={"Rechazar invitación de "+person.name} disabled={!!busy}
       onPress={()=>void contactAction(person,false)} style={[s.button,s.secondary,{minWidth:JOBEEN_CONTROL.touchTarget,paddingHorizontal:9},!!busy&&s.disabledButton]}>
       <Ionicons name="close" size={18} color={busy?colors.onDisabled:colors.ink}/>
      </Pressable>
     </View>:<Pressable accessibilityRole="button" disabled={!!busy}
      accessibilityLabel={person.direction==="outgoing"?"Cancelar solicitud de "+person.name:"Eliminar contacto "+person.name}
      onPress={()=>person.direction==="outgoing"?void contactAction(person):confirmRemove(person)}
      style={[s.button,s.secondary,!!busy&&s.disabledButton]}>
      <Text style={[s.buttonText,s.secondaryText,!!busy&&s.disabledButtonText]}>{person.direction==="outgoing"?"Cancelar":"Eliminar"}</Text>
     </Pressable>}
    </View>):visible.map(person=><View key={person.id} style={[s.row,{minHeight:58}]}>
     <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de "+person.name} onPress={()=>{setSheet(false);router.push({pathname:"/jcard",params:{user:person.id}});}}
      style={{flexGrow:1,flexShrink:1,flexBasis:152,minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:8}}>
      <AccountAvatar accountId={person.id} fallbackName={person.name} size={40}/>
      <Text numberOfLines={1} style={[s.text,{fontWeight:"700",flex:1}]}>{person.name}</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={person.following?"Dejar de seguir a "+person.name:"Seguir a "+person.name}
      onPress={()=>void toggleFollow(person)} style={[s.button,person.following&&s.secondary]}>
      <Text style={[s.buttonText,person.following&&s.secondaryText]}>{person.following?"Siguiendo":"Seguir"}</Text>
     </Pressable>
    </View>)}
    {tab!=="contacts"&&rows.length>=200&&<Text style={s.muted}>Mostrando las primeras 200 conexiones.</Text>}
    {tab==="contacts"&&contactRows.length>=300&&<Text style={s.muted}>Mostrando las primeras 300 relaciones.</Text>}
   </View>
  </BottomSheet>
  <JobeenNoticeDialog visible={sheet&&pendingRemove!==null} title="Eliminar contacto"
   description={error||"Se eliminará la relación profesional para ambos perfiles."} tone="danger" confirmLabel="Eliminar"
   busy={!!busy} onCancel={()=>{if(!contactMutation.current){setPendingRemove(null);setError("");}}} onConfirm={()=>void removeConfirmed()}/>
 </ProfileCountContext.Provider>;
}

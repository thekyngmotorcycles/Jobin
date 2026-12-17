import {Ionicons} from "@expo/vector-icons";
import {router,Stack,useFocusEffect} from "expo-router";
import {useCallback,useMemo,useRef,useState,type ComponentProps} from "react";
import {FlatList,Pressable,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {Button,PageState,usePageLayout,useUi} from "../components/ui";
import {ProfileSegmentedSelector} from "../components/ProfileSegmentedSelector";
import {useAuthSessionKey} from "../components/AuthGate";
import {useJobinNotices} from "../state/NoticeProvider";
import {cvRequests,respondCV,type CVRequest} from "../lib/cv-access";
import {myContacts,replyContactRequest,type ContactPerson} from "../lib/professional-contacts";
import {loadActivityNotifications,markActivityNotificationsRead,noticeDescription,type ActivityNotice} from "../lib/activity-notifications";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";

const tabs=(["Todas","Solicitudes","Sistema"] as const).map(id=>({id,label:id}));
type Tab=typeof tabs[number]["id"];
const responseStyle={flex:1,minWidth:108,paddingHorizontal:8};
type LocalNotice=ReturnType<typeof useJobinNotices>["notices"][number];
type NotificationRow=
 |{key:string;kind:"cv";request:CVRequest}
 |{key:string;kind:"incoming";person:ContactPerson}
 |{key:string;kind:"activity";note:ActivityNotice}
 |{key:string;kind:"local";notice:LocalNotice};
const notificationKey=(row:NotificationRow)=>row.key;
const rowSeparator=()=> <View style={{height:16}}/>;
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function payloadId(note:ActivityNotice,field:string){
 const value=note.payload[field];return typeof value==="string"&&uuid.test(value)?value:"";
}
function dateText(date:string){
 const d=new Date(date);
 return Number.isNaN(d.getTime())?"":d.toLocaleDateString("es",{day:"numeric",month:"short"});
}
export default function Notifications(){
 const session=useAuthSessionKey();
 return session?<NotificationsScreen key={session} session={session}/>:null;
}
function NotificationsScreen({session}:{session:string}){
 const {s}=useUi(),layout=usePageLayout("list");
 const {theme}=useTheme();const t=jobeenTokens(theme);
 const {notices:temporary,markActivityRead}=useJobinNotices();
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0);
 const [tab,setTab]=useState<Tab>("Todas");
 const [items,setItems]=useState<ActivityNotice[]>([]);
 const [legacyCV,setLegacyCV]=useState<CVRequest[]>([]);
 const [pendingContacts,setPendingContacts]=useState<ContactPerson[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[busy,setBusy]=useState("");
 const load=useCallback(async()=>{
  const generation=++revision.current;scopeRef.current=null;setItems([]);setLegacyCV([]);setPendingContacts([]);setLoading(true);setError("");
  try{
   const scope=await captureMessageScope(),user={id:scope.owner};
   if(revision.current!==generation||scope.session!==session)return;
   const [rows,requests,contacts]=await Promise.all([loadActivityNotifications(100,scope),cvRequests(scope),myContacts(scope)]);
   await assertMessageScope(scope);
   if(revision.current!==generation)return;
   scopeRef.current=scope;setItems(rows);
   setPendingContacts(contacts.filter(person=>person.direction==="incoming"));
   const announcedCV=new Set(rows.filter(n=>n.kind==="cv_request").map(n=>payloadId(n,"request_id")));
   setLegacyCV(requests.filter(req=>req.owner_id===user.id&&req.status==="pending"&&!announcedCV.has(req.id)));
  }catch(e){if(revision.current===generation)setError(e instanceof Error?e.message:"No se pudieron cargar las notificaciones.");}
  finally{if(revision.current===generation)setLoading(false);}
 },[session]);
 useFocusEffect(useCallback(()=>{void load();return()=>{revision.current++;scopeRef.current=null;};},[load]));
 async function markAll(){
  const scope=scopeRef.current;if(!scope)return;
  setBusy("all");
  try{
   await markActivityNotificationsRead(undefined,scope);
   if(scopeRef.current!==scope)return;
   setItems(current=>current.map(n=>({...n,readAt:n.readAt??new Date().toISOString()})));
   markActivityRead();
  }catch(e){setError(e instanceof Error?e.message:"No se pudieron marcar como leídas.");}
  finally{setBusy("");}
 }
 async function openNotice(n:ActivityNotice){
  const scope=scopeRef.current;if(!scope)return;
  try{await captureMessageScope(scope);}catch{return;}
  if(scopeRef.current!==scope)return;
  if(!n.readAt){
   try{await markActivityNotificationsRead([n.id],scope);if(scopeRef.current!==scope)return;setItems(current=>current.map(x=>x.id===n.id?{...x,readAt:new Date().toISOString()}:x));}
   catch(e){setError(e instanceof Error?e.message:"No se pudo marcar como leída.");}
  }
  try{await assertMessageScope(scope);}catch{return;}
  if(scopeRef.current!==scope)return;
  const actor=payloadId(n,"actor_id");
  const post=payloadId(n,"post_id");
  if((n.kind==="post_like"||n.kind==="post_comment")&&post)router.push({pathname:"/post/[id]",params:{id:post}});
  else if((n.kind==="new_follower"||n.kind==="contact_request"||n.kind==="contact_accepted")&&actor)router.push({pathname:"/jcard",params:{user:actor}});
  else if(n.kind==="cv_request")router.push({pathname:"/(tabs)/profile",params:{view:"cv"}});
  else if(n.kind==="cv_response"&&actor)router.push({pathname:"/jcard",params:{user:actor}});
  else if(n.kind==="message_request")router.push("/message-requests");
  else if(n.kind==="new_message"&&actor)router.push({pathname:"/message",params:{user:actor,name:n.actorName}});
  else if(n.kind==="identity_verification")router.push("/verify-identity");
 }
 async function respond(id:string,approve:boolean){
  const scope=scopeRef.current;
  if(!scope||busy||!legacyCV.some(r=>r.id===id&&r.owner_id===scope.owner&&r.status==="pending"))return;
  setBusy(id);setError("");
  try{await respondCV(id,approve,scope);if(scopeRef.current===scope)await load();}
  catch(e){setError(e instanceof Error?e.message:"No se pudo responder la solicitud.");}
  finally{setBusy("");}
 }
 async function respondContact(id:string,approve:boolean){
  const scope=scopeRef.current;
  if(!scope||busy||!pendingContacts.some(p=>p.requestId===id&&p.direction==="incoming"))return;
  setBusy(id);setError("");
  try{
   await replyContactRequest(id,approve,scope);
   if(scopeRef.current!==scope)return;
   const notices=items.filter(n=>n.kind==="contact_request"&&payloadId(n,"request_id")===id).map(n=>n.id);
   if(notices.length)await markActivityNotificationsRead(notices,scope);
   if(scopeRef.current===scope)await load();
  }catch(e){setError(e instanceof Error?e.message:"No se pudo responder la invitación.");}
  finally{setBusy("");}
 }
 const pendingByRequest=useMemo(()=>new Map(pendingContacts.map(person=>[person.requestId,person])),[pendingContacts]);
 const rows=useMemo<NotificationRow[]>(()=>{
  if(loading)return [];
  const result:NotificationRow[]=[];
  const noticeContactIds=new Set(items.filter(n=>n.kind==="contact_request").map(n=>payloadId(n,"request_id")));
  const pendingWithoutNotice=pendingContacts.filter(person=>!noticeContactIds.has(person.requestId));
  if(tab!=="Sistema"){
   legacyCV.forEach(request=>result.push({key:"legacy-"+request.id,kind:"cv",request}));
   pendingWithoutNotice.forEach(person=>result.push({key:"contact-"+person.requestId,kind:"incoming",person}));
  }
  for(const note of items){
   const category=noticeDescription(note).category;
   if(tab==="Todas"||tab==="Solicitudes"&&category==="requests"||tab==="Sistema"&&category==="system")
    result.push({key:"activity-"+note.id,kind:"activity",note});
  }
  if(tab!=="Solicitudes")temporary.forEach(notice=>result.push({key:"local-"+notice.id,kind:"local",notice}));
  return result;
 },[items,legacyCV,loading,pendingContacts,tab,temporary]);
 const unread=items.filter(n=>!n.readAt).length+temporary.filter(n=>!n.read).length;
 const renderRow=({item}:{item:NotificationRow})=>{
    if(item.kind==="cv"){const req=item.request;return <View style={s.panel}>
     <Text style={s.formLabel}>Nueva solicitud de historial profesional</Text>
     <Text style={s.muted}>Una cuenta quiere consultar tu CV.</Text>
     <View style={s.row}>
      <Button title="Autorizar" disabled={busy===req.id} onPress={()=>void respond(req.id,true)} style={responseStyle}/>
      <Button title="Rechazar" secondary disabled={busy===req.id} onPress={()=>void respond(req.id,false)} style={responseStyle}/>
     </View>
    </View>;}
    if(item.kind==="incoming"){const person=item.person;return <View style={s.panel}>
     <Text style={s.formLabel}>{person.name+" quiere ser tu contacto profesional"}</Text>
     <View style={s.row}>
      <Button title="Aceptar" label={"Aceptar contacto de "+person.name} disabled={!!busy}
       onPress={()=>void respondContact(person.requestId,true)} style={responseStyle}/>
      <Button title="Rechazar" secondary label={"Rechazar contacto de "+person.name} disabled={!!busy}
       onPress={()=>void respondContact(person.requestId,false)} style={responseStyle}/>
     </View>
    </View>;}
    if(item.kind==="local"){const n=item.notice;return <View style={s.panel}>
     <Text style={s.formLabel}>{n.title}</Text><Text style={s.muted}>{n.detail}</Text>
    </View>;}
    const n=item.note;
     const details=noticeDescription(n);
     const icon:ComponentProps<typeof Ionicons>["name"]=n.kind==="new_follower"?"person-add-outline":
      n.kind==="post_like"?"heart-outline":n.kind==="post_comment"?"chatbubble-outline":
      n.kind==="message_request"||n.kind==="new_message"?"mail-unread-outline":
      n.kind==="cv_request"||n.kind==="cv_response"?"document-text-outline":n.kind==="contact_request"||n.kind==="contact_accepted"?"people-outline":"shield-checkmark-outline";
     const pendingContact=n.kind==="contact_request"?
      pendingByRequest.get(payloadId(n,"request_id")):undefined;
     return <View style={{gap:7}}><Pressable accessibilityRole="button" accessibilityLabel={details.title+", "+(n.readAt?"leída":"sin leer")}
      onPress={()=>void openNotice(n)}
      style={({pressed})=>[s.panel,{minHeight:83,flexDirection:"row",alignItems:"center",padding:12,
       backgroundColor:pressed||!n.readAt?t.cream:t.surface}]}>
      <View style={{width:43,height:43,borderRadius:22,backgroundColor:t.surface,alignItems:"center",justifyContent:"center"}}>
       <Ionicons name={icon} size={21} color={t.ink}/>
      </View>
      <View style={{flex:1,gap:4}}>
       <Text style={[s.text,{fontWeight:n.readAt?"500":"700"}]}>{details.title}</Text>
       <Text numberOfLines={2} style={s.muted}>{details.detail}</Text>
       <Text style={s.muted}>{dateText(n.createdAt)}</Text>
      </View>
      {!n.readAt&&<View style={{width:8,height:8,borderRadius:4,backgroundColor:t.yellow}}/>}
     </Pressable>
     {!!pendingContact&&<View style={s.row}>
      <Button title="Aceptar" label={"Aceptar solicitud de "+pendingContact.name} disabled={!!busy}
       onPress={()=>void respondContact(pendingContact.requestId,true)} style={responseStyle}/>
      <Button title="Rechazar" secondary label={"Rechazar solicitud de "+pendingContact.name} disabled={!!busy}
       onPress={()=>void respondContact(pendingContact.requestId,false)} style={responseStyle}/>
     </View>}
     </View>;
 };
 return <>
  <Stack.Screen options={{title:"Notificaciones"}}/>
  <SafeAreaView edges={["bottom","left","right"]} style={s.screen}>
   <FlatList data={rows} keyExtractor={notificationKey} renderItem={renderRow}
    initialNumToRender={8} maxToRenderPerBatch={8} windowSize={7}
    ItemSeparatorComponent={rowSeparator}
    contentContainerStyle={[layout,{gap:0,paddingBottom:40}]} showsVerticalScrollIndicator={false}
    ListHeaderComponent={<View style={{gap:16,paddingBottom:16}}>
     <View style={[s.row,{justifyContent:"space-between"}]}>
      <Text style={[s.muted,{flex:1,minWidth:100}]}>{unread?unread+" sin leer":loading?"Cargando notificaciones…":error?"No se pudieron cargar":pendingContacts.length?"Solicitudes de contacto pendientes":"Todo al día"}</Text>
      <Button title="Leer todas" label="Marcar todas como leídas" variant="tertiary"
       disabled={!unread||busy==="all"} onPress={()=>void markAll()}/>
     </View>
     <ProfileSegmentedSelector<Tab> options={tabs} value={tab} onSelect={setTab} label="Notificaciones" testID="notifications-tabs"/>
     {loading&&<PageState kind="loading"/>}
     {!!error&&<PageState kind="error" message={error}/>}
    </View>}
    ListEmptyComponent={!loading&&!error?<PageState kind="empty" title="No hay notificaciones" message="Las novedades de tu cuenta aparecerán aquí."/>:null}/>
  </SafeAreaView>
 </>;
}

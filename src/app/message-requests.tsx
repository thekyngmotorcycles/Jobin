import {Ionicons} from "@expo/vector-icons";
import {router,Stack,useFocusEffect} from "expo-router";
import {useCallback,useRef,useState} from "react";
import {ActivityIndicator,Modal,Pressable,ScrollView,Text,View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {AccountAvatar} from "../components/AccountAvatar";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {BottomSheet} from "../components/social-ui";
import {Button,PageFrame,PageState,useUi} from "../components/ui";
import {ProfileSegmentedSelector} from "../components/ProfileSegmentedSelector";
import {ProfilePreferenceSwitch} from "../components/ProfilePreferenceSwitch";
import {blockMessageUser,decideMessageRequest,loadIncomingRequests,loadMessagePrivacy,reportMessageUser,saveMessagePrivacy,
 type MessagePrivacy,type MessageRequest} from "../lib/message-requests";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {jobeenModalTokens} from "../theme/modals";
import {JOBEEN_TYPE} from "../theme/typography";
import {JOBEEN_CONTROL} from "../theme/control-metrics";

type Filter="Solicitudes"|"Spam";
type RequestAction="dismiss"|"block"|"report";
type PendingAction={kind:RequestAction;request:MessageRequest;scope:MessageScope};
const reportReasons=[{label:"Spam",reason:"spam"},{label:"Estafa",reason:"estafa"},{label:"Acoso",reason:"acoso"}] as const;
type ReportReason=typeof reportReasons[number]["reason"];
export default function MessageRequests(){
 const {theme}=useTheme(),t=jobeenTokens(theme),modal=jobeenModalTokens(theme);const insets=useSafeAreaInsets();
 const {s}=useUi();
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0);
 const [filter,setFilter]=useState<Filter>("Solicitudes");
 const [rows,setRows]=useState<MessageRequest[]>([]);
 const [privacy,setPrivacy]=useState<MessagePrivacy>({requestsFrom:"all",filterSpam:true});
 const [settingsOpen,setSettingsOpen]=useState(false);
 const [pendingAction,setPendingAction]=useState<PendingAction|null>(null);
 const [privacyError,setPrivacyError]=useState("");
 const [busy,setBusy]=useState("");const [saving,setSaving]=useState(false);
 const [loading,setLoading]=useState(true);const [error,setError]=useState("");
 const reload=useCallback(async()=>{
  const generation=++revision.current;scopeRef.current=null;setLoading(true);setRows([]);setSettingsOpen(false);setPendingAction(null);
  try{
   const scope=await captureMessageScope();
   const [inbox,preferences]=await Promise.all([loadIncomingRequests(scope),loadMessagePrivacy(scope)]);
   await assertMessageScope(scope);
   if(revision.current===generation){scopeRef.current=scope;setRows(inbox);setPrivacy(preferences);setError("");}
  }catch(e){if(revision.current===generation)setError(e instanceof Error?e.message:"No se pudieron cargar las solicitudes.");}
  finally{if(revision.current===generation)setLoading(false);}
 },[]);
 useFocusEffect(useCallback(()=>{void reload();return()=>{revision.current++;scopeRef.current=null;};},[reload]));
 async function accept(request:MessageRequest){
  const scope=scopeRef.current;if(!scope||request.recipientId!==scope.owner)return;
  setBusy(request.id);setError("");
  try{
   await decideMessageRequest(request.id,"accepted",scope);
   if(scopeRef.current!==scope)return;
   setRows(items=>items.filter(x=>x.id!==request.id));
   router.push({pathname:"/message",params:{user:request.senderId,name:request.senderName}});
  }catch(e){setError(e instanceof Error?e.message:"No se pudo aceptar la solicitud.");}
  finally{setBusy("");}
 }
 async function dismiss(request:MessageRequest){
  const scope=scopeRef.current;if(!scope||request.recipientId!==scope.owner)return;
  setBusy(request.id);setError("");
  try{await decideMessageRequest(request.id,"declined",scope);if(scopeRef.current!==scope)return;setRows(items=>items.filter(x=>x.id!==request.id));}
  catch(e){setError(e instanceof Error?e.message:"No se pudo eliminar la solicitud.");}
  finally{setBusy("");}
 }
 async function classify(request:MessageRequest){
  const scope=scopeRef.current;if(!scope||request.recipientId!==scope.owner)return;
  setBusy(request.id);setError("");
  try{await decideMessageRequest(request.id,"spam",scope);if(scopeRef.current===scope)await reload();}
  catch(e){setError(e instanceof Error?e.message:"No se pudo mover a Spam.");}
  finally{setBusy("");}
 }
 async function block(request:MessageRequest){
  const scope=scopeRef.current;if(!scope||request.recipientId!==scope.owner)return;
  setBusy(request.id);setError("");
  try{
   await blockMessageUser(request.senderId,scope);
   if(request.status==="pending"||request.status==="spam")await decideMessageRequest(request.id,"declined",scope);
   setRows(items=>items.filter(x=>x.id!==request.id));
  }catch(e){setError(e instanceof Error?e.message:"No se pudo bloquear al usuario.");}
  finally{setBusy("");}
 }
 function openAction(kind:RequestAction,request:MessageRequest){
  const scope=scopeRef.current;
  if(!scope||request.recipientId!==scope.owner||busy)return;
  setPendingAction({kind,request,scope});
 }
 async function report(request:MessageRequest,reason:ReportReason,scope:MessageScope){
  if(scopeRef.current!==scope||request.recipientId!==scope.owner)return;
  setBusy(request.id);setError("");
  try{
   await reportMessageUser(request.senderId,reason,scope);
   await decideMessageRequest(request.id,"reported",scope);
   if(scopeRef.current===scope)setRows(all=>all.filter(x=>x.id!==request.id));
  }catch(e){setError(e instanceof Error?e.message:"No se pudo reportar.");}
  finally{setBusy("");}
 }
 function confirmAction(reason?:ReportReason){
  const action=pendingAction;
  setPendingAction(null);
  if(!action||scopeRef.current!==action.scope||busy)return;
  if(action.kind==="dismiss")void dismiss(action.request);
  else if(action.kind==="block")void block(action.request);
  else if(reason)void report(action.request,reason,action.scope);
 }
 async function updatePrivacy(next:MessagePrivacy){
  const scope=scopeRef.current;if(!scope||saving)return;
  setSaving(true);setPrivacyError("");
  try{await saveMessagePrivacy(next,scope);if(scopeRef.current===scope)setPrivacy(next);}
  catch(e){setPrivacyError(e instanceof Error?e.message:"No se pudo actualizar la privacidad.");}
  finally{setSaving(false);}
 }
 function closePrivacy(){if(!saving)setSettingsOpen(false);}
 const visible=rows.filter(x=>filter==="Solicitudes"?x.status==="pending":x.status==="spam"||x.status==="reported");
 const unreviewed=rows.filter(x=>x.status==="pending").length;
 return <>
  <Stack.Screen options={{title:"Solicitudes de mensajes"}}/>
  <PageFrame kind="list" bottomPadding={45}>
    <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
     <View style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center"}}>
      <Text style={[s.muted,{flex:1}]}>Contactos que todavía no aceptaste</Text>
     </View>
     <Pressable accessibilityRole="button" accessibilityLabel="Privacidad de mensajes" onPress={()=>{setPrivacyError("");setSettingsOpen(true);}} style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,borderRadius:16,alignItems:"center",justifyContent:"center",backgroundColor:t.surface,borderWidth:1,borderColor:t.line}}>
      <Ionicons name="settings-outline" size={22} color={t.ink}/>
     </Pressable>
    </View>
    <ProfileSegmentedSelector<Filter> label="Bandejas de solicitudes" testID="message-request-folders"
     options={[{id:"Solicitudes",label:unreviewed?"Solicitudes ("+unreviewed+")":"Solicitudes"},{id:"Spam",label:"Spam"}]}
     value={filter} onSelect={setFilter}/>
    {!!error&&<PageState kind="error" message={error}/>}
    {loading?<PageState kind="loading"/>:visible.length===0?!error&&<PageState kind="empty"
     title={filter==="Spam"?"No hay mensajes marcados como spam":"No hay nuevas solicitudes"}
     message={filter==="Spam"?"Los mensajes potencialmente no deseados se mostrarán aquí. Podrás recuperarlos.":"Los nuevos contactos aparecerán aquí antes de entrar a tus chats."}
    />:visible.map(request=><View key={request.id} style={s.panel}>
     <View style={{flexDirection:"row",alignItems:"center",gap:11}}>
      <AccountAvatar accountId={request.senderId} fallbackName={request.senderName} size={46}/>
      <View style={{flex:1,gap:2}}>
       <Text numberOfLines={1} style={s.formLabel}>{request.senderName}</Text>
       <Text style={s.muted}>{new Date(request.createdAt).toLocaleDateString("es")}</Text>
      </View>
      {request.status==="spam"&&<Ionicons name="shield-outline" size={22} color={t.ink2}/>}
     </View>
     <Text style={s.text}>{request.body}</Text>
     <Text style={s.muted}>Si aceptás, esta conversación pasará a Chats. No se han habilitado archivos ni llamadas.</Text>
     <View style={s.row}>
      <Button title="Aceptar" disabled={busy===request.id} onPress={()=>void accept(request)}
       style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,borderRadius:14,minWidth:104,paddingHorizontal:8}}/>
      <Button title="Eliminar" secondary disabled={busy===request.id} onPress={()=>openAction("dismiss",request)}
       style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,borderRadius:14,minWidth:104,paddingHorizontal:8}}/>
     </View>
     <View style={[s.row,{gap:4,justifyContent:"space-between"}]}>
      {request.status==="pending"&&<Button title="Mover a Spam" variant="tertiary" disabled={busy===request.id}
       onPress={()=>void classify(request)} style={{paddingHorizontal:8}}/>}
      <Button title="Bloquear" variant="tertiary" disabled={busy===request.id}
       onPress={()=>openAction("block",request)} style={{paddingHorizontal:8}}/>
      <Button title="Reportar" variant="tertiary" disabled={busy===request.id}
       onPress={()=>openAction("report",request)} style={{paddingHorizontal:8}}/>
     </View>
    </View>)}
  </PageFrame>
   {pendingAction&&pendingAction.kind!=="report"&&<JobeenNoticeDialog visible tone="danger"
    title={pendingAction.kind==="dismiss"?"Eliminar solicitud":"Bloquear usuario"}
    description={pendingAction.kind==="dismiss"?"La persona no podrá enviarte otra solicitud sin tu autorización.":"Esta cuenta no podrá volver a enviarte mensajes."}
    confirmLabel={pendingAction.kind==="dismiss"?"Eliminar solicitud":"Bloquear usuario"}
    onCancel={()=>setPendingAction(null)} onConfirm={()=>confirmAction()}/>}
   {pendingAction?.kind==="report"&&<BottomSheet visible title="Reportar mensaje" onClose={()=>setPendingAction(null)}>
    <View style={{gap:10}}>
     <Text style={s.muted}>Selecciona el motivo. Revisaremos el reporte antes de tomar medidas sobre la cuenta.</Text>
     {reportReasons.map(option=><Button key={option.reason} title={option.label} secondary onPress={()=>confirmAction(option.reason)}/>)}
     <Button title="Cancelar" secondary onPress={()=>setPendingAction(null)}/>
    </View>
   </BottomSheet>}
   <Modal visible={settingsOpen} transparent animationType="slide" onRequestClose={closePrivacy}>
    <View style={{flex:1,justifyContent:"flex-end"}}>
     <Pressable accessibilityRole="button" accessibilityLabel="Cerrar configuración de mensajes" onPress={closePrivacy}
      style={{position:"absolute",top:0,bottom:0,left:0,right:0,backgroundColor:modal.scrim}}/>
     <View accessibilityViewIsModal style={{maxHeight:"88%",width:"100%",maxWidth:700,alignSelf:"center",backgroundColor:modal.surface,
      borderTopLeftRadius:modal.radius.sheet,borderTopRightRadius:modal.radius.sheet,overflow:"hidden",
      borderWidth:1,borderColor:modal.border}}>
      <View style={{alignItems:"center",paddingTop:10,paddingBottom:4}}>
       <View style={{width:42,height:5,borderRadius:3,backgroundColor:modal.handle}}/>
      </View>
      <View style={{paddingHorizontal:JOBEEN_CONTROL.modalHorizontalPadding,flexDirection:"row",
       justifyContent:"space-between",alignItems:"center"}}>
       <Text accessibilityRole="header" style={{flex:1,color:modal.text,fontSize:JOBEEN_TYPE.modalTitle,fontWeight:"800"}}>Privacidad de mensajes</Text>
       <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={closePrivacy}
        style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
        <Ionicons name="close" size={23} color={modal.text}/>
       </Pressable>
      </View>
      <ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}}
       contentContainerStyle={{paddingHorizontal:JOBEEN_CONTROL.modalHorizontalPadding,paddingBottom:Math.max(insets.bottom,18),gap:JOBEEN_CONTROL.modalContentGap}}>
       <Text style={{color:modal.muted,fontSize:JOBEEN_TYPE.input}}>¿Quién puede enviarte una nueva solicitud?</Text>
       {!!privacyError&&<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{fontSize:JOBEEN_TYPE.secondary,color:modal.text}}>{privacyError}</Text>}
       {([{id:"all",label:"Cualquier usuario"},{id:"following",label:"Solo personas que sigo"},{id:"none",label:"Nadie"}] as const).map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityLabel={option.label} aria-checked={privacy.requestsFrom===option.id}
        accessibilityState={{checked:privacy.requestsFrom===option.id,disabled:saving}} disabled={saving} onPress={()=>void updatePrivacy({...privacy,requestsFrom:option.id})}
        style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",gap:10,alignItems:"center",borderWidth:1,
         borderRadius:modal.radius.control,borderColor:privacy.requestsFrom===option.id?modal.accent:modal.border,
         backgroundColor:privacy.requestsFrom===option.id?modal.soft:modal.inner,paddingHorizontal:12}}>
        <Ionicons name={privacy.requestsFrom===option.id?"radio-button-on":"radio-button-off"} size={20} color={modal.text}/>
        <Text style={[s.text,{flex:1,color:modal.text}]}>{option.label}</Text>
       </Pressable>)}
       <View style={{minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:12,borderRadius:modal.radius.control,
        backgroundColor:modal.inner,borderWidth:1,borderColor:modal.border,flexDirection:"row",alignItems:"center",gap:10}}>
        <Pressable accessible={false} focusable={false} disabled={saving} onPress={()=>void updatePrivacy({...privacy,filterSpam:!privacy.filterSpam})}
         style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center",paddingVertical:8}}>
         <Text style={[s.formLabel,{color:modal.text}]}>Filtrar automáticamente mensajes sospechosos</Text>
        </Pressable>
        <ProfilePreferenceSwitch accessibilityLabel="Filtrar automáticamente mensajes sospechosos" aria-checked={privacy.filterSpam}
         value={privacy.filterSpam} disabled={saving} onValueChange={filterSpam=>void updatePrivacy({...privacy,filterSpam})}/>
       </View>
       <Text style={{color:modal.muted,fontSize:JOBEEN_TYPE.secondary,lineHeight:18}}>
        El filtrado usa reglas de comportamiento y contenido; no supone que una persona desconocida sea spam. Los reportes no generan sanciones automáticas.
       </Text>
       {saving&&<ActivityIndicator color={modal.accent}/>}
      </ScrollView>
     </View>
    </View>
   </Modal>
 </>;
}

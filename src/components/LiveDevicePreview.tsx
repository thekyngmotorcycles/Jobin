import {useCallback,useEffect,useRef,useState,type ComponentProps} from "react";
import {AppState,Platform,Pressable,Text,View,useWindowDimensions} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {CameraView,Camera,type CameraType} from "expo-camera";
import {useFocusEffect,useIsFocused} from "@react-navigation/native";
import {Button,PageState,useUi} from "./ui";
import {canShowLivePreview,emitterPreviewHeight,type PreviewScope} from "../lib/live-preview";
import {captureMessageScope,assertMessageScope} from "../lib/message-session";
import {requestJobinCameraAccess} from "../lib/native-camera";
import {compactLivePreviewHeight} from "../lib/live-form-layout";
import {supabase} from "../lib/supabase";

/** A local viewfinder only: no recording, network, file writes or audio capture. */
export function LiveDevicePreview({scope,presentation="preparation",availability="Motor de emisión en preparación.",obscured=false}:{scope:PreviewScope|null;presentation?:"preparation"|"emitter"|"compact";availability?:string;obscured?:boolean}){
 const {s,colors}=useUi();const focused=useIsFocused();const {width,height}=useWindowDimensions();
 const [expanded,setExpanded]=useState(false);
 const [foreground,setForeground]=useState(AppState.currentState==="active"||AppState.currentState===null);
 const [verified,setVerified]=useState<PreviewScope|null>(null);
 const [requested,setRequested]=useState(false);
 const [granted,setGranted]=useState(false);
 const [microphone,setMicrophone]=useState<boolean|null>(null);
 const [facing,setFacing]=useState<CameraType>("back");
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const [ready,setReady]=useState(false);
 const epoch=useRef(0),pending=useRef(false);
 const stop=useCallback(()=>{
  epoch.current++;setRequested(false);setVerified(null);setGranted(false);setReady(false);setMicrophone(null);setError("");
 },[]);
 useFocusEffect(useCallback(()=>{return()=>{stop();};},[stop]));
 useEffect(()=>{
  const sub=AppState.addEventListener("change",state=>{
   setForeground(state==="active");
   if(state!=="active")stop();
  });
  const auth=supabase?.auth.onAuthStateChange((_event,session)=>{
   if(!session||session.user.id!==scope?.owner||_event==="SIGNED_OUT"||_event==="SIGNED_IN"||_event==="TOKEN_REFRESHED")stop();
  });
  return()=>{epoch.current++;sub.remove();auth?.data.subscription.unsubscribe();};
 },[scope?.owner,scope?.session,stop]);
 const show=!obscured&&Platform.OS!=="web"&&canShowLivePreview({focused,foreground,requested,cameraGranted:granted,verified,current:scope});
 async function open(){
  if(!scope||!focused||!foreground||obscured||pending.current||Platform.OS==="web")return;
  const revision=++epoch.current;pending.current=true;setBusy(true);setError("");setReady(false);
  try{
   const origin=await captureMessageScope(scope);
   if(revision!==epoch.current)return;
   const permission=await requestJobinCameraAccess(false);
   await assertMessageScope(origin);
   if(revision!==epoch.current)return;
   if(!permission.camera){setError("Permiso de cámara no concedido. Puedes habilitarlo en los ajustes del teléfono.");return;}
   setVerified(origin);setGranted(true);setRequested(true);
  }catch(e){if(revision===epoch.current)setError(e instanceof Error?e.message:"No se pudo abrir la cámara.");}
  finally{pending.current=false;setBusy(false);}
 }
 async function checkMicrophone(){
  if(!scope||!focused||!foreground||obscured||pending.current||Platform.OS==="web")return;
  const revision=++epoch.current;pending.current=true;setBusy(true);setError("");
  try{
   const origin=await captureMessageScope(scope);
   if(revision!==epoch.current)return;
   const permission=await Camera.requestMicrophonePermissionsAsync();
   await assertMessageScope(origin);
   if(revision!==epoch.current)return;
   setMicrophone(permission.granted);
  }catch(e){if(revision===epoch.current)setError(e instanceof Error?e.message:"No se pudo comprobar el micrófono.");}
  finally{pending.current=false;setBusy(false);}
 }
 if(presentation==="emitter"||presentation==="compact"){
  const compact=presentation==="compact";
  const unavailable=!scope||!focused||!foreground||obscured||busy||Platform.OS==="web";
  const controls:readonly {icon:ComponentProps<typeof Ionicons>["name"];label:string;accessibility:string;disabled:boolean;onPress:()=>void}[]=[
   {icon:show?"videocam":"videocam-outline",label:"Cámara",accessibility:show?"Cerrar vista previa de cámara":"Activar vista previa de cámara",disabled:unavailable,onPress:()=>{if(show)stop();else void open();}},
   {icon:"camera-reverse-outline",label:"Girar",accessibility:"Cambiar cámara",disabled:unavailable||!show,onPress:()=>{setReady(false);setFacing(value=>value==="back"?"front":"back");}},
   {icon:"mic-outline",label:"Micro",accessibility:"Comprobar permiso de micrófono, sin capturar audio",disabled:unavailable,onPress:()=>void checkMicrophone()},
   {icon:expanded?"chevron-down":"chatbubble-ellipses-outline",label:"Opciones",accessibility:expanded?"Plegar comentarios y opciones":"Mostrar comentarios y opciones",disabled:false,onPress:()=>setExpanded(value=>!value)},
  ];
  return <View style={{gap:JOBEEN_CONTROL.panelGap}}>
   <View style={{height:compact?compactLivePreviewHeight(width,height):emitterPreviewHeight(width,height),overflow:"hidden",borderRadius:JOBEEN_CONTROL.cardRadius,backgroundColor:colors.mediaDisc,justifyContent:"center"}}>
    {show?<CameraView facing={facing} mode="picture" style={{flex:1}} onCameraReady={()=>setReady(true)}
     onMountError={()=>{stop();setError("No se pudo iniciar la cámara. Comprueba que no esté siendo utilizada.");}}/>:
     <View style={{alignItems:"center",gap:8,padding:16}}>
      <Ionicons name="videocam-outline" size={32} color={colors.mediaText}/>
      <Text style={[s.text,{color:colors.mediaText,textAlign:"center"}]}>{Platform.OS==="web"?"Vista previa en la aplicación móvil":!scope?"Disponibilidad sin verificar":"Cámara desactivada"}</Text>
     </View>}
    <View pointerEvents="none" style={{position:"absolute",top:12,left:12,right:12,flexDirection:"row",justifyContent:"flex-start"}}>
     <Text style={[s.tag,{backgroundColor:colors.mediaCaption,color:colors.mediaText}]}>Vista previa</Text>
    </View>
    {show&&!ready&&<View pointerEvents="none" style={{position:"absolute",bottom:12,left:12,right:12}}><Text accessibilityLiveRegion="polite" style={[s.muted,{color:colors.mediaText,backgroundColor:colors.mediaCaption,padding:8}]}>Preparando cámara…</Text></View>}
   </View>
   <View style={compact?{gap:4}:[s.panel,{padding:12,gap:8}]}>
    {expanded&&<View style={{gap:8,paddingBottom:8,borderBottomWidth:1,borderBottomColor:colors.outline}}>
     <Text accessibilityRole="header" style={s.h3}>Comentarios</Text>
     <Text style={s.muted}>Disponibles durante una transmisión real.</Text>
     <Text style={s.formLabel}>Conexión</Text>
     <Text style={s.muted}>{availability}</Text>
     <Text style={s.formLabel}>Moderación</Text>
     <Text style={s.muted}>Requiere servicio de supervisión activo.</Text>
    </View>}
    <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"stretch",gap:4}}>
     {controls.filter(control=>!compact||control.label!=="Opciones").map(control=><Pressable key={control.label} accessibilityRole="button" accessibilityLabel={control.accessibility}
      accessibilityState={{disabled:control.disabled,...(control.label==="Opciones"?{expanded}:{})}} disabled={control.disabled} onPress={control.onPress}
      style={({pressed})=>({flexGrow:1,flexBasis:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,minHeight:JOBEEN_CONTROL.touchTarget,paddingVertical:8,paddingHorizontal:2,alignItems:"center",justifyContent:"center",gap:4,borderRadius:JOBEEN_CONTROL.buttonRadius,opacity:control.disabled?0.5:pressed?0.7:1})}>
      <Ionicons name={control.icon} size={JOBEEN_CONTROL.icon} color={colors.ink}/>
      <Text style={[s.muted,{textAlign:"center",color:colors.ink}]}>{control.label}</Text>
     </Pressable>)}
    </View>
    {microphone!==null&&<Text accessibilityLiveRegion="polite" style={s.muted}>{microphone?"Permiso de micrófono concedido. Sin captura de audio.":"Permiso de micrófono no concedido."}</Text>}
    {!!error&&<Text accessibilityRole="alert" style={s.text}>{error}</Text>}
    {!compact&&<><Button title="Transmitir" disabled onPress={()=>undefined}/>
    <Text accessibilityLiveRegion="polite" style={[s.muted,{textAlign:"center"}]}>{availability}</Text></>}
   </View>
  </View>;
 }
 return <View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>Cámara y micrófono</Text>
  {Platform.OS==="web"?<PageState kind="info" message="Vista previa disponible en la aplicación móvil."/>:<>
   {show&&<View style={{width:"100%",aspectRatio:4/3,overflow:"hidden",borderRadius:12,backgroundColor:colors.ink}}>
    <CameraView facing={facing} mode="picture" style={{flex:1}} onCameraReady={()=>setReady(true)}
     onMountError={()=>{stop();setError("No se pudo iniciar la cámara. Comprueba que no esté siendo utilizada.");}}/>
   </View>}
   {show&&!ready&&<Text accessibilityLiveRegion="polite" style={s.muted}>Preparando cámara…</Text>}
   {show?<View style={s.row}>
    <Button secondary title="Cambiar cámara" onPress={()=>{setReady(false);setFacing(value=>value==="back"?"front":"back");}}/>
    <Button secondary title="Cerrar vista previa" onPress={stop}/>
   </View>:<Button secondary title="Activar vista previa" busy={busy} onPress={()=>void open()}/>}
   <Button secondary title={microphone===true?"Comprobar permiso de micrófono":microphone===false?"Permitir micrófono":"Comprobar micrófono"} disabled={busy} onPress={()=>void checkMicrophone()}/>
   {microphone!==null&&<Text accessibilityLiveRegion="polite" style={s.muted}>{microphone?"Permiso de micrófono concedido. No se está capturando audio.":"Permiso de micrófono no concedido."}</Text>}
   {!!error&&<Text accessibilityRole="alert" style={s.text}>{error}</Text>}
   <Text style={s.muted}>Vista previa local. No se graba ni se transmite.</Text>
  </>}
 </View>;
}

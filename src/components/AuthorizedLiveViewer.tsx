import {useEffect,useRef,useState} from "react";
import {AppState,Pressable,Share,Text,View} from "react-native";
import {router} from "expo-router";
import {useIsFocused} from "@react-navigation/native";
import {useVideoPlayer,VideoView} from "expo-video";
import {StatusBar} from "expo-status-bar";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useUi} from "./ui";
import {Avatar,BottomSheet,IconButton} from "./social-ui";
import {LiveViewerFrame} from "./LiveViewerFrame";
import {EmployerReportButton} from "./EmployerReportButton";
import {bindPlaybackLifecycle} from "../lib/playback-lifecycle";
import {loadPublishedMedia,type MediaView} from "../lib/safety-api";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {publicWorkMediaLink} from "../lib/work-media-link";
import {useTabClearance} from "../theme/navigation";
import {JOBEEN_CONTROL} from "../theme/control-metrics";

/** Real Live chrome: never uses sample-room data, local fake followers or simulated gifts. */
export function AuthorizedLiveViewer({media,scope,url}:{media:MediaView;scope:MessageScope;url:string}){
 const {s,colors}=useUi();const focused=useIsFocused();const inset=useSafeAreaInsets();const {contentBottom}=useTabClearance();
 const [muted,setMuted]=useState(true);const [notice,setNotice]=useState("");const [sheet,setSheet]=useState<"chat"|"gifts"|"options"|null>(null);
 const [sharing,setSharing]=useState(false);const [error,setError]=useState("");const active=useRef(false);const sharingGuard=useRef(false);
 const player=useVideoPlayer({uri:url,useCaching:false},p=>{p.muted=true;p.loop=false;});
 useEffect(()=>{active.current=focused;return()=>{active.current=false;};},[focused]);
 useEffect(()=>bindPlaybackLifecycle(player,focused,AppState.currentState,listener=>{const sub=AppState.addEventListener("change",listener);return()=>sub.remove();}),[player,focused]);
 useEffect(()=>{player.muted=muted;},[player,muted]);
 useEffect(()=>{const sub=player.addListener("statusChange",event=>{if(event.status==="error")setError("No se pudo reproducir el Live.");else if(event.status==="readyToPlay")setError("");});return()=>sub.remove();},[player]);
 const current=()=>active.current&&(AppState.currentState==="active"||AppState.currentState===null);
 async function share(){
  if(sharingGuard.current||!current())return;sharingGuard.current=true;setSharing(true);setNotice("");
  try{
   const origin=await captureMessageScope(scope);if(!current())return;
   const catalog=await loadPublishedMedia(origin);await assertMessageScope(origin);if(!current())return;
   const link=publicWorkMediaLink(media,catalog);
   if(!link){setNotice("Solo se pueden compartir transmisiones públicas.");return;}
   await Share.share({message:link});
  }catch{if(current())setNotice("No se pudo verificar que esta transmisión sea pública.");}
  finally{sharingGuard.current=false;if(current())setSharing(false);}
 }
 async function openProfile(){
  try{await captureMessageScope(scope);if(current())router.push({pathname:"/jcard",params:{user:media.creatorId}});}
  catch{if(current())setNotice("No se pudo verificar el acceso al perfil.");}
 }
 return <LiveViewerFrame video={<VideoView player={player} style={{position:"absolute",inset:0}} contentFit="contain" nativeControls={false} surfaceType="textureView" pointerEvents="none"/>}>
  {focused&&<StatusBar style="light"/>}
  <View style={{position:"absolute",top:inset.top+8,left:14,right:10,flexDirection:"row",alignItems:"center",gap:8}}>
   <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de "+media.author} onPress={()=>void openProfile()} style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:8,backgroundColor:colors.mediaChip,borderRadius:28,padding:5,paddingRight:10,flex:1,minHeight:JOBEEN_CONTROL.touchTarget,opacity:pressed?0.7:1})}>
    <Avatar name={media.author} size={36}/><View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={[s.formLabel,{color:colors.mediaText}]}>{media.author}</Text><Text style={[s.muted,{color:colors.mediaSubtle}]}>Ver perfil</Text></View>
   </Pressable>
   <IconButton icon={muted?"volume-mute-outline":"volume-high-outline"} label={muted?"Activar sonido":"Silenciar"} onPress={()=>setMuted(value=>!value)} color={colors.mediaText} background={colors.mediaControl}/>
   <IconButton icon="close" label="Salir de la transmisión" onPress={()=>router.canGoBack()?router.back():router.replace("/streams")} color={colors.mediaText} background={colors.mediaControl}/>
  </View>
  <View pointerEvents="none" style={{position:"absolute",top:inset.top+79,left:18,right:18,gap:6}}>
   <Text style={[s.tag,{backgroundColor:colors.mediaCaption,color:colors.mediaText}]}>EN VIVO</Text>
   <Text numberOfLines={2} style={[s.h3,{color:colors.mediaText,backgroundColor:colors.mediaCaption,padding:8,borderRadius:12}]}>{media.title}</Text>
   {!!error&&<Text accessibilityRole="alert" style={[s.muted,{color:colors.mediaText,backgroundColor:colors.mediaCaption,padding:10}]}>{error}</Text>}
  </View>
  <View style={{position:"absolute",bottom:contentBottom,left:12,right:12,gap:8}}>
   {!!notice&&<Text accessibilityLiveRegion="polite" style={[s.muted,{color:colors.mediaText,backgroundColor:colors.mediaCaption,padding:9,borderRadius:12}]}>{notice}</Text>}
   <View style={{flexDirection:"row",alignItems:"center",gap:4,backgroundColor:colors.mediaControl,borderRadius:28,paddingHorizontal:4}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Comentarios" onPress={()=>setSheet("chat")} style={{flex:1,minWidth:48,minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center",paddingHorizontal:8}}>
     <Text numberOfLines={1} style={[s.muted,{color:colors.mediaText}]}>Comentarios</Text>
    </Pressable>
    <IconButton icon="gift-outline" label="Regalos" color={colors.mediaText} onPress={()=>setSheet("gifts")}/>
    <IconButton icon="arrow-redo-outline" label={sharing?"Comprobando enlace público":"Compartir transmisión"} color={colors.mediaText} onPress={()=>void share()}/>
    <IconButton icon="ellipsis-horizontal" label="Más opciones" color={colors.mediaText} onPress={()=>setSheet("options")}/>
   </View>
  </View>
  {sheet!==null&&<BottomSheet visible onClose={()=>setSheet(null)} title={sheet==="chat"?"Comentarios":sheet==="gifts"?"Regalos":"Más opciones"}>
   {sheet==="chat"?<Text style={s.muted}>Los comentarios en directo aún no están disponibles.</Text>:
    sheet==="gifts"?<Text style={s.muted}>Los regalos aún no están disponibles. No se realizará ningún cobro.</Text>:
    <EmployerReportButton mediaId={media.id} creatorId={media.creatorId}/>}
  </BottomSheet>}
 </LiveViewerFrame>;
}

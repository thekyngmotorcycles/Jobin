import {useEffect,useState,type ComponentProps} from "react";
import {AppState,Pressable,Text,View,useWindowDimensions} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Ionicons} from "@expo/vector-icons";
import {VideoView,useVideoPlayer} from "expo-video";
import {BottomSheet} from "./social-ui";
import {FlashProgress,FLASH_PROGRESS_HEIGHT} from "./VideoPlaybackControls";
import {Button,useUi} from "./ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {editorPreviewHeight,FLASH_EDITOR_TOOLS,type MediaEditorTool} from "../lib/flash-editor";
import {playbackTime} from "../lib/video-progress";

const icons:Record<MediaEditorTool,ComponentProps<typeof Ionicons>["name"]>={trim:"cut-outline",text:"text-outline",audio:"musical-notes-outline",cover:"image-outline"};
function EditorPlayback({uri,height}:{uri:string;height:number}){
 const {s,colors}=useUi();const [duration,setDuration]=useState(0);const [error,setError]=useState("");
 const player=useVideoPlayer({uri,useCaching:false});
 useEffect(()=>{
  const read=()=>{const value=player.duration;setDuration(Number.isFinite(value)&&value>0?value:0);};
  read();const status=player.addListener("statusChange",event=>{read();if(event.status==="error")setError("No se pudo abrir este video. Selecciónalo nuevamente.");else if(event.status==="readyToPlay")setError("");});
  const app=AppState.addEventListener("change",state=>{if(state!=="active")player.pause();});
  return()=>{status.remove();app.remove();};
 },[player]);
 return <View style={{gap:8}}>
  <View style={{height,backgroundColor:colors.mediaDisc,borderRadius:JOBEEN_CONTROL.cardRadius,overflow:"hidden"}}>
   <VideoView player={player} style={{flex:1}} nativeControls contentFit="contain" surfaceType="textureView"/>
  </View>
  {!!error&&<Text accessibilityRole="alert" style={s.text}>{error}</Text>}
  <View style={{height:FLASH_PROGRESS_HEIGHT,backgroundColor:colors.mediaDisc,borderRadius:JOBEEN_CONTROL.buttonRadius}}>
   <FlashProgress player={player} clipId="editor-preview" active paused={false} alwaysVisible bottom={0}/>
  </View>
  <Text style={s.muted}>{duration>0?"Duración del original: "+playbackTime(duration):"Consultando duración…"}</Text>
 </View>;
}

/** Shared presentation only. A Highlight source must come from a future authorized candidate contract. */
export function MediaEditorSurface({mode,uri,onNext,enabled=true}:{mode:"flash"|"highlight";uri?:string;onNext?:()=>void;enabled?:boolean}){
 const {s,colors}=useUi();const {width,height}=useWindowDimensions();const focused=useIsFocused();
 const [foreground,setForeground]=useState(AppState.currentState==="active"||AppState.currentState===null);
 const [tool,setTool]=useState<MediaEditorTool|null>(null);
 useEffect(()=>{const sub=AppState.addEventListener("change",state=>{setForeground(state==="active"||state===null);if(state!=="active")setTool(null);});return()=>sub.remove();},[]);
 useEffect(()=>{if(!focused||!enabled)setTool(null);},[focused,enabled]);
 const previewHeight=editorPreviewHeight(width,height);
 const sourceReady=mode==="flash"&&!!uri&&enabled;
 const canPreview=sourceReady&&focused&&foreground&&tool===null;
 const activeTool=FLASH_EDITOR_TOOLS.find(item=>item.id===tool);
 return <View style={{gap:JOBEEN_CONTROL.panelGap}}>
  {canPreview?<EditorPlayback key={uri} uri={uri!} height={previewHeight}/>:<View style={{gap:8}}>
   <View style={{height:previewHeight,borderRadius:JOBEEN_CONTROL.cardRadius,backgroundColor:colors.mediaDisc,alignItems:"center",justifyContent:"center",padding:16,gap:8}}>
    <Ionicons name={mode==="highlight"?"cut-outline":"videocam-outline"} size={36} color={colors.mediaText}/>
    <Text style={[s.text,{color:colors.mediaText,textAlign:"center"}]}>{sourceReady?"Vista previa en pausa":mode==="highlight"?"Sin candidato autorizado":"Selecciona o graba un Flash"}</Text>
   </View>
   <View style={{height:FLASH_PROGRESS_HEIGHT,backgroundColor:colors.mediaDisc,borderRadius:JOBEEN_CONTROL.buttonRadius,justifyContent:"center",paddingHorizontal:12}}>
    <View style={{height:3,borderRadius:3,backgroundColor:colors.mediaProgressTrack}}/>
   </View>
   <Text style={s.muted}>{mode==="highlight"?"Los clips se cargarán al disponer de un candidato.":"Línea de tiempo disponible al seleccionar un video."}</Text>
  </View>}
  <View style={[s.panel,{padding:8,gap:4}]}>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:4,alignItems:"stretch"}}>
    {FLASH_EDITOR_TOOLS.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label+", en preparación"} accessibilityState={{disabled:!enabled}} disabled={!enabled} onPress={()=>setTool(item.id)}
     style={({pressed})=>({flexGrow:1,flexBasis:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,minHeight:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center",gap:4,paddingVertical:8,paddingHorizontal:2,borderRadius:JOBEEN_CONTROL.buttonRadius,opacity:!enabled?.5:pressed?.7:1})}>
     <Ionicons name={icons[item.id]} size={JOBEEN_CONTROL.icon} color={colors.ink}/>
     <Text style={[s.muted,{textAlign:"center",color:colors.ink}]}>{item.label}</Text>
    </Pressable>)}
   </View>
   <Text style={[s.muted,{textAlign:"center"}]}>Herramientas de edición en preparación.</Text>
  </View>
  <Button title="Siguiente" disabled={!sourceReady||!onNext} onPress={()=>onNext?.()}/>
  {activeTool&&focused&&enabled&&<BottomSheet visible onClose={()=>setTool(null)} title={activeTool.label}>
   <View style={{gap:12}}><Text style={s.text}>{activeTool.description}</Text><Text style={s.muted}>En preparación. No se modificará el archivo original.</Text><Button secondary title="Volver al editor" onPress={()=>setTool(null)}/></View>
  </BottomSheet>}
 </View>;
}

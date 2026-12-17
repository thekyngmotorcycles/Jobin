import { useEffect,useState } from "react";
import { AppState,Text,View } from "react-native";
import { router,Stack,useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useVideoPlayer,VideoView } from "expo-video";
import { PageFrame,PageState,Button,useUi } from "../../components/ui";
import { EmployerReportButton } from "../../components/EmployerReportButton";
import {AuthorizedLiveViewer} from "../../components/AuthorizedLiveViewer";
import {supabase} from "../../lib/supabase";
import { loadMedia,type MediaView } from "../../lib/safety-api";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../../lib/message-session";
import { bindPlaybackLifecycle } from "../../lib/playback-lifecycle";
function Playback({url}:{url:string}){
 const focused=useIsFocused();const player=useVideoPlayer({uri:url,useCaching:false},p=>{p.muted=false;});
 useEffect(()=>bindPlaybackLifecycle(player,focused,AppState.currentState,listener=>{const sub=AppState.addEventListener("change",listener);return()=>sub.remove();}),[player,focused]);
 return <VideoView player={player} nativeControls contentFit="contain" style={{width:"100%",maxWidth:405,alignSelf:"center",aspectRatio:9/16}}/>;
}
function WorkMediaContent({id}:{id:string}){
 const focused=useIsFocused();const {s}=useUi();
 const [snapshot,setSnapshot]=useState<{media:MediaView;scope:MessageScope}|null>(null);
 const media=snapshot?.media??null;const [error,setError]=useState("");const [loading,setLoading]=useState(true);
 useEffect(()=>{
  let current=true,reading=false,generation=0,scope:MessageScope|null=null;
  let foreground=AppState.currentState==="active"||AppState.currentState===null;
  let freshness:ReturnType<typeof setTimeout>|null=null;
  const clearLease=()=>{if(freshness)clearTimeout(freshness);freshness=null;};
  const invalidate=()=>{generation++;clearLease();setSnapshot(null);};
  setSnapshot(null);setLoading(!!focused);
  async function refresh(){
   if(reading||!current||!focused||!foreground)return;
   reading=true;const revision=generation;
   const valid=()=>current&&foreground&&focused&&generation===revision;
   try{
    const origin=scope??await captureMessageScope();if(!valid())return;
    scope=origin;
    const value=await loadMedia(id,origin);await assertMessageScope(origin);
    if(valid()){
     clearLease();setSnapshot({media:value,scope:origin});setError("");
     // A stalled request or offline state must not keep playing a previously authorized URL.
     freshness=setTimeout(()=>{if(valid()){setSnapshot(null);setError("No se pudo renovar el permiso de reproducción.");}},5000);
    }
   }catch(e){if(valid()){clearLease();setSnapshot(null);setError(e instanceof Error?e.message:"Contenido no disponible.");}}
   finally{reading=false;if(valid())setLoading(false);}
  }
  if(!focused)return;
  const app=AppState.addEventListener("change",state=>{
   foreground=state==="active";
   invalidate();
   if(foreground){setLoading(true);void refresh();}
  });
  const auth=supabase?.auth.onAuthStateChange(event=>{
   if(event==="INITIAL_SESSION")return;
   invalidate();scope=null;setLoading(true);
  });
  void refresh();const timer=setInterval(()=>void refresh(),2000);
  return()=>{current=false;generation++;clearLease();clearInterval(timer);app.remove();auth?.data.subscription.unsubscribe();};

 },[id,focused]);
 if(focused&&snapshot&&media?.kind==="live"&&media.status==="live"&&media.playbackUrl){
  return <><Stack.Screen options={{headerShown:false}}/><AuthorizedLiveViewer key={snapshot.scope.owner+":"+snapshot.scope.session+":"+id+media.playbackUrl} media={media} scope={snapshot.scope} url={media.playbackUrl}/></>;
 }
 return <><Stack.Screen options={{headerShown:true,title:"Trabajo profesional"}}/><PageFrame kind="management">
  {!!media&&<View style={{gap:4}}><Text accessibilityRole="header" style={s.h3}>{media.title}</Text>{!!media.author&&<Text style={s.muted}>{media.author}</Text>}</View>}
  {media?.playbackUrl?<Playback key={id+media.playbackUrl} url={media.playbackUrl}/>:<PageState kind={loading?"loading":error?"error":"info"} message={loading?"Consultando estado de publicación…":error||"Este contenido no está disponible para reproducir. Puede estar pendiente, finalizado o retirado."}/>}
  {media&&<EmployerReportButton mediaId={media.id} creatorId={media.creatorId}/>}
  <Button secondary title="Volver" onPress={()=>router.canGoBack()?router.back():router.replace("/streams")}/>
 </PageFrame></>;
}
export default function WorkMediaRoom(){
 const {id}=useLocalSearchParams<{id:string}>();const focused=useIsFocused();const {s}=useUi();
 // Unmount on blur or a route-ID change rather than briefly retaining another media's lease.
 if(!focused||typeof id!=="string"||!id)return <View style={s.screen}/>;
 return <WorkMediaContent key={id} id={id}/>;
}

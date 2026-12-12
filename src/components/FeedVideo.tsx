import { useFlashNavigationClearance } from "../theme/navigation";
import { useEffect,useRef,useState } from "react";
import { ActivityIndicator,AppState,Pressable,ScrollView,Text,TextInput,View,useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useVideoPlayer,VideoView } from "expo-video";
import { router } from "expo-router";
import type { FeedClip } from "../lib/feed";
import { bindPlaybackLifecycle } from "../lib/playback-lifecycle";
import { formatCount } from "../lib/feed";
import {videoDemoAsset,videoDemoEnabled} from "../lib/video-demo-runtime";
import {demoPlaybackState} from "../lib/video-demo-policy";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {LinearGradient} from "expo-linear-gradient";
import {FLASH_PLAYER,flashPlayerGeometry,flashStatusGeometry} from "../theme/flash-player";
import {royalHiveTypography} from "../theme/typography";
import {ROYAL_HIVE_PALETTE} from "../theme/palettes";
import {opacity} from "../theme/color";
import { useSocial } from "../state/SocialProvider";
import { useApp } from "../state/AppProvider";
import { useTheme } from "../state/ThemeProvider";
import {JobeenShareSheet} from "./JCardShareSheet";
import { Avatar,BottomSheet,IconButton,type IconName } from "./social-ui";
import { Button,useUi } from "./ui";
import {FlashProgress,PlaybackGlyph} from "./VideoPlaybackControls";
import {QuoteRequestSheet} from "./QuoteRequestsWorkspace";
function RailAction({icon,label,count,onPress,selected=false,color,size=FLASH_PLAYER.action,cellHeight}:{icon:IconName;label:string;count?:number;onPress:()=>void;selected?:boolean;color?:string;size?:number;cellHeight:number}){
 const {colors}=useTheme();
 const shadow={textShadowColor:colors.mediaShadow,textShadowRadius:2,textShadowOffset:{width:0,height:1}};
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected}} onPress={onPress} style={({pressed})=>({alignItems:"center",justifyContent:"center",minHeight:cellHeight,width:FLASH_PLAYER.touch,borderRadius:24,backgroundColor:colors.transparent,opacity:pressed?0.65:1})}>
 <Ionicons name={icon} size={size} color={color??colors.mediaText} style={shadow}/>
 {count!==undefined&&<Text numberOfLines={1} style={[shadow,{color:colors.mediaText,fontSize:FLASH_PLAYER.countFont,lineHeight:FLASH_PLAYER.countLine,fontWeight:"500",marginTop:1,fontVariant:["tabular-nums"]}]}>{formatCount(count)}</Text>}
 </Pressable>;
}
type FeedVideoProps={active:boolean;height:number;clip:FeedClip;contextualHome?:boolean;onScrubbingChange?:(id:string,dragging:boolean)=>void};
export function FeedVideo(props:FeedVideoProps){
 const [attempt,setAttempt]=useState(0);
 if(!videoDemoEnabled)return null;
 return <FeedVideoSession key={props.clip.postId+":"+attempt} {...props} onRetry={()=>setAttempt(n=>n+1)}/>;
}
function FeedVideoSession({active,height,clip,contextualHome=false,onScrubbingChange,onRetry}:FeedVideoProps&{onRetry:()=>void}){
 const {colors,theme}=useTheme();const overlayStyles={shadowText:{textShadowColor:colors.mediaShadow,textShadowOffset:{width:0,height:1},textShadowRadius:2}};const navClearance=useFlashNavigationClearance();const insets=useSafeAreaInsets(),{width,fontScale}=useWindowDimensions();const typography=royalHiveTypography(width,true);const [infoHeight,setInfoHeight]=useState(96);const g=flashPlayerGeometry(height,navClearance,insets.top+60,infoHeight,fontScale);const media=ROYAL_HIVE_PALETTE[theme].media;const {s}=useUi();const {name}=useApp();const social=useSocial();
 const [mediaState,setMediaState]=useState<ReturnType<typeof demoPlaybackState>>("loading");const [muted,setMuted]=useState(true);const [paused,setPaused]=useState(false);
 const [playFeedback,setPlayFeedback]=useState(false);const feedbackTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 useEffect(()=>{if(!active){setPlayFeedback(false);if(feedbackTimer.current)clearTimeout(feedbackTimer.current);}return()=>{if(feedbackTimer.current)clearTimeout(feedbackTimer.current);};},[active]);
 function togglePlayback(){if(!active||mediaState!=="ready")return;if(feedbackTimer.current)clearTimeout(feedbackTimer.current);if(paused){setPlayFeedback(true);feedbackTimer.current=setTimeout(()=>setPlayFeedback(false),420);}else setPlayFeedback(false);setPaused(!paused);}
 const [sheet,setSheet]=useState<"comments"|"creator"|"quote"|null>(null);const [draft,setDraft]=useState("");const [shareError,setShareError]=useState("");const [shareOpen,setShareOpen]=useState(false);
 useEffect(()=>{if(!active)setSheet(current=>current==="quote"?null:current);},[active]);
 const [expanded,setExpanded]=useState(false);
 const [disclosureVisible,setDisclosureVisible]=useState(true);
 useEffect(()=>{setDisclosureVisible(true);if(!active)return;const timer=setTimeout(()=>setDisclosureVisible(false),4500);return()=>clearTimeout(timer);},[active,clip.postId]);
 const disclosureLabels=[clip.disclosure?.creationMethod==="ai_generated"?"Generado con IA":clip.disclosure?.creationMethod==="ai_assisted"?"Editado con IA":null,clip.disclosure?.educationalDisclaimer?"Contenido educativo no verificado":null].filter((label):label is string=>!!label);
 const caption=clip.caption.trim().slice(0,200);
 const statusLayout=flashStatusGeometry(height,navClearance,infoHeight,insets.top,contextualHome,disclosureLabels.length>0);
 
 const player=useVideoPlayer(videoDemoAsset,p=>{p.loop=true;p.muted=true;});
 const ready=mediaState==="ready";const error=mediaState==="limit"?"El Flash supera los tres minutos.":mediaState==="error"?"No se pudo cargar el video.":"";
 const liked=social.likedPosts.includes(clip.postId),following=social.following.includes(clip.creatorId),saved=social.savedPosts.includes(clip.postId);
 const comments=social.comments[clip.postId]||[];const playing=active&&ready&&!paused&&!sheet&&!shareOpen;
 useEffect(()=>{
  const read=(status:string)=>{const next=demoPlaybackState(status,player.duration);if(next==="limit")player.pause();setMediaState(next);};
  const listener=player.addListener("statusChange",event=>read(event.status));
  read(player.status);
  return()=>listener.remove();
 },[player]);
 useEffect(()=>bindPlaybackLifecycle(player,playing,AppState.currentState,listener=>{
 const subscription=AppState.addEventListener("change",listener);
 return()=>subscription.remove();
 }),[playing,player]);
 useEffect(()=>{player.muted=muted;},[player,muted]);
 function share(){setShareError("");setShareOpen(true);}
 function sendComment(){if(!draft.trim())return;social.addComment(clip.postId,name||"You",draft);setDraft("");}
 return <View style={{height,width:"100%",backgroundColor:media,overflow:"hidden"}}>
 <VideoView player={player} style={{position:"absolute",inset:0,opacity:ready?1:0}} contentFit="cover" nativeControls={false} surfaceType="textureView" pointerEvents="none"/>
 <Pressable disabled={!ready} style={{position:"absolute",inset:0}} accessibilityRole="button" accessibilityLabel={paused?"Reproducir video":"Pausar video"} onPress={togglePlayback}>
 {active&&ready&&(paused||playFeedback)&&<View pointerEvents="none" style={{flex:1,justifyContent:"center",alignItems:"center"}}><PlaybackGlyph paused={paused}/></View>}
 </Pressable>
 {ready&&<View pointerEvents="none" style={{position:"absolute",left:0,right:0,top:0,height:insets.top}}><LinearGradient colors={[opacity(media,.78),opacity(media,.38)]} style={{flex:1}}/></View>}
 <View pointerEvents="none" style={{position:"absolute",left:0,right:0,bottom:0,height:Math.min(height,navClearance+infoHeight+52)}}>
  <LinearGradient colors={[opacity(media,0),opacity(media,.46)]} style={{flex:1}}/>
 </View>
 <Text pointerEvents="none" accessibilityLabel="Video e interacciones de ejemplo" style={[overlayStyles.shadowText,{position:"absolute",top:insets.top+(contextualHome?116:68),left:56,right:56,color:colors.mediaQuiet,fontSize:9,fontWeight:"500"}]}>DEMO · INTERACCIONES DE EJEMPLO</Text>
 {disclosureLabels.length>0&&<View style={{position:"absolute",top:insets.top+(contextualHome?140:92),left:56,right:70,alignItems:"flex-start"}}>
  {disclosureVisible?<View pointerEvents="none" accessibilityLabel={disclosureLabels.join(". ")} style={{backgroundColor:colors.mediaNotice,borderRadius:12,paddingHorizontal:10,paddingVertical:5,maxWidth:"100%"}}><Text numberOfLines={2} style={{color:colors.mediaText,fontSize:11,fontWeight:"600"}}>{disclosureLabels.join("  ·  ")}</Text></View>
  :<Pressable accessibilityRole="button" accessibilityLabel="Ver avisos del video" onPress={()=>setDisclosureVisible(true)} style={{backgroundColor:colors.mediaNotice,borderRadius:12,paddingHorizontal:9,paddingVertical:5}}><Ionicons name="information-circle-outline" size={15} color={colors.mediaText}/></Pressable>}
 </View>}
 <ScrollView nestedScrollEnabled scrollEnabled={g.railHeight<g.railCellHeight*FLASH_PLAYER.railCells} showsVerticalScrollIndicator={false} style={{position:"absolute",right:insets.right+FLASH_PLAYER.railMargin,top:g.railTop,height:g.railHeight,width:FLASH_PLAYER.railWidth}} contentContainerStyle={{alignItems:"center"}}>
 <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de "+clip.author} onPress={()=>router.push({pathname:"/creator/[id]",params:{id:clip.creatorId}})} style={{alignItems:"center",justifyContent:"center",width:FLASH_PLAYER.touch,height:g.railCellHeight}}>
  <Avatar uri={clip.avatar} name={clip.author} size={FLASH_PLAYER.avatar} framed={false}/>
 </Pressable>
 <RailAction cellHeight={g.railCellHeight} icon={liked?"heart":"heart-outline"} label={liked?"Quitar me gusta":"Me gusta"} count={clip.likes+(liked?1:0)} selected={liked} color={liked?colors.reaction:colors.mediaText} onPress={()=>social.toggleLike(clip.postId)}/>
 <RailAction cellHeight={g.railCellHeight} icon="chatbubble-ellipses-outline" label="Ver comentarios" count={clip.comments+comments.length} onPress={()=>setSheet("comments")}/>
 <RailAction cellHeight={g.railCellHeight} icon="arrow-redo-outline" label="Compartir video" count={clip.shares+(social.shares[clip.postId]||0)} onPress={()=>void share()}/>
 <RailAction cellHeight={g.railCellHeight} icon={saved?"bookmark":"bookmark-outline"} label={saved?"Quitar de guardados":"Guardar video"} selected={saved} onPress={()=>social.toggleSave(clip.postId)}/>
 <RailAction cellHeight={g.railCellHeight} size={FLASH_PLAYER.audio} icon={muted?"volume-mute-outline":"volume-high-outline"} label={(muted?"Activar sonido: ":"Silenciar: ")+clip.audio} selected={!muted} onPress={()=>setMuted(!muted)}/>
 </ScrollView>
 {active&&!ready&&<View pointerEvents="box-none" style={{position:"absolute",left:insets.left+FLASH_PLAYER.infoMargin,right:insets.right+FLASH_PLAYER.railMargin+FLASH_PLAYER.railWidth+8,top:statusLayout.top,bottom:statusLayout.bottom,alignItems:"center",justifyContent:"center",gap:4}}>
  {mediaState==="loading"?<><ActivityIndicator color={colors.mediaText}/><Text accessibilityLiveRegion="polite" style={{color:colors.mediaText,fontSize:typography.type.caption,lineHeight:typography.lineHeight.caption,textAlign:"center"}}>Cargando video…</Text></>:<>
   <Ionicons name="videocam-off-outline" size={24} color={colors.mediaText}/>
   <Text accessibilityLiveRegion="polite" style={{textAlign:"center",color:colors.mediaText,fontSize:typography.type.body,lineHeight:typography.lineHeight.body,fontWeight:"600"}}>{error}</Text>
   {mediaState==="error"&&<Pressable accessibilityRole="button" onPress={onRetry} style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center",paddingHorizontal:12}}><Text style={{color:colors.mediaProgressActive,fontSize:typography.type.action,lineHeight:typography.lineHeight.action,fontWeight:"600"}}>Reintentar</Text></Pressable>}
   <Text style={{textAlign:"center",color:colors.mediaMuted,fontSize:typography.type.caption,lineHeight:typography.lineHeight.caption}}>Desliza al siguiente.</Text>
  </>}
 </View>}
 {!!shareError&&<Text accessibilityLiveRegion="polite" style={{position:"absolute",left:12,right:64,bottom:g.progressBottom+48,color:colors.mediaText,backgroundColor:colors.mediaNotice,padding:8}}>{shareError}</Text>}
 <View pointerEvents="box-none" onLayout={e=>{const next=Math.round(e.nativeEvent.layout.height);setInfoHeight(previous=>previous===next?previous:next);}} style={{position:"absolute",left:insets.left+FLASH_PLAYER.infoMargin,right:insets.right+FLASH_PLAYER.railMargin+FLASH_PLAYER.railWidth+8,bottom:g.infoBottom}}>
 <View style={{flexDirection:"row",alignItems:"flex-end",gap:4,minHeight:48}}>
  <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de @"+clip.handle} onPress={()=>router.push({pathname:"/creator/[id]",params:{id:clip.creatorId}})} style={{flexShrink:1,minWidth:0,minHeight:48,justifyContent:"flex-end",paddingBottom:2}}>
   <Text numberOfLines={1} style={[overlayStyles.shadowText,{fontSize:typography.type.body,fontWeight:"600",color:colors.mediaText}]}>@{clip.handle}</Text>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={following?"Siguiendo a "+clip.handle:"Seguir a "+clip.handle} accessibilityState={{selected:following}} onPress={()=>social.toggleFollow(clip.creatorId)} style={{minWidth:48,minHeight:48,justifyContent:"flex-end",paddingBottom:3}}>
   <Text numberOfLines={1} style={[overlayStyles.shadowText,{fontSize:typography.type.secondary,fontWeight:"500",color:following?colors.mediaMuted:colors.mediaText}]}>{following?"· Siguiendo":"· Seguir"}</Text>
  </Pressable>
 </View>
 {!!caption&&<Pressable accessibilityRole="button" accessibilityLabel={expanded?"Contraer descripción":"Expandir descripción"} onPress={()=>setExpanded(value=>!value)} style={{minHeight:Math.max(48,typography.lineHeight.caption*fontScale+4),justifyContent:expanded?"flex-start":"center",paddingTop:expanded?2:0,maxHeight:expanded?Math.max(55,height*.25):undefined}}>
  {expanded?<ScrollView nestedScrollEnabled style={{maxHeight:Math.max(55,height*.25)}}><Text style={[overlayStyles.shadowText,{color:colors.mediaText,fontSize:typography.type.caption,lineHeight:typography.lineHeight.caption}]}>{caption}</Text></ScrollView>
  :<Text numberOfLines={1} style={[overlayStyles.shadowText,{color:colors.mediaText,fontSize:typography.type.caption,lineHeight:typography.lineHeight.caption}]}>{caption}</Text>}
 </Pressable>}
 <Pressable accessibilityRole="button" accessibilityLabel="Solicitar presupuesto de demostración" onPress={()=>setSheet("quote")} style={{minHeight:48,alignSelf:"flex-start",justifyContent:"center"}}><Text style={[overlayStyles.shadowText,{color:colors.mediaText,fontSize:typography.type.action,fontWeight:"600"}]}>Solicitar presupuesto</Text></Pressable>
 </View>
 {active&&ready&&!sheet&&!shareOpen&&<FlashProgress player={player} clipId={clip.id} active={active} paused={paused} bottom={g.progressBottom} right={insets.right+FLASH_PLAYER.railMargin+FLASH_PLAYER.railWidth+8} left={insets.left+FLASH_PLAYER.infoMargin} onScrubbingChange={onScrubbingChange}/>}
 {active&&sheet==="quote"&&<QuoteRequestSheet source="flash" recipient={clip.author} onClose={()=>setSheet(null)}/>}
 <BottomSheet visible={sheet==="comments"} title={formatCount(clip.comments+comments.length)+" comentarios"} onClose={()=>setSheet(null)}>
 <Text style={s.muted}>Conversación de ejemplo · tus comentarios permanecen en esta sesión de prueba.</Text>
 <ScrollView style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:20,paddingVertical:20}}>
 {[{id:"sample-a",author:"Community preview",text:"A closer look at the work behind the result."},{id:"sample-b",author:"Jobin demo",text:"What part of your work would you share?"},...comments].map(comment=><View key={comment.id} style={{flexDirection:"row",gap:12}}><Avatar name={comment.author} size={34} framed={false}/><View style={{flex:1,gap:4}}><Text style={s.h3}>{comment.author}</Text><Text style={s.text}>{comment.text}</Text></View></View>)}
 </ScrollView>
 <View style={{flexDirection:"row",alignItems:"center",gap:8,borderTopWidth:1,borderTopColor:colors.line,paddingTop:10}}>
 <TextInput accessibilityLabel="Escribir comentario" placeholder="Añadir comentario…" placeholderTextColor={colors.muted} value={draft} onChangeText={setDraft} maxLength={500} onSubmitEditing={sendComment} style={{flex:1,color:colors.ink,minHeight:48,backgroundColor:colors.accent,borderRadius:25,paddingHorizontal:16}}/>
 <IconButton icon="arrow-up" label="Publicar comentario" onPress={sendComment} background={colors.ink} color={colors.inverse}/></View>
 </BottomSheet>
 <BottomSheet visible={sheet==="creator"} title="Creator" onClose={()=>setSheet(null)}>
 <View style={{alignItems:"center",gap:15,paddingTop:24}}><Avatar uri={clip.avatar} name={clip.author} size={88}/><Text style={s.h2}>{clip.author}</Text><Text style={s.muted}>@{clip.handle} · {clip.role}</Text>
 <Button title={following?"Following":"Follow"} secondary={following} selected={following} onPress={()=>social.toggleFollow(clip.creatorId)}/>
 <Button secondary title="View service" onPress={()=>{setSheet(null);router.push({pathname:"/services",params:{professional:clip.creatorId}});}}/><Text style={s.muted}>Demo creator profile</Text></View>
 </BottomSheet>
 <JobeenShareSheet visible={shareOpen} onClose={()=>setShareOpen(false)} theme={theme}
  label={"@"+clip.handle+" · DEMO"} contentTitle="Compartir video"
  contentMessage={"Video de prueba de @"+clip.handle+" en Jobin (solo desarrollo)."}
  onShared={()=>social.addShare(clip.postId)} onError={setShareError}/>
 </View>;
}

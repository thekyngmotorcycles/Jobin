import {useEffect,useRef,useState} from "react";
import {Animated,AppState,Text,View,type GestureResponderEvent} from "react-native";
import Svg,{Circle,Path,Rect} from "react-native-svg";
import {useReducedMotion} from "react-native-reanimated";
import type {VideoPlayer} from "expo-video";
import {useTheme} from "../state/ThemeProvider";
import {playbackFraction,playbackTime,seekPosition} from "../lib/video-progress";
import {FLASH_PLAYER} from "../theme/flash-player";

export const FLASH_PROGRESS_HEIGHT=48;
export function PlaybackGlyph({paused}:{paused:boolean}){
 const {colors}=useTheme();const motion=useReducedMotion();const fade=useRef(new Animated.Value(1)).current;
 useEffect(()=>{fade.setValue(motion?1:.45);const a=Animated.timing(fade,{toValue:1,duration:motion?0:150,useNativeDriver:true});a.start();return()=>a.stop();},[paused,fade,motion]);
 return <Animated.View style={{opacity:fade}} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
  <Svg viewBox="0 0 64 64" width={60} height={60}>
   <Circle cx={32} cy={32} r={29} fill={colors.mediaSoftSurface} stroke={colors.mediaProgressActive} strokeWidth={1.5}/>
   {paused?<Path d="M24 18 Q21 17 21 22 L21 42 Q21 46 25 43 L45 34 Q49 32 44 29 Z" fill={colors.mediaProgressActive}/>:<><Rect x={21} y={19} width={8} height={26} rx={3} fill={colors.mediaProgressActive}/><Rect x={35} y={19} width={8} height={26} rx={3} fill={colors.mediaProgressActive}/></>}
  </Svg>
 </Animated.View>;
}
export function FlashProgress({player,clipId,active,paused,alwaysVisible=false,bottom,left=12,right=12,onScrubbingChange}:{player:VideoPlayer;clipId:string;active:boolean;paused:boolean;alwaysVisible?:boolean;bottom:number;left?:number;right?:number;onScrubbingChange?:(id:string,dragging:boolean)=>void}){
 const {colors}=useTheme(),reduceMotion=useReducedMotion();
 const [width,setWidth]=useState(0),[duration,setDuration]=useState(0),[position,setPosition]=useState(0),[preview,setPreview]=useState<number|null>(null);
 const [revealed,setRevealed]=useState(false),dragging=useRef(false),startX=useRef(0),seekIntent=useRef(false),timer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const shown=paused||revealed||alwaysVisible;
 const fade=useRef(new Animated.Value(paused||alwaysVisible?1:0)).current;
 function clearTimer(){if(timer.current){clearTimeout(timer.current);timer.current=null;}}
 function keepVisible(){clearTimer();if(alwaysVisible)return;setRevealed(true);if(!paused)timer.current=setTimeout(()=>{setRevealed(false);timer.current=null;},FLASH_PLAYER.seekHideMs);}
 useEffect(()=>{const motion=Animated.timing(fade,{toValue:shown?1:0,duration:reduceMotion?0:150,useNativeDriver:true});motion.start();return()=>motion.stop();},[shown,fade,reduceMotion]);
 useEffect(()=>{if(!active)return;const read=()=>{const d=player.duration;setDuration(Number.isFinite(d)&&d>0?d:0);};read();const status=player.addListener("statusChange",read);
 const app=AppState.addEventListener("change",state=>{if(state!=="active"){clearTimer();dragging.current=false;seekIntent.current=false;setPreview(null);setRevealed(false);onScrubbingChange?.(clipId,false);}});
 return()=>{status.remove();app.remove();clearTimer();if(dragging.current){dragging.current=false;onScrubbingChange?.(clipId,false);}};},[active,player,clipId,onScrubbingChange]);
 useEffect(()=>{if(!active||!shown)return;let alive=true;
 const read=()=>{if(alive&&!dragging.current)setPosition(player.currentTime);};
 player.timeUpdateEventInterval=.25;read();const time=player.addListener("timeUpdate",read);
 return()=>{alive=false;time.remove();try{player.timeUpdateEventInterval=0;}catch{/* Released player. */}};
 },[active,shown,player]);
 useEffect(()=>{if(paused){clearTimer();setRevealed(false);}else if(!dragging.current)setRevealed(false);},[paused]);
 const ready=active&&duration>0&&width>0;
 const display=preview??position,progress=playbackFraction(display,duration);
 function update(e:GestureResponderEvent){const next=seekPosition(e.nativeEvent.locationX,width,duration);setPreview(next);return next;}
 function finish(e?:GestureResponderEvent){if(!dragging.current)return;dragging.current=false;
  if(e&&ready&&seekIntent.current&&AppState.currentState==="active"){const next=seekPosition(e.nativeEvent.locationX,width,duration);try{player.currentTime=next;setPosition(next);}catch{/* Released video. */}}
  else setPosition(player.currentTime);
  seekIntent.current=false;setPreview(null);onScrubbingChange?.(clipId,false);keepVisible();
 }
 function adjust(delta:number){if(!ready||AppState.currentState!=="active")return;const next=Math.min(duration,Math.max(0,player.currentTime+delta));try{player.currentTime=next;setPosition(next);keepVisible();}catch{/* Released video. */}}
 return <View pointerEvents={ready?"auto":"none"} style={{position:"absolute",left,right,bottom,height:FLASH_PROGRESS_HEIGHT,justifyContent:"flex-end",paddingBottom:alwaysVisible?8:4,zIndex:5}}
  onLayout={e=>setWidth(e.nativeEvent.layout.width)}
  accessible={ready} accessibilityRole="adjustable" accessibilityLabel="Posición de reproducción"
  accessibilityState={{disabled:!ready}} accessibilityValue={{min:0,max:Math.round(duration),now:Math.round(progress*duration),text:playbackTime(display)+" de "+playbackTime(duration)}}
  accessibilityActions={[{name:"increment",label:"Adelantar 5 segundos"},{name:"decrement",label:"Retroceder 5 segundos"},{name:"activate",label:"Mostrar progreso"}]}
  onAccessibilityAction={e=>{if(e.nativeEvent.actionName==="increment")adjust(5);if(e.nativeEvent.actionName==="decrement")adjust(-5);if(e.nativeEvent.actionName==="activate"){setPosition(player.currentTime);keepVisible();}}}
  onStartShouldSetResponder={()=>ready} onMoveShouldSetResponder={()=>ready}
  onResponderGrant={e=>{clearTimer();dragging.current=true;startX.current=e.nativeEvent.locationX;seekIntent.current=shown;setPosition(player.currentTime);setRevealed(true);onScrubbingChange?.(clipId,true);if(seekIntent.current)update(e);}}
  onResponderMove={e=>{if(dragging.current&&(seekIntent.current||Math.abs(e.nativeEvent.locationX-startX.current)>4)){seekIntent.current=true;update(e);}}}
  onResponderRelease={e=>finish(e)} onResponderTerminate={()=>finish()} onResponderTerminationRequest={()=>false}>
  <Animated.View pointerEvents="none" accessible={false} style={{flex:1,justifyContent:"flex-end",gap:4,opacity:fade}}>
   {(!alwaysVisible||preview!==null)&&<View style={{flexDirection:"row",justifyContent:"space-between"}}><Text style={{color:colors.mediaText,fontSize:10,fontWeight:"500",fontVariant:["tabular-nums"],textShadowColor:colors.mediaShadow,textShadowRadius:3,textShadowOffset:{width:0,height:1}}}>{playbackTime(display)}</Text><Text style={{color:colors.mediaText,fontSize:10,fontWeight:"500",fontVariant:["tabular-nums"],textShadowColor:colors.mediaShadow,textShadowRadius:3,textShadowOffset:{width:0,height:1}}}>{playbackTime(duration)}</Text></View>}
   <View style={{height:alwaysVisible&&preview!==null?5:3,borderRadius:2,backgroundColor:alwaysVisible&&preview===null?colors.mediaProgressTrack:colors.mediaProgressTrackActive}}>
    <View style={{height:"100%",width:`${progress*100}%`,borderRadius:2,backgroundColor:alwaysVisible&&preview===null?colors.mediaProgress:colors.mediaProgressActive}}/>
    {(!alwaysVisible||preview!==null)&&<View style={{position:"absolute",left:`${progress*100}%`,top:-2,marginLeft:-3.5,width:7,height:7,borderRadius:3.5,backgroundColor:colors.mediaProgressActive}}/>}
   </View>
  </Animated.View>
 </View>;
}

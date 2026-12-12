import {createContext,useCallback,useContext,useLayoutEffect,useState,type ReactNode} from "react";
import {StyleSheet,View} from "react-native";
import Animated,{cancelAnimation,Easing,useAnimatedStyle,useReducedMotion,useSharedValue,withTiming} from "react-native-reanimated";
import {useTheme} from "../state/ThemeProvider";
import {JOBIN_STARTUP_BACKGROUND,JOBIN_WORDMARK_ASPECT} from "../theme/brand-art";
import {JobinWordmarkSvg} from "./JobinWordmark";

const StartupContext=createContext<(()=>void)|null>(null);
let startupShown=false;

function StartupArtwork(){
 const {theme}=useTheme();
 const reducedMotion=useReducedMotion();
 const distance=useSharedValue(reducedMotion?0:112);
 const opacity=useSharedValue(reducedMotion?1:0);
 const job=useAnimatedStyle(()=>({opacity:opacity.value,transform:[{translateX:-distance.value}]}));
 const end=useAnimatedStyle(()=>({opacity:opacity.value,transform:[{translateX:distance.value}]}));

 useLayoutEffect(()=>{
  if(reducedMotion){distance.value=0;opacity.value=1;return;}
  distance.value=withTiming(0,{duration:700,easing:Easing.bezier(.20,.75,.25,1)});
  opacity.value=withTiming(1,{duration:110,easing:Easing.linear});
  return ()=>{cancelAnimation(distance);cancelAnimation(opacity);};
 },[distance,opacity,reducedMotion]);

 return <View testID="jobin-startup" accessible accessibilityRole="progressbar" accessibilityLabel="Iniciando Jobin"
  style={[StyleSheet.absoluteFill,{zIndex:1,backgroundColor:JOBIN_STARTUP_BACKGROUND[theme],justifyContent:"center",alignItems:"center",overflow:"hidden"}]}>
  <View style={{width:240,maxWidth:"100%",aspectRatio:JOBIN_WORDMARK_ASPECT}}>
   <Animated.View testID="startup-job" style={[StyleSheet.absoluteFill,job]}>
    <JobinWordmarkSvg piece="job"/>
   </Animated.View>
   <Animated.View testID="startup-in" style={[StyleSheet.absoluteFill,end]}>
    <JobinWordmarkSvg piece="in"/>
   </Animated.View>
  </View>
 </View>;
}

/** Owns the initial surface across font loading and auth route remounts. */
export function StartupBoundary({children}:{children:ReactNode}){
 const [visible,setVisible]=useState(()=>!startupShown);
 const finish=useCallback(()=>setVisible(false),[]);
 useLayoutEffect(()=>{startupShown=true;},[]);

 return <StartupContext.Provider value={visible?finish:null}>
  <View style={{flex:1}}>
   <View style={{flex:1}} pointerEvents={visible?"none":"auto"}
    accessibilityElementsHidden={visible} importantForAccessibility={visible?"no-hide-descendants":"auto"}>
    {children}
   </View>
   {visible&&<StartupArtwork/>}
  </View>
 </StartupContext.Provider>;
}

export function useStartupVisible(){
 return useContext(StartupContext)!==null;
}

/** Dismiss at the real destination or recovery UI, without waiting for the motion. */
export function useFinishStartup(ready:boolean){
 const finish=useContext(StartupContext);
 useLayoutEffect(()=>{if(ready)finish?.();},[finish,ready]);
}

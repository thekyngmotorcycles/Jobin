import {memo,useCallback,useEffect,useMemo,useRef,useState} from "react";
import {AppState,StyleSheet,View,useWindowDimensions} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Canvas,LinearGradient,Path,Rect,RoundedRect,vec} from "@shopify/react-native-skia";
import {Accelerometer} from "expo-sensors";
import {cancelAnimation,useDerivedValue,useReducedMotion,useSharedValue,withTiming} from "react-native-reanimated";
import {metalColors,metalGrain,metalTilt,metalVisible,METAL_SENSOR_INTERVAL,METAL_REFLECTION_STOPS,METAL_EDGE_STOPS,type JCardMetalProps} from "../theme/jcard-metal";

/** Decoration only; sensor samples stay local and stop outside the active visible face. */
export const JCardMetalSurface=memo(function JCardMetalSurface({width,height,radius,light,active=false,scrollY}:JCardMetalProps){
 const ref=useRef<View>(null);
 const focused=useIsFocused(),reducedMotion=useReducedMotion();
 const {height:viewport}=useWindowDimensions();
 const [foreground,setForeground]=useState(AppState.currentState==="active");
 const [visible,setVisible]=useState(false);
 const frame=useRef<number|null>(null);
 const measureGeneration=useRef(0);
 const tiltX=useSharedValue(0),tiltY=useSharedValue(0);
 const colors=useMemo(()=>metalColors(light),[light]);
 const grain=useMemo(()=>metalGrain(width,height),[width,height]);
 const measure=useCallback(()=>{
  if(frame.current!==null)return;
  const generation=measureGeneration.current;
  frame.current=requestAnimationFrame(()=>{
   frame.current=null;
   ref.current?.measureInWindow((_x,y,_w,h)=>{
    if(generation===measureGeneration.current)setVisible(metalVisible(y,h,viewport));
   });
  });
 },[viewport]);
 useEffect(()=>{
  const subscription=AppState.addEventListener("change",state=>setForeground(state==="active"));
  return()=>subscription.remove();
 },[]);
 useEffect(()=>{
  if(!active||!focused||!foreground||reducedMotion||!scrollY){setVisible(false);return;}
  measure();
  const listener=scrollY.addListener(measure);
  return()=>{
   measureGeneration.current++;
   scrollY.removeListener(listener);
   if(frame.current!==null){cancelAnimationFrame(frame.current);frame.current=null;}
  };
 },[active,focused,foreground,reducedMotion,scrollY,measure,width,height]);
 useEffect(()=>{
  let alive=true;
  let subscription:ReturnType<typeof Accelerometer.addListener>|undefined;
  if(active&&focused&&foreground&&visible&&!reducedMotion&&scrollY){
   void Accelerometer.isAvailableAsync().then(available=>{
    if(!alive||!available)return;
    Accelerometer.setUpdateInterval(METAL_SENSOR_INTERVAL);
    subscription=Accelerometer.addListener(({x,y})=>{
     if(!alive)return;
     tiltX.value=withTiming(metalTilt(x),{duration:METAL_SENSOR_INTERVAL});
     tiltY.value=withTiming(metalTilt(y),{duration:METAL_SENSOR_INTERVAL});
    });
   }).catch(()=>{});
  }
  return()=>{
   alive=false;subscription?.remove();
   cancelAnimation(tiltX);cancelAnimation(tiltY);
   tiltX.value=0;tiltY.value=0;
  };
 },[active,focused,foreground,visible,reducedMotion,scrollY,tiltX,tiltY]);
 const start=useDerivedValue(()=>({x:width*(.02+tiltX.value*.30),y:height*(.34+tiltY.value*.22)}));
 const end=useDerivedValue(()=>({x:width*(.98+tiltX.value*.30),y:height*(.66+tiltY.value*.22)}));
 if(width<2||height<2)return null;
 return <View ref={ref} collapsable={false} onLayout={active&&focused&&foreground&&!reducedMotion&&scrollY?measure:undefined}
  pointerEvents="none" accessible={false} importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
  <Canvas style={{width,height}}>
   <Path path={grain} style="stroke" strokeWidth={.55} color={colors.grain}/>
   <Rect x={0} y={0} width={width} height={height}>
    <LinearGradient start={start} end={end} colors={colors.reflection} positions={METAL_REFLECTION_STOPS}/>
   </Rect>
   <RoundedRect x={1} y={1} width={width-2} height={height-2} r={Math.max(0,radius-1)} style="stroke" strokeWidth={1.2}>
    <LinearGradient start={vec(0,0)} end={vec(width,height)} colors={colors.edge} positions={METAL_EDGE_STOPS}/>
   </RoundedRect>
  </Canvas>
 </View>;
});

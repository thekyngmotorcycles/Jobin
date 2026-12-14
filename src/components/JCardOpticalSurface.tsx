import {Component,Suspense,lazy,useEffect,useState,type ReactNode} from "react";
import {AppState,View} from "react-native";
import {runOnJS,useAnimatedReaction,type SharedValue} from "react-native-reanimated";
import {loadJCardSkia} from "../lib/jcard-skia-platform";
import {jcardOpticalVisible,type JCardOpticalViewport} from "../lib/jcard-optical-motion";
import type {JCardRenderedMaterial} from "../theme/jcard-material-finish";
import type {JCardEngravingSide} from "../theme/jcard-engraving";

const OpticalCanvas=lazy(async()=>{
 await loadJCardSkia();
 return import("./JCardOpticalCanvas");
});

class OpticalBoundary extends Component<{fallback:ReactNode;children:ReactNode},{failed:boolean}>{
 state={failed:false};
 static getDerivedStateFromError(){return {failed:true};}
 render(){return this.state.failed?this.props.fallback:this.props.children;}
}

export function JCardOpticalSurface({id,width,height,base,mask,technique,side,angle,viewport,fallback}:{
 id:JCardRenderedMaterial;width:number;height:number;base:number;mask:number;technique:number;
 side:JCardEngravingSide;angle:SharedValue<number>;viewport:JCardOpticalViewport;fallback:ReactNode;
}){
 const [foreground,setForeground]=useState(()=>AppState.currentState!=="background");
 const [visible,setVisible]=useState(false);
 const {scrollY,bottom}=viewport;
 useEffect(()=>{
  const subscription=AppState.addEventListener("change",state=>setForeground(state==="active"));
  return ()=>subscription.remove();
 },[]);
 useAnimatedReaction(()=>jcardOpticalVisible(angle.value,side,scrollY?.value??0,bottom,foreground),(show,previous)=>{
  if(show!==previous)runOnJS(setVisible)(show);
 });
 if(!visible||!foreground)return fallback;
 return <OpticalBoundary fallback={fallback}>
  <Suspense fallback={fallback}>
   <View testID={"jcard-material-"+id} pointerEvents="none" accessible={false} style={{width,height}}>
    <OpticalCanvas id={id} base={base} mask={mask} technique={technique} width={width} height={height}
     angle={angle} fallback={fallback}/>
   </View>
  </Suspense>
 </OpticalBoundary>;
}

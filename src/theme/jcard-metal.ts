import type {Animated} from "react-native";

export type JCardMetalProps={width:number;height:number;radius:number;light:boolean;active?:boolean;scrollY?:Animated.Value};
export const METAL_SENSOR_INTERVAL=200;
export const METAL_REFLECTION_STOPS=[0,.34,.5,.66,1];
export const METAL_EDGE_STOPS=[0,.42,.7,1];
export function metalTilt(value:number){
 return Number.isFinite(value)?Math.max(-1,Math.min(1,value)):0;
}
export function metalVisible(y:number,height:number,viewport:number){
 return Number.isFinite(y)&&height>0&&viewport>0&&y<viewport&&y+height>0;
}
export function metalReflection(width:number,height:number,x=0,y=0){
 const cx=width*(.5+metalTilt(x)*.30),cy=height*(.5+metalTilt(y)*.22);
 return {start:{x:cx-width*.48,y:cy-height*.16},end:{x:cx+width*.48,y:cy+height*.16}};
}
export function metalColors(light:boolean){
 return {
  grain:light?"rgba(0,0,0,0.026)":"rgba(255,255,255,0.042)",
  reflection:light?["rgba(255,255,255,0)","rgba(255,255,255,0.05)","rgba(255,255,255,0.25)","rgba(0,0,0,0.035)","rgba(0,0,0,0)"]:["rgba(255,255,255,0)","rgba(255,255,255,0.025)","rgba(255,255,255,0.13)","rgba(0,0,0,0.065)","rgba(0,0,0,0)"],
  edge:light?["rgba(255,255,255,0.68)","rgba(255,255,255,0.12)","rgba(0,0,0,0.05)","rgba(0,0,0,0.23)"]:["rgba(255,255,255,0.28)","rgba(255,255,255,0.05)","rgba(0,0,0,0.10)","rgba(0,0,0,0.38)"],
 };
}
/** A single vector path keeps grain inexpensive; capped and stable across rerenders. */
export function metalGrain(width:number,height:number){
 const count=Math.min(96,Math.max(1,Math.floor(height/3)));
 return Array.from({length:count},(_,i)=>{
  const y=((i+.5)*height/count).toFixed(2);
  return "M 0 "+y+" H "+width;
 }).join(" ");
}

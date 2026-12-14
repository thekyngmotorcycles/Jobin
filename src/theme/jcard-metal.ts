export type JCardMetalProps={width:number;height:number;radius:number;light:boolean};
export const METAL_REFLECTION_STOPS=[0,.48,1];
export const METAL_EDGE_STOPS=[0,.48,1];
/** Fixed broad corner lighting; never a travelling or dark middle stripe. */
export function metalReflection(width:number,height:number){
 return {start:{x:0,y:0},end:{x:width,y:height}};
}
export function metalColors(light:boolean){
 return {
  grain:light?"rgba(0,0,0,0.018)":"rgba(255,255,255,0.027)",
  reflection:light?["rgba(255,255,255,0.24)","rgba(255,255,255,0.04)","rgba(255,255,255,0)"]:["rgba(255,255,255,0.10)","rgba(255,255,255,0.025)","rgba(255,255,255,0)"],
  edge:light?["rgba(255,255,255,0.85)","rgba(255,255,255,0.15)","rgba(0,0,0,0.16)"]:["rgba(255,255,255,0.36)","rgba(255,255,255,0.08)","rgba(0,0,0,0.26)"],
 };
}
export function metalGrain(width:number,height:number){
 const count=Math.min(96,Math.max(1,Math.floor(height/2.5)));
 return Array.from({length:count},(_,i)=>"M 0 "+((i+.5)*height/count).toFixed(2)+" H "+width).join(" ");
}

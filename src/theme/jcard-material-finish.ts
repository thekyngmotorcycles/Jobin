/** Static material optics. The palette is shared by gallery, profile and Wallet.
 * Gradients use alpha over the approved pigment; no sensors or animated glare. */
const white=(alpha:number)=>"rgba(255,255,255,"+alpha+")";
const black=(alpha:number)=>"rgba(0,0,0,"+alpha+")";
export const JCARD_MATERIAL_GLOSS_COLORS=[white(.30),white(0)] as const;
export const materialFinishes={
 "plastic-frost":{stops:[white(.20),white(.04),black(.06)],locations:[0,.60,1],grain:.07,edge:.12,gloss:0},
 "plastic-gloss":{stops:[white(.30),white(.03),black(.10)],locations:[0,.34,1],grain:0,edge:.18,gloss:.16},
 "plastic-satin":{stops:[white(.15),white(.02),black(.13)],locations:[0,.55,1],grain:0,edge:.12,gloss:0},
 "plastic-brushed":{stops:[white(.16),white(.02),black(.12)],locations:[0,.55,1],grain:.13,edge:.14,gloss:0},
 "metal-brushed":{stops:[white(.26),white(.03),black(.19)],locations:[0,.46,1],grain:.23,edge:.31,gloss:0},
 "metal-satin":{stops:[white(.15),white(.02),black(.18)],locations:[0,.52,1],grain:.12,edge:.23,gloss:0},
 "metal-edge":{stops:[white(.22),white(.04),black(.19)],locations:[0,.55,1],grain:.19,edge:.48,gloss:0},
} as const;
export type MaterialPattern=keyof typeof materialFinishes;
export function materialFinish(pattern:string){return Object.prototype.hasOwnProperty.call(materialFinishes,pattern)?materialFinishes[pattern as MaterialPattern]:null;}
/** A single path with deterministic, short directionally brushed marks. */
export function materialGrain(width:number,height:number){
 if(!Number.isFinite(width)||!Number.isFinite(height)||width<=0||height<=0)return "";
 const count=Math.min(96,Math.max(12,Math.ceil(height/3)));
 return Array.from({length:count},(_,i)=>{
 const y=(i+.5)*height/count,x=((i*37)%97)/97*width*.16;
 const end=width-((i*19)%31)/31*width*.13;
 return "M "+x.toFixed(2)+" "+y.toFixed(2)+" H "+end.toFixed(2);
 }).join(" ");
}

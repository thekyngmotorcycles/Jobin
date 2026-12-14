import {cardMaterial,isRenderedMaterial,jcardMaterialFinishes,JCARD_MATERIAL_METRICS,JCARD_PROFILE_METAL_THICKNESS} from "./jcard-material-finish.ts";
/** Paper only: an opaque 2.5 dp cardstock edge, not a moving reflection. */
export const JCARD_PAPER_DEPTH=2.5;
export const JCARD_PAPER_PERSPECTIVE=1000;
export const jcardPaperDepth={
 light:{edge:"#CFC3B1",shadow:"0px 7px 15px rgba(66,52,34,0.20)"},
 dark:{edge:"#665F57",shadow:"0px 7px 15px rgba(0,0,0,0.25)"},
 sand:{edge:"#9C896D",shadow:"0px 7px 15px rgba(66,52,34,0.20)"},
 slate:{edge:"#657278",shadow:"0px 7px 15px rgba(0,0,0,0.22)"},
} as const;
export type JCardPaperMaterial={edge:string;shadow:string;depth?:number;radius?:number};
export function paperMaterial(id:string):JCardPaperMaterial|undefined{
 return id==="paper-light"?jcardPaperDepth.light:id==="paper-dark"?jcardPaperDepth.dark:id==="paper-sand"?jcardPaperDepth.sand:id==="paper-slate"?jcardPaperDepth.slate:undefined;
}
const royalHiveEdges={
 light:{edge:"#CFC3B1",shadow:jcardPaperDepth.light.shadow},
 dark:{edge:"#27375D",shadow:jcardPaperDepth.dark.shadow},
} as const;
export function jcardPhysicalMaterial(id:string,theme:"light"|"dark",profileWidth?:number):JCardPaperMaterial|undefined{
 if(!cardMaterial(id))return paperMaterial(id);
 const optics=isRenderedMaterial(id)?jcardMaterialFinishes[id]:undefined;
 const edge=optics?{edge:optics.line,shadow:jcardPaperDepth.dark.shadow}:paperMaterial(id)??royalHiveEdges[theme];
 const depth=profileWidth!==undefined&&optics?.family==="metal"?JCARD_PROFILE_METAL_THICKNESS*profileWidth/370:JCARD_MATERIAL_METRICS.depth;
 return {...edge,depth,radius:JCARD_MATERIAL_METRICS.radius};
}
/** Project the near cut edge around the same origin and perspective as the face. */
export function paperEdgeProjection(angle:number,width:number,height:number,topInset:number,depth=JCARD_PAPER_DEPTH,radius=30){
 "worklet";
 const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
 const amount=Math.abs(sin);
 const nearX=(sin>=0?-1:1)*width/2;
 const scale=JCARD_PAPER_PERSPECTIVE/(JCARD_PAPER_PERSPECTIVE-Math.min(width/2,JCARD_PAPER_PERSPECTIVE/2)*amount);
 const centerX=width/2+nearX*cos*scale;
 const projectedWidth=depth*amount*scale;
 // The straight portion of the rounded edge grows into the full silhouette at 90°.
 const visibleHeight=Math.max(0,height-2*Math.min(radius,height/2)*(1-amount))*scale;
 const centerY=(height+topInset)/2+topInset/2*scale;
 return {left:centerX-projectedWidth/2,top:centerY-visibleHeight/2,width:projectedWidth,height:visibleHeight,opacity:Math.min(1,amount*8)};
}

/** Project the exit of a bore from the same rotation used by the face. */
export function perforationView(angle:number,width:number,depth:number){
 "worklet";
 const local=((angle+90)%180+180)%180-90;
 const radians=local*Math.PI/180;
 const travel=depth*Math.sin(radians)/Math.max(.01,Math.cos(radians));
 const scale=width/370;
 const limit=5.2*scale;
 const occlusion=scale>0?Math.max(0,Math.min(1,(Math.abs(travel)-limit)/(1.15*scale))):0;
 return {exitOffset:-Math.max(-limit,Math.min(limit,travel)),occlusion};
}

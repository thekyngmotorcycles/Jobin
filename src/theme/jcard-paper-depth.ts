/** Paper only: an opaque 2.5 dp cardstock edge, not a moving reflection. */
export const JCARD_PAPER_DEPTH=2.5;
export const JCARD_PAPER_PERSPECTIVE=1000;
export const jcardPaperDepth={
 light:{edge:"#CFC3B1",shadow:"0px 7px 15px rgba(66,52,34,0.20)"},
 dark:{edge:"#665F57",shadow:"0px 7px 15px rgba(0,0,0,0.25)"},
 sand:{edge:"#9C896D",shadow:"0px 7px 15px rgba(66,52,34,0.20)"},
 slate:{edge:"#657278",shadow:"0px 7px 15px rgba(0,0,0,0.22)"},
} as const;
export type JCardPaperMaterial=typeof jcardPaperDepth[keyof typeof jcardPaperDepth];
export function paperMaterial(id:string):JCardPaperMaterial|undefined{
 return id==="paper-light"?jcardPaperDepth.light:id==="paper-dark"?jcardPaperDepth.dark:id==="paper-sand"?jcardPaperDepth.sand:id==="paper-slate"?jcardPaperDepth.slate:undefined;
}
/** Project the near cut edge around the same origin and perspective as the face. */
export function paperEdgeProjection(angle:number,width:number,height:number,topInset:number){
 "worklet";
 const radians=angle*Math.PI/180,cos=Math.cos(radians),sin=Math.sin(radians);
 const amount=Math.abs(sin);
 const nearX=(sin>=0?-1:1)*width/2;
 const scale=JCARD_PAPER_PERSPECTIVE/(JCARD_PAPER_PERSPECTIVE-Math.min(width/2,JCARD_PAPER_PERSPECTIVE/2)*amount);
 const centerX=width/2+nearX*cos*scale;
 const projectedWidth=JCARD_PAPER_DEPTH*amount*scale;
 // The straight portion of the rounded edge grows into the full silhouette at 90°.
 const visibleHeight=Math.max(0,height-2*Math.min(30,height/2)*(1-amount))*scale;
 const centerY=(height+topInset)/2+topInset/2*scale;
 return {left:centerX-projectedWidth/2,top:centerY-visibleHeight/2,width:projectedWidth,height:visibleHeight,opacity:Math.min(1,amount*8)};
}

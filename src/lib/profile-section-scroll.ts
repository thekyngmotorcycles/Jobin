/** Web scrolls the actual React Native Web scroll node after layout, not the outer device viewer. */
export function scrollProfileWeb(node:{getScrollableNode?:()=>unknown;scrollTo:(options:{y:number;animated:boolean})=>void}|null,y:number,animated:boolean){
 if(!node||!Number.isFinite(y)||y<=0)return;
 const target=node.getScrollableNode?.() as {scroll?:(options:{top:number;behavior:"smooth"|"instant"})=>void}|null|undefined;
 // RN Web assigns its own {y, animated} method to the DOM node’s scrollTo.
 if(typeof target?.scroll==="function")target.scroll({top:y,behavior:animated?"smooth":"instant"});
 else node.scrollTo({y,animated});
}

export function profileHeroOffset(y:number){
 "worklet";
 return Math.max(0,Math.min(320,y*0.5));
}

export function profileTabOffset(y:number,anchor:number){
 "worklet";
 return anchor>0?Math.max(0,y-anchor):0;
}

export function profileChromeRetreat(y:number,anchor:number,height:number){
 "worklet";
 const start=Math.max(1,anchor-height);
 const end=Math.max(start+1,anchor);
 return Math.max(0,Math.min(1,(y-start)/(end-start)));
}

export type ProfilePin={getSnapshot:()=>boolean;subscribe:(listener:()=>void)=>()=>void};

/** Only the shadow and visitor controls need React updates at the pin threshold. */
export function createProfilePin(){
 let pinned=false;
 const listeners=new Set<()=>void>();
 return {
  getSnapshot:()=>pinned,
  subscribe(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};},
  set(next:boolean){
   if(next===pinned)return;
   pinned=next;
   listeners.forEach(listener=>listener());
  },
 };
}

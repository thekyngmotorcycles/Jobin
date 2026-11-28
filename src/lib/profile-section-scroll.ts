/** Web scrolls the actual React Native Web scroll node after layout, not the outer device viewer. */
export function scrollProfileWeb(node:{getScrollableNode?:()=>unknown;scrollTo:(options:{y:number;animated:boolean})=>void}|null,y:number,animated:boolean){
 if(!node||!Number.isFinite(y)||y<=0)return;
 const target=node.getScrollableNode?.() as {scrollTo?:(options:{top:number;behavior:"smooth"|"instant"})=>void}|null|undefined;
 if(typeof target?.scrollTo==="function")target.scrollTo({top:y,behavior:animated?"smooth":"instant"});
 else node.scrollTo({y,animated});
}

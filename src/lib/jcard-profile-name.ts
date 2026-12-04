export const JCARD_NAME_BADGE_WIDTH=19;
export function jcardNameBadgeSpace(cardWidth:number){
 return (JCARD_NAME_BADGE_WIDTH+4)*cardWidth/370;
}
export const JCARD_PROFILE_NAME_MAX=20;
export const jcardProfileNameLimits=(cardWidth:number,side:"personal"|"business"="personal")=>({max:Math.max(13,(side==="personal"?21.5:22)*cardWidth/370),min:13});
/** Initial width estimate; native Text enforces final available width. */
export function estimateJCardNameWidth(value:string,size:number,scale:number){
 return Array.from(value).reduce((sum,c)=>sum+(/\s/u.test(c)?0.28:/[ilIíìï.,'!|]/u.test(c)?0.29:/[MW@%&]/u.test(c)?0.88:/[A-ZÁÉÍÓÚÑ]/u.test(c)?0.69:/[mw]/u.test(c)?0.8:/[\u0300-\u036f]/u.test(c)?0:/[^\u0000-\u024f]/u.test(c)?1:0.57),0)*size*Math.max(1,scale);
}
/** Limit the visible name, never change the stored legal or business name. */
export function fitJCardProfileName(value:string,width:number,cardWidth:number,scale:number,side:"personal"|"business"="personal"){
 const chars=Array.from(value.trim().replace(/\s+/gu," "));
 const {max,min}=jcardProfileNameLimits(cardWidth,side);
 const limit=Math.max(1,width-2*jcardNameBadgeSpace(cardWidth));
 const shortened=chars.length>JCARD_PROFILE_NAME_MAX;
 const display=shortened?chars.slice(0,JCARD_PROFILE_NAME_MAX-1).join("").trimEnd()+"…":chars.join("");
 const start=chars.length>=JCARD_PROFILE_NAME_MAX?max-1:max;
 const fits=(s:string,size:number)=>estimateJCardNameWidth(s,size,scale)<=limit;
 for(let size=Math.max(min,start);;size=Math.max(min,size-1)){
  if(fits(display,size))return {lines:[display],fontSize:size,truncated:shortened,min,max};
  if(size===min)break;
 }
 const visible=Array.from(display.replace(/…$/u,""));let count=visible.length;
 while(count>0&&!fits(visible.slice(0,count).join("").trimEnd()+"…",min))count--;
 return {lines:[visible.slice(0,count).join("").trimEnd()+"…"],fontSize:min,truncated:true,min,max};
}

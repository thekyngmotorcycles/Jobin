// Casa keeps its cards mounted, but Android needn't fetch public photographs
// for cards far outside the scroll window. No URL or account state lives here.
export function createHomePhotoWindow(){
 let sectionTop:number|undefined,offset=0,height=0;
 const pending=new Map<object,{top:number;bottom:number;load:()=>void}>();
 function update(){
  if(sectionTop===undefined||height<=0)return;
  const start=offset-height-sectionTop,end=offset+height*2-sectionTop;
  for(const [key,row] of pending){
   if(row.top>end||row.bottom<start)continue;
   pending.delete(key);
   row.load();
  }
 }
 return {
  setSectionTop(top:number){
   if(!Number.isFinite(top)||top===sectionTop)return;
   sectionTop=top;update();
  },
  setHeight(nextHeight:number){
   if(!Number.isFinite(nextHeight)||nextHeight<=0||height===nextHeight)return;
   height=nextHeight;update();
  },
  scroll(y:number){
   if(!Number.isFinite(y)||y===offset)return;
   offset=y;update();
  },
  measure(key:object,top:number,extent:number,load:()=>void){
   if(!Number.isFinite(top)||!Number.isFinite(extent)||extent<=0)return;
   pending.set(key,{top,bottom:top+extent,load});update();
  },
  forget(key:object){pending.delete(key);},
 };
}
export type HomePhotoWindow=ReturnType<typeof createHomePhotoWindow>;

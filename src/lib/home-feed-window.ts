export const HOME_FEED_INITIAL_ROWS=8;
export const HOME_FEED_NEXT_ROWS=8;

type Layout={key:string;bottom:number;reveal?:()=>void};

/** This controller remembers a numeric scroll position, never a post or image. */
export function createHomeFeedWindow(restore?:(offset:number)=>void){
 let height=0,offset=0,layout:Layout|null=null;
 let position:{key:string;offset:number}|null=null;
 let awaitingRestore=false;
 function update(){
  if(!layout||height<=0)return;
  const {bottom}=layout;
  if(awaitingRestore&&position){
   // A deep return first needs enough fresh rows to reach the old offset.
   if(!layout.reveal||bottom-height>=position.offset){
    const target=position.offset;
    awaitingRestore=false;
    if(Math.abs(target-offset)>=1){offset=target;restore?.(target);}
   }
  }
  if(!layout.reveal||bottom-(awaitingRestore&&position?position.offset:offset)>height*2)return;
  const {reveal}=layout;
  layout.reveal=undefined;
  reveal(); // Do not add another group until a new layout is measured.
 }
 return {
  setHeight(value:number){
   if(!Number.isFinite(value)||value<=0)return;
   height=value;update();
  },
  scroll(y:number){
   if(!Number.isFinite(y))return;
   offset=Math.max(0,y);
   if(layout&&position&&!awaitingRestore)position.offset=offset;
   update();
  },
  measure(key:string,bottom:number,reveal?:()=>void){
   if(!Number.isFinite(bottom)||bottom<=0)return;
   if(position?.key!==key){position={key,offset};awaitingRestore=false;}
   layout={key,bottom,reveal};update();
  },
  clear(){
   layout=null;
   awaitingRestore=!!position?.offset;
  },
  jumpToTop(){
   offset=0;awaitingRestore=false;
   if(position)position.offset=0;
  },
 };
}
export type HomeFeedWindow=ReturnType<typeof createHomeFeedWindow>;

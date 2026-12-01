export const MATERIAL_PREVIEW_SIZE=[288,192] as const;
export const MATERIAL_DETAIL_SIZE=[864,576] as const;

export function materialPresentation(width:number,height:number,detail:boolean,density:number){
 return detail&&Math.max(width*density/MATERIAL_PREVIEW_SIZE[0],height*density/MATERIAL_PREVIEW_SIZE[1])>1?"full":"preview";
}
export function materialDetailKey(id:string,version:number){
 return `${id}:${version}:${MATERIAL_DETAIL_SIZE.join("x")}:high-density`;
}

/** Decoded public artwork only. A subscriber may keep its displayed image after eviction. */
export function createMaterialCache<T>(budget:number){
 const entries=new Map<string,{image:T;bytes:number}>();
 let used=0;
 return {
  read(key:string){
   const entry=entries.get(key);
   if(!entry)return undefined;
   entries.delete(key);
   entries.set(key,entry);
   return entry.image;
  },
  retain(key:string,image:T,bytes:number){
   if(!Number.isFinite(bytes)||bytes<=0||bytes>budget)return;
   used-=entries.get(key)?.bytes??0;
   entries.delete(key);
   entries.set(key,{image,bytes});
   used+=bytes;
   for(const [oldest,entry] of entries){
    if(used<=budget)break;
    used-=entry.bytes;
    entries.delete(oldest);
   }
  },
  clear(){entries.clear();used=0;},
  get bytes(){return used;},
 };
}

type Task<T>={key:string;work:()=>Promise<T>;listeners:Set<(result:T)=>void>};
/** One decode at a time. Pending work with no consumers can be discarded. */
export function createMaterialDecodeQueue<T>(schedule:(run:()=>void)=>void){
 const jobs=new Map<string,Task<T>>();
 let scheduled=false;
 const pump=()=>{
  if(scheduled||!jobs.size)return;
  scheduled=true;
  schedule(()=>{
   const task=jobs.values().next().value;
   if(!task){scheduled=false;return;}
   if(!task.listeners.size){
    jobs.delete(task.key);
    scheduled=false;
    pump();
    return;
   }
   void Promise.resolve().then(task.work).then(value=>{
    for(const receiver of task.listeners)receiver(value);
   }).catch(()=>{}).finally(()=>{
    jobs.delete(task.key);
    scheduled=false;
    pump();
   });
  });
 };
 return {
  request(key:string,work:()=>Promise<T>,receiver:(result:T)=>void){
   let task=jobs.get(key);
   if(!task){
    task={key,work,listeners:new Set()};
    jobs.set(key,task);
   }
   const subscription=task;
   subscription.listeners.add(receiver);
   pump();
   return ()=>{subscription.listeners.delete(receiver);};
  },
  /** Recheck at start even for an item queued behind another material. */
  hasConsumers(key:string){return (jobs.get(key)?.listeners.size??0)>0;},
 };
}

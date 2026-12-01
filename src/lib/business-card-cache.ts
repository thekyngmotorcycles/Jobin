import {assertAccountOwner} from "./account-scope";
import {supabase} from "./supabase";
import {sessionMarkerKey} from "./session-lifetime";
import {createBusinessSessionMemory} from "./business-session-memory";
import {assertMessageScope,type MessageScope} from "./message-session";
import {readCloudBusiness} from "./jcard-cloud";
import {sessionExitFence} from "./session-exit-fence";
import type {BusinessCardData} from "./jcard";

export const EMPTY_BUSINESS_CARD:BusinessCardData={
 name:"",businessHandle:"",category:"",opened:"",closed:"",services:[],
 location:"",email:"",emailSecondary:"",phone:"",phoneSecondary:"",
 phoneLabel:"",phoneSecondaryLabel:"",licenseVerified:false,rating:null,reviewCount:0
};
const memory=createBusinessSessionMemory<BusinessCardData>();
let observed:string|null=null;
let revision=0;
let pending:{scope:MessageScope;request:Promise<BusinessCardData>}|null=null;
function invalidate(){revision++;pending=null;memory.clear();}
sessionExitFence.subscribe(()=>{if(sessionExitFence.current())invalidate();});
supabase?.auth.onAuthStateChange((event,session)=>{
 let next:string|null=null;
 try{if(session)next=sessionMarkerKey(session.user.id,session.access_token);}catch{/* fail closed */}
 if(next!==observed||event==="SIGNED_OUT")invalidate();
 observed=next;
});
/** Leave jobin.business.card.v1 and jobeen.business.card.v2.* untouched on disk.
 * Neither legacy snapshot is eligible for automatic restoration or upload. */
export function clearBusinessCardMemory(){invalidate();}
export async function readScopedBusinessCard(owner:string,scope:MessageScope):Promise<BusinessCardData|null>{
 if(scope.owner!==owner)throw Error("La cuenta cambió.");
 await assertAccountOwner(owner,scope.session);
 return memory.read(scope);
}
export async function writeScopedBusinessCard(owner:string,card:BusinessCardData,scope:MessageScope){
 if(scope.owner!==owner)throw Error("La cuenta cambió.");
 await assertAccountOwner(owner,scope.session);
 revision++;pending=null;memory.write(scope,card);
}

/** One owner/session refresh shared by Home prefetch and the profile. A local edit
 * invalidates any older request; a failed refresh never erases a valid snapshot. */
export async function refreshScopedBusinessCard(owner:string,scope:MessageScope):Promise<BusinessCardData>{
 if(owner!==scope.owner)throw Error("La cuenta cambió.");
 await assertMessageScope(scope);
 if(pending?.scope.owner===owner&&pending.scope.session===scope.session)return pending.request;
 const generation=revision;
 const request=(async()=>{
  const row=await readCloudBusiness(owner,scope);
  await assertMessageScope(scope);
  if(generation!==revision)throw Error("La JCard cambió. Vuelve a intentarlo.");
  const card={...EMPTY_BUSINESS_CARD,...(row??{})};
  memory.write(scope,card);
  return card;
 })();
 pending={scope,request};
 try{return await request;}finally{if(pending?.request===request)pending=null;}
}
export async function warmOwnBusinessCard(scope:MessageScope){
 if(await readScopedBusinessCard(scope.owner,scope))return;
 await refreshScopedBusinessCard(scope.owner,scope);
}

import {assertMessageScope,captureMessageScope,type MessageScope} from "./message-session";
import {requireSupabase} from "./supabase";
export type JCardVisibility={personal_enabled:boolean;personal_show_experience:boolean;business_enabled:boolean;business_show_email:boolean;business_show_phone:boolean;business_show_reviews?:boolean};
export const DEFAULT_JCARD_VISIBILITY:JCardVisibility={personal_enabled:true,personal_show_experience:true,business_enabled:true,business_show_email:false,business_show_phone:false,business_show_reviews:false};
export async function readJCardVisibility(ownerId:string,expectedScope?:MessageScope):Promise<JCardVisibility>{
 const scope=expectedScope?await captureMessageScope(expectedScope):null;
 const table=(requireSupabase() as any).from("jcard_visibility");
 const fields="personal_enabled,business_enabled,business_show_email,business_show_phone,personal_show_experience";
 let {data,error}=await table.select(fields+",business_show_reviews").eq("owner_id",ownerId).maybeSingle();
 if(error?.code==="42703"||error?.code==="PGRST204"){
  if(scope)await assertMessageScope(scope);
  ({data,error}=await table.select(fields).eq("owner_id",ownerId).maybeSingle());
 }
 if(error)throw error;
 if(scope)await assertMessageScope(scope);
 return {...DEFAULT_JCARD_VISIBILITY,...(data??{})};
}
export async function saveJCardVisibility(value:JCardVisibility,expectedOwner?:string,expectedScope?:MessageScope,saveExperience=false,saveBusinessReviews=false):Promise<void>{
 if(!value.personal_enabled&&!value.business_enabled)throw new Error("Debes mantener al menos una JCard activa.");
 const db=requireSupabase(),scope=await captureMessageScope(expectedScope),user={id:scope.owner};
 if(expectedOwner&&user.id!==expectedOwner)throw new Error("La cuenta cambió.");
 await assertMessageScope(scope);
 const {personal_show_experience,business_show_reviews,...otherVisibility}=value;
 const patch={...otherVisibility,...(saveExperience&&{personal_show_experience}),...(saveBusinessReviews&&{business_show_reviews:business_show_reviews===true})};
 const {error}=await (db as any).from("jcard_visibility").upsert({owner_id:user.id,...patch,updated_at:new Date().toISOString()},{onConflict:"owner_id"});
 if(error)throw error;
 await assertMessageScope(scope);
}

import {requireSupabase} from "./supabase";
import {loadPublicCard} from "./professional-api";
import {personalAvatarUrl} from "./personal-jcard-photo";
import {assertMessageScope,captureMessageScope,type MessageScope} from "./message-session";

export type CVRequest={id:string;owner_id:string;requester_id:string;status:"pending"|"approved"|"denied"|"revoked";created_at:string};
export type CVRequesterIdentity={name:string;avatar?:string;kind:"personal"|"company"};
export type IdentifiedCVRequest=CVRequest&{requester?:CVRequesterIdentity};
export const cvStatusLabel:Record<CVRequest["status"],string>={pending:"Pendiente de autorización",approved:"Acceso autorizado",denied:"Acceso rechazado",revoked:"Acceso revocado"};
const fields="id,owner_id,requester_id,status,created_at";
export async function requestCV(owner:string,expectedScope?:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 if(owner===scope.owner)throw Error("No necesitas solicitar acceso a tu propio historial.");
 const {data,error}=await (requireSupabase() as any).rpc("request_employment_access",{p_owner:owner});
 if(error)throw error;
 await assertMessageScope(scope);
 return data;
}
export async function cvRequests(expectedScope?:MessageScope):Promise<CVRequest[]>{
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await (requireSupabase() as any).from("employment_access_requests").select(fields)
  .or(`owner_id.eq.${scope.owner},requester_id.eq.${scope.owner}`).order("created_at",{ascending:false});
 if(error)throw error;
 await assertMessageScope(scope);
 return ((data??[]) as CVRequest[]).filter(r=>r.owner_id===scope.owner||r.requester_id===scope.owner);
}
/** Resolve only incoming requests belonging to this session via the existing public projection. */
export async function identifyCVRequesters(rows:CVRequest[],expectedScope:MessageScope):Promise<IdentifiedCVRequest[]>{
 const scope=await captureMessageScope(expectedScope);
 const incoming=rows.filter(row=>row.owner_id===scope.owner);
 const ids=[...new Set(incoming.map(row=>row.requester_id))];
 const identities=new Map<string,CVRequesterIdentity>();
 for(let index=0;index<ids.length;index+=6){
  await Promise.all(ids.slice(index,index+6).map(async id=>{
   try{const card=await loadPublicCard(id,scope);if(card.id!==id||!card.name?.trim())return;
    identities.set(id,{name:card.name.trim(),avatar:personalAvatarUrl(card.avatar),kind:card.accountType});
   }catch{/* Hidden or unavailable public profile: no private lookup or UUID fallback. */}
  }));
  await assertMessageScope(scope);
 }
 await assertMessageScope(scope);
 return incoming.map(row=>({...row,requester:identities.get(row.requester_id)}));
}
export async function respondCV(id:string,approve:boolean,expectedScope?:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 const {error}=await (requireSupabase() as any).rpc("respond_employment_access",{p_request:id,p_approve:approve});
 if(error)throw error;
 await assertMessageScope(scope);
}
export async function revokeCV(id:string,expectedScope?:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 const {error}=await (requireSupabase() as any).rpc("revoke_employment_access",{p_request:id});
 if(error)throw error;
 await assertMessageScope(scope);
}
export async function approvedCV(owner:string,expectedScope?:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await (requireSupabase() as any).rpc("read_approved_employment",{p_owner:owner});
 if(error)throw error;
 await assertMessageScope(scope);
 return (data??[]) as {company:string;role:string;from_year:number;to_year:number|null}[];
}

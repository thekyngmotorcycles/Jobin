import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope,type MessageScope} from "./message-session";
import {parseManagedBusiness,type ManagedBusiness} from "./business-management-model";
async function call<T>(expected:MessageScope,name:string,args:Record<string,unknown>):Promise<T>{
 const scope=await captureMessageScope({...expected});
 const {data,error}=await (requireSupabase() as any).rpc(name,args);
 await assertMessageScope(scope);
 if(error)throw Error(error.message);
 return data as T;
}
export async function createBusiness(expected:MessageScope,id:string,name:string,handle:string){
 const result=await call<string>(expected,"jobin_business_create",{p_id:id,p_name:name.trim(),p_handle:handle.trim().toLowerCase()});
 if(result!==id)throw Error("No se pudo confirmar la empresa.");
 return result;
}
export async function listManagedBusinesses(expected:MessageScope,after:string|null=null){
 const data=await call<{items:unknown[];nextCursor:string|null}>(expected,"jobin_business_management_page",{p_after:after,p_limit:25});
 if(!data||!Array.isArray(data.items)||!(data.nextCursor===null||typeof data.nextCursor==="string"))throw Error("Empresas no disponibles.");
 const items=data.items.map(parseManagedBusiness);
 if(items.some(x=>!x))throw Error("Respuesta empresarial no válida.");
 return {items:items as ManagedBusiness[],nextCursor:data.nextCursor};
}
export function editBusiness(expected:MessageScope,business:ManagedBusiness,fields:Pick<ManagedBusiness,"name"|"handle"|"bio"|"city"|"region"|"industry">){
 return call<number>(expected,"jobin_business_edit",{p_company:business.id,p_expected:business.profile_revision,p_name:fields.name,p_handle:fields.handle,p_bio:fields.bio,p_city:fields.city,p_region:fields.region,p_industry:fields.industry});
}
/** Server-side publication pilot must independently authorize the company. */
export function publishBusiness(expected:MessageScope,business:ManagedBusiness){
 return call<number>(expected,"jobin_business_publish",{p_company:business.id,p_expected:business.profile_revision});
}

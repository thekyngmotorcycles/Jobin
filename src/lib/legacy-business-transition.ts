import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope,type MessageScope} from "./message-session";
import {parseLegacyBusinessInventory,type LegacyBusinessSourceKind} from "./legacy-business-transition-model";
async function call<T>(expected:MessageScope,name:string,args:Record<string,unknown>):Promise<T>{
 const scope=await captureMessageScope({...expected});
 const {data,error}=await (requireSupabase() as any).rpc(name,args);
 await assertMessageScope(scope);
 if(error)throw Error(error.message);
 return data as T;
}
export async function loadLegacyBusinessInventory(expected:MessageScope){
 const result=parseLegacyBusinessInventory(await call<unknown>(expected,"jobin_legacy_business_inventory",{}));
 if(!result)throw Error("Transición empresarial no disponible.");
 return result;
}
export async function planLegacyBusinessTransition(expected:MessageScope,source:LegacyBusinessSourceKind,companyId:string,revision:number|null=null){
 const result=await call<number>(expected,"jobin_legacy_business_plan",{p_source:source,p_company:companyId,p_expected:revision});
 if(!Number.isSafeInteger(result)||result<1)throw Error("No se pudo confirmar la propuesta.");
 return result;
}
export async function cancelLegacyBusinessTransition(expected:MessageScope,source:LegacyBusinessSourceKind,revision:number){
 const result=await call<number>(expected,"jobin_legacy_business_cancel",{p_source:source,p_expected:revision});
 if(!Number.isSafeInteger(result)||result<1)throw Error("No se pudo confirmar la cancelación.");
 return result;
}

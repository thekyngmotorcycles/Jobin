import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope,type MessageScope} from "./message-session";
import {parseCompanyCardIndex} from "./company-jcard-model";
export type CanonicalCompanyCard={id:string;name:string;handle:string;category:string|null;bio:string;city:string|null;region:string|null;avatar:string|null;licenseVerified:boolean;rating:number|null;reviewCount:number;followers:number;profileUrl:string};
async function rpc<T>(expected:MessageScope,name:string,args:Record<string,unknown>):Promise<T>{
 const scope=await captureMessageScope({...expected});
 const {data,error}=await (requireSupabase() as any).rpc(name,args);
 await assertMessageScope(scope);
 if(error)throw Error(error.message);
 return data as T;
}
export async function loadLinkedCompanyCards(expected:MessageScope,personId:string,after:string|null=null){
 const value=await rpc<unknown>(expected,"jobin_personal_business_cards",{p_person:personId,p_after:after,p_limit:25});
 const page=parseCompanyCardIndex(value);
 if(!page)throw Error("Tarjetas empresariales no disponibles.");
 return page;
}
export async function loadCanonicalCompanyCard(expected:MessageScope,companyId:string){
 const card=await rpc<CanonicalCompanyCard|null>(expected,"jobin_public_company_card",{p_company:companyId});
 if(card&&card.id!==companyId)throw Error("Perfil empresarial no disponible.");
 return card;
}
export function setPersonalCompanyCardPreference(expected:MessageScope,companyId:string,publicLink:boolean,primary:boolean){
 return rpc<void>(expected,"jobin_personal_business_card_set",{p_company:companyId,p_public:publicLink,p_primary:primary});
}

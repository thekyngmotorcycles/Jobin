import type {WorkspaceContext} from "./workspace-context";
import {uploadSecuredFile} from "./private-attachment-android";
import type {PendingEvidence} from "./private-attachment";
import { requireSupabase } from "./supabase";
import {assertMessageScope,captureMessageScope,type MessageScope} from "./message-session";
import type { Database, Json } from "./database.types";
import type { ProfessionalCatalog, ProfessionalWorkspace, RealCard, CredentialRequest, EducationOption, OrganizationData, CareerResult } from "./professional-types";

export function professionDisplayName(code:string,label:string):string {
 if(code==="tecnico_hvac_aire_acondicionado")return "Técnico HVAC";
 if(code==="refrigeracion")return "Técnico en Refrigeración";
 return label;
}
type Functions=Database["public"]["Functions"];
type Phase2Rpc=Extract<keyof Functions,
 "jobin_save_jcard"|"jobin_set_profession"|"jobin_remove_unverified_profession"|"jobin_set_organization_kind"|"jobin_submit_credential"|
 "jobin_decide_credential"|"jobin_verify_training"|"jobin_define_rank"|"jobin_grant_rank"|"jobin_set_representative"|"jobin_set_scope_active"|
 "jobin_contact_career"|"jobin_respond_career">;

export async function professionalMutation<N extends Phase2Rpc>(name:N,args:Functions[N]["Args"],expectedScope?:MessageScope) {
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().rpc(name,args);
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
 return data;
}
function decode<T>(data:Json|null,error:{message:string}|null):T {
 if(error)throw new Error(error.message);
 if(data===null)throw new Error("No se encontró el perfil.");
 return data as unknown as T;
}
export async function replacePrimaryProfession(oldProfession:string,newProfession:string,training:"graduado"|"in_academy"|"practica",institution:string|null,expectedScope?:MessageScope):Promise<void> {
 const scope=await captureMessageScope(expectedScope);
 const {error}=await requireSupabase().rpc("jobin_replace_unverified_profession",{
  old_profession:oldProfession,new_profession:newProfession,training,institution
 });
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
}
export async function replaceSecondaryProfession(oldProfession:string,newProfession:string,training:"graduado"|"in_academy"|"practica",institution:string|null,expectedScope?:MessageScope):Promise<void> {
 const scope=await captureMessageScope(expectedScope);
 const {error}=await requireSupabase().rpc("jobin_replace_unverified_secondary_profession",{
  old_profession:oldProfession,new_profession:newProfession,training,institution
 });
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
}
export async function loadCatalog():Promise<ProfessionalCatalog> {
 const {data,error}=await requireSupabase().rpc("jobin_professional_catalog");
 const catalog=decode<ProfessionalCatalog>(data,error);
 return {...catalog,professions:catalog.professions.map(p=>({...p,label:professionDisplayName(p.code,p.label)}))};
}
export async function loadWorkspace(expectedScope?:MessageScope):Promise<ProfessionalWorkspace|null> {
 const client=requireSupabase();
 let owner=expectedScope?.owner;
 if(!expectedScope){
  const {data:{session},error}=await client.auth.getSession();
  if(error)throw error;
  if(!session)return null;
  owner=session.user.id;
 }
 const scope=await captureMessageScope(expectedScope);
 const user={id:scope.owner};
 if(owner!==user.id)throw Error("La sesión cambió.");
 const {data,error}=await client.rpc("jobin_professional_workspace");
 const result=decode<ProfessionalWorkspace>(data,error);
 if(!result.card)throw new Error("El perfil no está disponible.");
 if(result.card.id!==user.id)throw new Error("La sesión cambió. Vuelve a cargar el perfil.");
 await assertMessageScope(scope);
 const professions=result.professions.map(p=>({...p,label:professionDisplayName(p.profession_code,p.label)}));
 const primary=professions.find(p=>p.primary_profession);
 return {...result,professions,card:primary?{...result.card,role:primary.label}:result.card};
}
export async function loadPublicCard(id:string,expectedScope?:MessageScope):Promise<RealCard> {
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().rpc("jobin_jcard_data",{target:id});
 const result=decode<RealCard>(data,error);
 await assertMessageScope(scope);
 if(result.id!==id)throw Error("El perfil no está disponible.");
 // Optional public aggregate; never request another account\'s private employment rows.
 const experience=await requireSupabase().rpc("jobeen_public_primary_experience" as never,{p_target:id} as never);
 await assertMessageScope(scope);
 const months:unknown=experience.data;
 return {...result,primaryExperienceMonths:!experience.error&&typeof months==="number"&&Number.isSafeInteger(months)&&months>=0?months:undefined};
}
export async function loadOrganization(id?:string):Promise<OrganizationData> {
 const {data,error}=await requireSupabase().rpc("jobin_organization_data",id?{target:id}:{});
 return decode<OrganizationData>(data,error);
}
export async function loadQueue(status:"pending"|"approved"|"rejected"="pending",expectedScope?:MessageScope):Promise<CredentialRequest[]> {
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().rpc("jobin_credential_queue",{status_filter:status});
 const rows=decode<CredentialRequest[]>(data,error);
 await assertMessageScope(scope);
 return rows.filter(r=>r.status===status);
}
export async function loadEducation(profession:string):Promise<EducationOption[]> {
 const {data,error}=await requireSupabase().rpc("jobin_education_options",{profession});
 return decode<EducationOption[]>(data,error);
}
export async function searchCareers(profession:string,city:string,mode:"students"|"companies"):Promise<CareerResult[]> {
 const {data,error}=await requireSupabase().rpc("jobin_career_search",{profession,city,mode});
 return decode<CareerResult[]>(data,error);
}
export async function uploadCredential(file:PendingEvidence,profession:string,expectedScope:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 const path=await uploadSecuredFile(scope,"report-evidence",file,"professional-certificates");
 try { await professionalMutation("jobin_submit_credential",{profession,path},scope); }
 catch { throw new Error("No se pudo confirmar el registro del documento. Actualiza tus solicitudes antes de reintentar."); }
}
export async function credentialPreview(path:string,expectedScope:MessageScope):Promise<string> {
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().storage.from("professional-certificates").createSignedUrl(path,120);
 if(error)throw Error("No se pudo abrir el documento privado.");
 await assertMessageScope(scope);
 return data.signedUrl;
}

/** Public catalog of specialty options, grouped by stable profession code. */
export async function loadSpecialtyCatalog():Promise<Record<string,string[]>> {
 const {data,error}=await requireSupabase().rpc("jobin_specialty_catalog" as never);
 if(error)throw new Error(error.message);
 return (data??{}) as Record<string,string[]>;
}
/** Only the signed-in owner can change their declared specialties. */
export async function saveProfessionSpecialties(profession:string,specialties:string[],expectedScope?:MessageScope):Promise<void> {
 const scope=await captureMessageScope(expectedScope);
 const {error}=await requireSupabase().rpc("jobin_set_profession_specialties" as never,{p_profession:profession,p_specialties:specialties} as never);
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
}

export interface ProfessionalSearchResult {
 id:string;name:string;handle:string;city:string|null;region:string|null;
 profession:string;profession_code:string;specialties:string[];verified:boolean;
 verified_seals:number;business_rating:number;business_reviews:number;
 account_type:"personal"|"company";match_rank:number;trust_rank:number;
}
/** Server ranks relevance first and verified professional evidence second.
 * Personal profiles never receive fabricated star ratings. */
export async function findProfessionals(query:string,city:string,profession:string,specialty:string,expectedScope?:MessageScope):Promise<ProfessionalSearchResult[]> {
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().rpc("jobin_find_professionals" as never,{
  p_query:query.trim(),p_city:city.trim(),p_profession:profession,p_specialty:specialty,p_limit:50
 } as never);
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
 return (data??[]) as ProfessionalSearchResult[];
}

/** People are personal accounts with no profession declared; they are not professionals. */
export interface PersonSearchResult {id:string;name:string;handle:string;city:string|null;region:string|null}
export async function findPeople(query:string,city:string,expectedScope?:MessageScope):Promise<PersonSearchResult[]>{
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().rpc("jobeen_find_people" as never,{p_query:query.trim(),p_city:city.trim(),p_limit:50} as never);
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
 return (data??[]) as PersonSearchResult[];
}

/** Unified search for every registered, active account, regardless of profession. */
export interface AllAccountSearchResult {id:string;name:string;handle:string;city:string|null;region:string|null;account_type:"person"|"professional"|"company";profession:string}
export async function findAllAccounts(query:string,city:string,expectedScope?:MessageScope):Promise<AllAccountSearchResult[]>{
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().rpc("jobeen_find_all_accounts" as never,{p_query:query.trim(),p_city:city.trim(),p_limit:50} as never);
 if(error)throw new Error(error.message);
 await assertMessageScope(scope);
 return (data??[]) as AllAccountSearchResult[];
}

/** Scoped verified employment. No legacy fallback or company impersonation. */
export type CompanyVerifiedEmployment={id:string;company_id:string;worker_id:string;job_title:string;worker_name:string;started_on:string;ended_on:string|null;worker_consented_at:string|null;company_approved_at:string|null;can_represent:boolean};
async function companyProfessionalRpc<T>(context:WorkspaceContext,name:string,args:Record<string,unknown>):Promise<T>{
 if(context.space.kind!=="shared"||!context.space.id)throw Error("Selecciona una empresa autorizada.");
 const scope=await captureMessageScope({...context.identity});
 const {data,error}=await (requireSupabase() as any).rpc(name,{...args,p_company:context.space.id});
 if(error)throw Error(error.message);
 await assertMessageScope(scope);
 return data as T;
}
export async function getCompanyVerifiedEmployment(context:WorkspaceContext,after:string|null=null,limit=25){
 const result=await companyProfessionalRpc<{items:CompanyVerifiedEmployment[];nextCursor:string|null}>(context,"jobin_company_verified_employment",{p_after:after,p_limit:limit});
 if(context.space.kind!=="shared")throw Error("Selecciona una empresa autorizada.");
 const company=context.space.id;
 if(!result||!Array.isArray(result.items)||result.items.some(row=>!row||row.company_id!==company)||!(result.nextCursor===null||typeof result.nextCursor==="string"))throw Error("Respuesta empresarial no válida.");
 return result;
}
export function approveCompanyEmployment(context:WorkspaceContext,id:string){return companyProfessionalRpc<void>(context,"jobin_company_approve_employment",{p_record:id});}
export function endCompanyEmployment(context:WorkspaceContext,id:string,endDate:string){return companyProfessionalRpc<void>(context,"jobin_company_end_employment",{p_record:id,p_end_date:endDate});}
export function setCompanyRepresentative(context:WorkspaceContext,id:string,approved:boolean){return companyProfessionalRpc<void>(context,"jobin_company_set_representative",{p_record:id,p_approved:approved});}

/** The local vault remains bound to the human session; remote files belong to
 * the selected canonical company. RLS is the authority, never uploader ID. */
type CompanyDocumentBucket="professional-certificates"|"company-documents";
function capturedCompanyDocumentContext(context:WorkspaceContext){
 if(context.space.kind!=="shared"||!context.space.id)throw Error("Selecciona una empresa autorizada.");
 return {identity:{...context.identity},space:{kind:"shared" as const,id:context.space.id}};
}
function assertCompanyDocumentPath(company:string,path:string){
 if(!path.startsWith("business/"+company+"/")||!/^business\/[0-9a-f-]{36}\/[0-9a-f-]{36}\.(pdf|jpg|png)$/.test(path))throw Error("Documento empresarial no disponible.");
}
export async function submitCompanyCredential(context:WorkspaceContext,profession:string,file:PendingEvidence){
 const captured=capturedCompanyDocumentContext(context);
 const scope=await captureMessageScope(captured.identity);
 const path=await uploadSecuredFile(scope,"report-evidence",file,"professional-certificates","",captured.space.id);
 return companyProfessionalRpc<string>(captured,"jobin_company_submit_credential",{p_profession:profession,p_path:path});
}
export function requestCompanyVerification(context:WorkspaceContext,industry:string,municipality:string,state:string){
 return companyProfessionalRpc<string>(capturedCompanyDocumentContext(context),"jobin_company_request_verification",{p_industry:industry,p_municipality:municipality,p_state:state});
}
export async function attachCompanyVerificationDocument(context:WorkspaceContext,request:string,kind:"license"|"authorization"|"insurance"|"other",authority:string,number:string,expires:string|null,file:PendingEvidence){
 const captured=capturedCompanyDocumentContext(context);
 const scope=await captureMessageScope(captured.identity);
 const path=await uploadSecuredFile(scope,"report-evidence",file,"company-documents","",captured.space.id);
 return companyProfessionalRpc<string>(captured,"jobin_company_attach_document",{p_request:request,p_kind:kind,p_path:path,p_authority:authority,p_number:number,p_expires:expires});
}
export async function listCompanyDocumentRequests(context:WorkspaceContext,kind:"credential"|"verification"|"document",after:string|null=null,limit=25){
 const captured=capturedCompanyDocumentContext(context);
 const result=await companyProfessionalRpc<{items:(Record<string,unknown>&{company_id:string})[];nextCursor:string|null}>(captured,"jobin_company_document_requests",{p_kind:kind,p_after:after,p_limit:limit});
 if(!result||!Array.isArray(result.items)||result.items.some(row=>!row||row.company_id!==captured.space.id)||!(result.nextCursor===null||typeof result.nextCursor==="string"))throw Error("Respuesta empresarial no válida.");
 return result;
}
/** Authenticated download, not a persistent bearer URL. Do not cache on disk. */
export async function downloadCompanyDocument(context:WorkspaceContext,bucket:CompanyDocumentBucket,path:string){
 const captured=capturedCompanyDocumentContext(context);
 assertCompanyDocumentPath(captured.space.id,path);
 const scope=await captureMessageScope(captured.identity);
 const {data,error}=await requireSupabase().storage.from(bucket).download(path);
 await assertMessageScope(scope);
 if(error||!data)throw Error("No se pudo abrir el documento empresarial.");
 return data;
}

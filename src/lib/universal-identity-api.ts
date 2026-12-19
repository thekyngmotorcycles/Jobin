import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope,type MessageScope} from "./message-session";
import type {WorkspaceContext} from "./workspace-context";
import {parseConfirmedPanel} from "./universal-panel-model";
export type IdentitySearchResult={id:string;name:string;handle:string;city:string|null;region:string|null;account_type:"person"|"professional"|"company";profession:string;identity_kind:"legacy"|"business"};
export type IdentitySearchKind="all"|"person"|"professional"|"company";
export async function searchPublicIdentities(expected:MessageScope,query:string,city:string,kind:IdentitySearchKind="all"){
 const scope=await captureMessageScope({...expected});
 const {data,error}=await (requireSupabase() as any).rpc("jobin_identity_search",{p_query:query.trim(),p_city:city.trim(),p_kind:kind,p_limit:50});
 await assertMessageScope(scope);
 if(error)throw Error(error.message);
 if(!Array.isArray(data)||data.some((r:IdentitySearchResult)=>!r||typeof r.id!=="string"||!["legacy","business"].includes(r.identity_kind)||!["person","professional","company"].includes(r.account_type)||(r.identity_kind==="business"&&r.account_type!=="company")||(kind!=="all"&&r.account_type!==kind)))throw Error("Búsqueda no disponible.");
 return data as IdentitySearchResult[];
}
export async function confirmPanelContext(context:WorkspaceContext){
 const captured:WorkspaceContext={identity:{...context.identity},space:{...context.space}};
 const scope=await captureMessageScope({...captured.identity});
 const {data,error}=await (requireSupabase() as any).rpc("jobin_panel_context",{p_kind:captured.space.kind,p_space:captured.space.kind==="shared"?captured.space.id:null});
 await assertMessageScope(scope);
 if(error)throw Error(error.message);
 const panel=parseConfirmedPanel(data,captured);
 if(!panel)throw Error("No se pudo verificar el contexto del Panel.");
 return panel;
}

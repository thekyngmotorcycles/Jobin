import {createScopedRpcClient} from "./supabase";
import {captureMessageScope,assertMessageScope,readScopedMessageCredential} from "./message-session";
import type {WorkspaceContext} from "./workspace-context";
import {captureCompanyQuoteScope,companyQuoteResponseStillCurrent,decodeCompanyQuoteCase,decodeCompanyQuotePage,parseCompanyQuoteTransition} from "./company-quote-case-model";
import type {RequestTransition} from "./service-case";
import type {RequestFilter} from "./quote-request-ui";
/** Candidate access, not the personal JQuote workspace. No route mounted. */
export async function openCompanyQuoteCases(context:WorkspaceContext,currentContext:()=>WorkspaceContext){
 const captured=captureCompanyQuoteScope(context),company=captured.space.id;
 const scope=await captureMessageScope({...captured.identity});
 const client=createScopedRpcClient(()=>readScopedMessageCredential(scope));
 async function guard(){companyQuoteResponseStillCurrent(captured,currentContext());await assertMessageScope(scope);companyQuoteResponseStillCurrent(captured,currentContext());}
 async function call(name:string,args:Record<string,unknown>){
  await guard();
  const {data,error}=await client.rpc(name,{...args,p_company:company}).retry(false);
  await guard();
  if(error)throw Error("JQuote empresarial no disponible.");
  return data;
 }
 if(await call("jobin_company_quote_available",{})!==true)return null;
 return {
  context:captured,
  async receive(enabled:boolean|null=null){const data=await call("jobin_company_quote_receiving",{p_enabled:enabled});if(typeof data!=="boolean"||(enabled!==null&&data!==enabled))throw Error("Recepción no confirmada.");return data;},
  async list(filter:RequestFilter,after:string|null=null){return decodeCompanyQuotePage(await call("jobin_company_quote_case_list",{p_filter:filter,p_after:after,p_limit:25}),after,25,filter,scope.owner);},
  async read(id:string){const data=await call("jobin_company_quote_case_read",{p_case:id});return data===null?null:decodeCompanyQuoteCase(data,company,id,scope.owner);},
  async transition(value:RequestTransition){
   const c=parseCompanyQuoteTransition(value);
   const result=decodeCompanyQuoteCase(await call("jobin_company_quote_case_transition",{p_case:c.caseId,p_expected:c.expectedRevision,p_op:c.operationId,p_action:c.action}),company,c.caseId,scope.owner);
   if(result.revision!==c.expectedRevision+1||result.status!==(c.action==="begin_review"?"review":"information"))throw Error("Cambio no confirmado.");
   return result;
  }
 };
}

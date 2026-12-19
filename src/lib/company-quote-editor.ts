import {createScopedRpcClient} from "./supabase";
import {captureMessageScope,assertMessageScope,readScopedMessageCredential} from "./message-session";
import type {WorkspaceContext} from "./workspace-context";
import {captureCompanyQuoteScope,companyQuoteResponseStillCurrent} from "./company-quote-case-model";
import {companyQuoteEditorCommand,type CompanyQuoteEditorOperation} from "./company-quote-editor-model";
/** Internal candidate transport for the existing editor contracts. No UI mount. */
export async function openCompanyQuoteEditor(context:WorkspaceContext,currentContext:()=>WorkspaceContext){
 const captured=captureCompanyQuoteScope(context),company=captured.space.id;
 const scope=await captureMessageScope({...captured.identity});
 const client=createScopedRpcClient(()=>readScopedMessageCredential(scope));
 async function guard(){companyQuoteResponseStillCurrent(captured,currentContext());await assertMessageScope(scope);companyQuoteResponseStillCurrent(captured,currentContext());}
 await guard();
 const result=await client.rpc("jobin_company_quote_available",{p_company:company}).retry(false);
 await guard();
 if(result.error||result.data!==true)return null;
 return {context:captured,async call(operation:CompanyQuoteEditorOperation,args:Record<string,unknown>){
  const command=companyQuoteEditorCommand(company,operation,args);
  // Snapshot JSON command before awaiting session verification.
  const payload=JSON.parse(JSON.stringify(command.args)) as Record<string,unknown>;
  await guard();
  const {data,error}=await client.rpc(command.name,payload).retry(false);
  await guard();
  if(error)throw Error("Operación de presupuesto empresarial no disponible.");
  return data;
 }};
}

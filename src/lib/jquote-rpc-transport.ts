import type {JQuoteTransport} from "./jquote-workspace.ts";
import type {MessageScope} from "./session-continuity.ts";

/** Closed set of candidate RPCs. No table access, owner argument, fallback or
 * direct global Supabase client. The host must supply a session-bound client.
 * New server wrappers remain disabled pending approval; do not mount in routes.
 */
export const JQUOTE_RPC={
 draftRead:"jobin_quote_draft_read",draftSave:"jobin_quote_draft_save",
 libraryRead:"jobin_quote_library_read",libraryList:"jobin_quote_library_list",librarySave:"jobin_quote_library_save",libraryRemove:"jobin_quote_library_remove",
 caseCreate:"jobin_service_case_create",caseRead:"jobin_service_case_read",caseList:"jobin_service_case_list",caseTransition:"jobin_service_case_transition",
 picker:"jobin_quote_draft_list_for_case",bound:"jobin_quote_draft_save_for_case",
 historyList:"jobin_quote_version_list",historyRead:"jobin_quote_version_read",send:"jobin_quote_version_send",decide:"jobin_quote_version_decide"
} as const;
type RpcName=(typeof JQUOTE_RPC)[keyof typeof JQUOTE_RPC];
type RpcResult={data:unknown;error:unknown};
/** Structural supabase-js RPC builder boundary; disable SDK retry on every call.
 * No credentials passed in RPC payloads. The caller supplies a client already
 * bound to the captured access token and must verify continuity on dispatch.
 */
export type JQuoteRpcClient={scope:Readonly<MessageScope>;rpc(name:RpcName,args:Record<string,unknown>):{retry(enabled:false):PromiseLike<RpcResult>}};
const same=(a:Readonly<MessageScope>,b:Readonly<MessageScope>)=>a.owner===b.owner&&a.session===b.session;
export function createJQuoteRpcTransport(scope:Readonly<MessageScope>,verify:(expected:Readonly<MessageScope>)=>Promise<void>,client:JQuoteRpcClient|null):JQuoteTransport|null{
 if(!client)return null;
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 if(!captured.owner||!captured.session||!same(captured,client.scope))throw Error("JQuote session mismatch");
 async function call(name:RpcName,args:Record<string,unknown>):Promise<unknown>{
  if(!same(captured,client!.scope))throw Error("JQuote session mismatch");
  await verify(captured);
  if(!same(captured,client!.scope))throw Error("JQuote session mismatch");
  let result:RpcResult;
  try{result=await client!.rpc(name,args).retry(false);}
  catch{await verify(captured);throw Error("JQuote RPC unavailable");}
  await verify(captured);
  if(!same(captured,client!.scope))throw Error("JQuote session mismatch");
  if(result.error!=null)throw Error("JQuote RPC unavailable");
  return result.data;
 }
 return {
  scope:captured,
  drafts:{
   read:target=>call(JQUOTE_RPC.draftRead,{target}),
   save:c=>call(JQUOTE_RPC.draftSave,{op:c.operationId,target:c.kind==="create"?null:c.id,expected:c.kind==="create"?null:c.expectedRevision,payload:c.draft})
  },
  library:{
   read:(k,item)=>call(JQUOTE_RPC.libraryRead,{k,item}),
   list:(k,after_key,page_size)=>call(JQUOTE_RPC.libraryList,{k,after_key,page_size}),
   save:c=>call(JQUOTE_RPC.librarySave,{k:c.kind,item:c.item,expected:c.expectedRevision,op:c.operationId,payload:c.value}),
   remove:c=>call(JQUOTE_RPC.libraryRemove,{k:c.kind,item:c.item,expected:c.expectedRevision,op:c.operationId})
  },
  cases:{
   create:c=>call(JQUOTE_RPC.caseCreate,{op:c.operationId,payload:c.request}),
   read:target=>call(JQUOTE_RPC.caseRead,{target}),
   list:(filter_name,after_id,page_size,role)=>call(JQUOTE_RPC.caseList,{filter_name:role?role+":"+filter_name:filter_name,after_id,page_size}),
   transition:c=>call(JQUOTE_RPC.caseTransition,{target:c.caseId,expected:c.expectedRevision,op:c.operationId,action_name:c.action})
  },
  picker:{list:(target,after_id,page_size)=>call(JQUOTE_RPC.picker,{target,after_id,page_size})},
  bound:{save:c=>call(JQUOTE_RPC.bound,{op:c.operationId,target:c.draftId,expected:c.expectedDraftRevision,target_case:c.caseId,expected_case:c.expectedCaseRevision,payload:c.draft})},
  history:{
   list:(target,before_version,page_size)=>call(JQUOTE_RPC.historyList,{target,before_version,page_size}),
   read:(target,version_id)=>call(JQUOTE_RPC.historyRead,{target,version_id})
  },
  versions:{
   send:c=>call(JQUOTE_RPC.send,{target:c.caseId,expected_case:c.expectedCaseRevision,target_draft:c.draftId,expected_draft:c.expectedDraftRevision,expected_latest:c.expectedLatestVersion,expiry:c.expiresAt,op:c.operationId}),
   decide:c=>call(JQUOTE_RPC.decide,{target:c.caseId,version_id:c.versionId,expected_case:c.expectedCaseRevision,expected_version:c.expectedVersion,decision:c.decision,op:c.operationId})
  }
 };
}

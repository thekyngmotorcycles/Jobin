import {parseStoredQuoteDraft} from "./quote-draft-repository.ts";
import {parseQuoteDraft,type QuoteDraft,type StoredQuoteDraft,type QuoteDraftRepository} from "./quote-draft.ts";
import {parseServiceCase,type ServiceCase,type ServiceCaseRepository} from "./service-case.ts";
import {bindQuoteDraftToCase} from "./quote-case-binding.ts";
import {prepareBoundDraftSave,type BoundQuoteDraftRepository} from "./quote-bound-draft-repository.ts";
import {parseSendQuoteVersion,prepareQuoteVersion,type SendQuoteVersion,type QuoteVersionHistoryRepository,type CustomerQuoteSnapshot} from "./quote-version.ts";
import type {QuoteVersionWriteRepository} from "./quote-version-write-repository.ts";
import type {MessageScope} from "./session-continuity.ts";
export type CaseEditorContext={caseRecord:ServiceCase;stored:StoredQuoteDraft;draft:QuoteDraft};
export type CaseQuoteReview={command:SendQuoteVersion;customer:CustomerQuoteSnapshot;caseRecord:ServiceCase;storedDraft:StoredQuoteDraft;latestVersion:number;observedAt:string};
type Dependencies={cases:Pick<ServiceCaseRepository,"read">;drafts:Pick<QuoteDraftRepository,"read">;boundDrafts:BoundQuoteDraftRepository;history:Pick<QuoteVersionHistoryRepository,"list">;versions:Pick<QuoteVersionWriteRepository,"send">};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
/** Shared application flow for editor entry from Panel or Messages. No state,
 * subscriptions, automatic writes, or new draft creation; all actions explicit.
 * Dependencies must use the same authenticated session and server authorization. */
export function createCaseQuoteEditorFlow(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,deps:Dependencies){
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid editor scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function checked<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);let result:T;
  try{result=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);return result;
 }
 return {
  async open(caseId:string,draftId:string):Promise<CaseEditorContext>{
   if(!uuid(caseId)||!uuid(draftId))throw Error("Case editor unavailable");
   return checked(async()=>{
    const c=parseServiceCase(await deps.cases.read(caseId.toLowerCase()));
    if(!c||c.id!==caseId.toLowerCase()||c.request.recipientId!==captured.owner.toLowerCase())throw Error("Case editor unavailable");
    await verify(captured);
    const stored=parseStoredQuoteDraft(await deps.drafts.read(draftId.toLowerCase()));
    if(!stored||stored.id!==draftId.toLowerCase())throw Error("Case editor unavailable");
    const draft=bindQuoteDraftToCase(stored.draft,c,captured.owner);
    if(!draft)throw Error("Case editor unavailable");
    return {caseRecord:c,stored,draft};
   });
  },
  async save(context:CaseEditorContext,edited:QuoteDraft,operationId:string):Promise<CaseEditorContext>{
   const c=parseServiceCase(context.caseRecord),stored=parseStoredQuoteDraft(context.stored);
   if(!c||!stored)throw Error("Case editor unavailable");
   const command=prepareBoundDraftSave(operationId,stored,edited,c,captured.owner);
   if(!command)throw Error("Case editor unavailable");
   const result=await checked(()=>deps.boundDrafts.save(command,c));
   const verified=parseStoredQuoteDraft(result);
   if(!verified||verified.id!==command.draftId||verified.revision!==command.expectedDraftRevision+1||JSON.stringify(verified.draft)!==JSON.stringify(command.draft))throw Error("Invalid editor save");
   return {caseRecord:c,stored:verified,draft:parseQuoteDraft(verified.draft)!};
  },
  async review(context:CaseEditorContext,operationId:string,expiresAt:string,observedAt:string):Promise<CaseQuoteReview>{
   const c=parseServiceCase(context.caseRecord),stored=parseStoredQuoteDraft(context.stored),draft=parseQuoteDraft(context.draft);
   if(!c||!stored||!draft||JSON.stringify(draft)!==JSON.stringify(stored.draft)||!bindQuoteDraftToCase(draft,c,captured.owner)||draft.caseId!==c.id||draft.recipientId!==c.requesterId)
    throw Error("Save current draft before review");
   return checked(async()=>{
    // Read only the latest metadata, not all prior budgets or every line.
    const page=await deps.history.list(c.id,null,1);
    const latestVersion=page.items[0]?.version??0;
    if(page.items.length>1||page.items.some(row=>row.caseId!==c.id))throw Error("Invalid case history");
    const command=parseSendQuoteVersion({operationId,caseId:c.id,expectedCaseRevision:c.revision,draftId:stored.id,expectedDraftRevision:stored.revision,expectedLatestVersion:latestVersion,expiresAt});
    const prepared=command&&prepareQuoteVersion({command,storedDraft:stored,caseRecord:c,actorId:captured.owner,latestVersion,serverNow:observedAt});
    if(!command||!prepared)throw Error("Quote review unavailable");
    return {command,customer:prepared.customer,caseRecord:c,storedDraft:stored,latestVersion,observedAt};
   });
  },
  async send(review:CaseQuoteReview){
   const command=parseSendQuoteVersion(review.command),c=parseServiceCase(review.caseRecord),storedDraft=parseStoredQuoteDraft(review.storedDraft);
   const prepared=command&&c&&storedDraft&&prepareQuoteVersion({command,caseRecord:c,storedDraft,actorId:captured.owner,latestVersion:review.latestVersion,serverNow:review.observedAt});
   if(!command||!c||!storedDraft||!prepared||JSON.stringify(prepared.customer)!==JSON.stringify(review.customer))throw Error("Review changed");
   return checked(()=>deps.versions.send(command,{caseRecord:c,storedDraft,latestVersion:review.latestVersion,observedAt:review.observedAt}));
  }
 };
}
export type CaseQuoteEditorFlow=ReturnType<typeof createCaseQuoteEditorFlow>;

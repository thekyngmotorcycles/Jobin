import {parseQuoteDraft,type QuoteDraft,type StoredQuoteDraft,type QuoteDraftRepository} from "./quote-draft.ts";
import {parseStoredQuoteDraft} from "./quote-draft-repository.ts";
import {bindQuoteDraftToCase} from "./quote-case-binding.ts";
import {parseServiceCase,type ServiceCase} from "./service-case.ts";
import type {MessageScope} from "./session-continuity.ts";

export type SaveBoundQuoteDraft={operationId:string;draftId:string;expectedDraftRevision:number;caseId:string;expectedCaseRevision:number;draft:QuoteDraft};
export interface BoundQuoteDraftRepository{
 save(command:SaveBoundQuoteDraft,caseRecord:ServiceCase):Promise<StoredQuoteDraft>;
}
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const revision=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=1&&v<Number.MAX_SAFE_INTEGER;
/** Use the candidate save_for_case operation only, never ordinary F01 save.
 * The case snapshot is a consistency check, not server authorization. */
export function createBoundQuoteDraftRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,transport:{save(command:SaveBoundQuoteDraft):Promise<unknown>}):BoundQuoteDraftRepository{
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid bound draft scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 return {async save(input,caseRecord){
  const c=parseServiceCase(caseRecord),d=parseQuoteDraft(input.draft);
  if(!c||!d||!uuid(input.operationId)||!uuid(input.draftId)||!uuid(input.caseId)||!revision(input.expectedDraftRevision)||!revision(input.expectedCaseRevision)
  ||c.id!==input.caseId.toLowerCase()||c.revision!==input.expectedCaseRevision||d.caseId!==c.id||d.recipientId!==c.requesterId
  ||!bindQuoteDraftToCase(d,c,captured.owner))throw Error("Bound draft unavailable");
  const command:SaveBoundQuoteDraft={operationId:input.operationId.toLowerCase(),draftId:input.draftId.toLowerCase(),expectedDraftRevision:input.expectedDraftRevision,caseId:c.id,expectedCaseRevision:c.revision,draft:d};
  const expected=JSON.stringify(d),id=command.draftId,nextRevision=command.expectedDraftRevision+1;
  await verify(captured);let raw:unknown;
  try{raw=await transport.save(command);}catch(error){await verify(captured);throw error;}
  await verify(captured);
  const result=parseStoredQuoteDraft(raw);
  if(!result||result.id!==id||result.revision!==nextRevision||JSON.stringify(result.draft)!==expected)throw Error("Invalid bound draft acknowledgement");
  return result;
 }};
}
/** Existing persisted draft is required. Never create a second draft silently. */
export function prepareBoundDraftSave(operationId:string,stored:StoredQuoteDraft,edited:unknown,c:ServiceCase,actorId:string):SaveBoundQuoteDraft|null{
 const source=parseStoredQuoteDraft(stored),caseRecord=parseServiceCase(c),draft=parseQuoteDraft(edited);
 if(!source||!caseRecord||!draft||!uuid(operationId)||!revision(source.revision)||!revision(caseRecord.revision))return null;
 const prior=bindQuoteDraftToCase(source.draft,caseRecord,actorId),next=bindQuoteDraftToCase(draft,caseRecord,actorId);
 if(!prior||!next)return null;
 return {operationId:operationId.toLowerCase(),draftId:source.id,expectedDraftRevision:source.revision,caseId:caseRecord.id,expectedCaseRevision:caseRecord.revision,draft:next};
}

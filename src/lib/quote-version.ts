import {parseQuoteDraft,reviewQuoteDraft,type QuoteDraft,type StoredQuoteDraft} from "./quote-draft.ts";
import {parseServiceCase,caseRole,type ServiceCase} from "./service-case.ts";

export type CustomerQuoteSnapshot=NonNullable<ReturnType<typeof reviewQuoteDraft>>["customer"];
export type QuoteVersionStatus="sent"|"accepted"|"rejected"|"expired"|"superseded";
export type QuoteVersion={id:string;caseId:string;version:number;status:QuoteVersionStatus;sentAt:string;expiresAt:string;decidedAt:string|null;customer:CustomerQuoteSnapshot};
/** Server reads the exact saved draft and verifies both revisions in one transaction.
 * Neither a total nor a customer-selected sender can authorize a send.
 */
export type SendQuoteVersion={operationId:string;caseId:string;expectedCaseRevision:number;draftId:string;expectedDraftRevision:number;expectedLatestVersion:number;expiresAt:string};
export type DecideQuoteVersion={operationId:string;caseId:string;versionId:string;expectedCaseRevision:number;expectedVersion:number;decision:"accept"|"reject"};
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const count=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=0&&v<Number.MAX_SAFE_INTEGER;
const positive=(v:unknown):v is number=>count(v)&&v>0;
const instant=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,3})?Z$/.test(v)&&Number.isFinite(Date.parse(v));
export function parseSendQuoteVersion(v:unknown):SendQuoteVersion|null{
 if(!record(v)||!uuid(v.operationId)||!uuid(v.caseId)||!uuid(v.draftId)||!positive(v.expectedCaseRevision)||!positive(v.expectedDraftRevision)||!count(v.expectedLatestVersion)||!instant(v.expiresAt))return null;
 return {operationId:v.operationId.toLowerCase(),caseId:v.caseId.toLowerCase(),draftId:v.draftId.toLowerCase(),expectedCaseRevision:v.expectedCaseRevision,expectedDraftRevision:v.expectedDraftRevision,expectedLatestVersion:v.expectedLatestVersion,expiresAt:v.expiresAt};
}
export function parseDecideQuoteVersion(v:unknown):DecideQuoteVersion|null{
 if(!record(v)||!uuid(v.operationId)||!uuid(v.caseId)||!uuid(v.versionId)||!positive(v.expectedCaseRevision)||!positive(v.expectedVersion)||(v.decision!=="accept"&&v.decision!=="reject"))return null;
 return {operationId:v.operationId.toLowerCase(),caseId:v.caseId.toLowerCase(),versionId:v.versionId.toLowerCase(),expectedCaseRevision:v.expectedCaseRevision,expectedVersion:v.expectedVersion,decision:v.decision};
}
/** Pure candidate validation. A trusted server must re-read its own rows, verify
 * session, membership, blocks, draft ownership and expiry and lock the case.
 * No transport, notification, contract or payment is created here.
 */
export function prepareQuoteVersion(input:{command:unknown;storedDraft:StoredQuoteDraft;caseRecord:ServiceCase;actorId:string;latestVersion:number;serverNow:string}):{version:number;caseId:string;expiresAt:string;customer:CustomerQuoteSnapshot}|null{
 const command=parseSendQuoteVersion(input.command),c=parseServiceCase(input.caseRecord),draft=parseQuoteDraft(input.storedDraft.draft);
 if(!command||!c||!draft||!instant(input.serverNow)||!count(input.latestVersion)||caseRole(c,input.actorId)!=="recipient"
 ||c.id!==command.caseId||c.revision!==command.expectedCaseRevision||input.storedDraft.id!==command.draftId||input.storedDraft.revision!==command.expectedDraftRevision
 ||draft.caseId!==c.id||draft.recipientId!==c.requesterId||command.expectedLatestVersion!==input.latestVersion
 ||Date.parse(command.expiresAt)<=Date.parse(input.serverNow))return null;
 // First issue requires human review. A revision is a new offer, never an edit
 // to an accepted snapshot. The eventual server controls case transitions.
 if(input.latestVersion===0?c.status!=="review":!["review","sent","accepted","rejected","expired"].includes(c.status))return null;
 const review=reviewQuoteDraft(draft);
 if(!review)return null;
 return {version:input.latestVersion+1,caseId:c.id,expiresAt:command.expiresAt,customer:review.customer};
}
/** Customer decision only for the current, unexpired, exact delivered version.
 * This returns a proposed status, not evidence of an accepted agreement.
 */
export function decideQuoteVersion(input:{command:unknown;caseRecord:ServiceCase;current:QuoteVersion;actorId:string;serverNow:string}):"accepted"|"rejected"|null{
 const command=parseDecideQuoteVersion(input.command),c=parseServiceCase(input.caseRecord),v=input.current;
 if(!command||!c||!instant(input.serverNow)||!instant(v.expiresAt)||!instant(v.sentAt)||caseRole(c,input.actorId)!=="requester"
 ||c.status!=="sent"||c.id!==command.caseId||c.revision!==command.expectedCaseRevision
 ||v.caseId!==c.id||v.id!==command.versionId||v.version!==command.expectedVersion||v.status!=="sent"||v.decidedAt!==null
 ||Date.parse(input.serverNow)<Date.parse(v.sentAt)||Date.parse(input.serverNow)>=Date.parse(v.expiresAt))return null;
 return command.decision==="accept"?"accepted":"rejected";
}
/** Supersession affects only a pending offer. Preserve historical decisions forever
 * within the approved retention policy; never rewrite their terms or accepted time.
 */
export function previousVersionStatus(status:QuoteVersionStatus):QuoteVersionStatus{
 return status==="sent"?"superseded":status;
}
/** Distinct projections. Do not pass a draft or its private arithmetic to a customer. */
export function customerQuoteSnapshot(draft:QuoteDraft):CustomerQuoteSnapshot|null{
 return reviewQuoteDraft(draft)?.customer??null;
}

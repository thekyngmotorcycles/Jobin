import {parseSendQuoteVersion,parseDecideQuoteVersion,prepareQuoteVersion,decideQuoteVersion,parseQuoteVersion,type SendQuoteVersion,type DecideQuoteVersion,type QuoteVersion} from "./quote-version.ts";
import {parseServiceCase,type ServiceCase} from "./service-case.ts";
import {parseStoredQuoteDraft} from "./quote-draft-repository.ts";
import type {StoredQuoteDraft} from "./quote-draft.ts";
import type {MessageScope} from "./session-continuity.ts";

type SendReview={caseRecord:ServiceCase;storedDraft:StoredQuoteDraft;latestVersion:number;observedAt:string};
type DecisionReview={caseRecord:ServiceCase;current:QuoteVersion;observedAt:string};
type Transport={send(command:SendQuoteVersion):Promise<unknown>;decide(command:DecideQuoteVersion):Promise<unknown>};
export interface QuoteVersionWriteRepository{
 send(command:SendQuoteVersion,review:SendReview):Promise<QuoteVersion>;
 decide(command:DecideQuoteVersion,review:DecisionReview):Promise<QuoteVersion>;
}
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const invalid=()=>Error("Invalid quote operation acknowledgement");
/** The review is a client-side consistency check, not authorization. The server
 * owns identity, latest revisions, time, expiry, immutable terms and idempotency.
 * Only explicit commands reach the injected transport. No automatic retries,
 * subscriptions, live RPC, local optimistic decisions, or background writes.
 */
export function createQuoteVersionWriteRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,transport:Transport):QuoteVersionWriteRepository{
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid quote write scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function run(action:()=>Promise<unknown>):Promise<unknown>{
  await verify(captured);let result:unknown;
  try{result=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);return result;
 }
 return {
  async send(input,review){
   const command=parseSendQuoteVersion(input),c=parseServiceCase(review.caseRecord),storedDraft=parseStoredQuoteDraft(review.storedDraft);
   if(!command||!c||!storedDraft)throw Error("Quote review unavailable");
   const prepared=prepareQuoteVersion({command,caseRecord:c,storedDraft,actorId:captured.owner,latestVersion:review.latestVersion,serverNow:review.observedAt});
   if(!prepared)throw Error("Quote review unavailable");
   const expected=parseQuoteVersion({id:command.operationId,caseId:prepared.caseId,version:prepared.version,status:"sent",sentAt:review.observedAt,expiresAt:prepared.expiresAt,decidedAt:null,customer:prepared.customer});
   if(!expected)throw Error("Quote review unavailable");
   const snapshot=JSON.stringify(expected.customer),target=expected.caseId,version=expected.version,expiry=Date.parse(expected.expiresAt);
   const result=parseQuoteVersion(await run(()=>transport.send(command)));
   if(!result||result.caseId!==target||result.version!==version||result.status!=="sent"||Date.parse(result.expiresAt)!==expiry||JSON.stringify(result.customer)!==snapshot)throw invalid();
   return result;
  },
  async decide(input,review){
   const command=parseDecideQuoteVersion(input),c=parseServiceCase(review.caseRecord),current=parseQuoteVersion(review.current);
   if(!command||!c||!current)throw Error("Quote decision unavailable");
   const status=decideQuoteVersion({command,caseRecord:c,current,actorId:captured.owner,serverNow:review.observedAt});
   if(!status)throw Error("Quote decision unavailable");
   const expectedSnapshot=JSON.stringify(current.customer),id=current.id,target=current.caseId,version=current.version,sent=Date.parse(current.sentAt),expiry=Date.parse(current.expiresAt);
   const result=parseQuoteVersion(await run(()=>transport.decide(command)));
   if(!result||result.id!==id||result.caseId!==target||result.version!==version||result.status!==status||result.decidedAt===null
   ||Date.parse(result.sentAt)!==sent||Date.parse(result.expiresAt)!==expiry||JSON.stringify(result.customer)!==expectedSnapshot)throw invalid();
   return result;
  }
 };
}

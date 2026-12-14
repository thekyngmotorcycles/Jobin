import {decideQuoteVersion,parseDecideQuoteVersion,parseQuoteVersion,parseQuoteVersionSummary,type QuoteVersion,type QuoteVersionHistoryRepository} from "./quote-version.ts";
import {caseRole,parseServiceCase,type ServiceCaseRepository} from "./service-case.ts";
import type {QuoteVersionWriteRepository} from "./quote-version-write-repository.ts";
import type {MessageScope} from "./session-continuity.ts";
type Dependencies={cases:Pick<ServiceCaseRepository,"read">;history:QuoteVersionHistoryRepository;versions:Pick<QuoteVersionWriteRepository,"decide">};
type Decision="accept"|"reject";
const unavailable=()=>Error("Quote decision unavailable");
const uuid=(v:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
export function isPendingQuoteDecision(version:QuoteVersion,now:string):boolean{
 const v=parseQuoteVersion(version),time=Date.parse(now);
 return !!v&&v.status==="sent"&&v.decidedAt===null&&Number.isFinite(time)&&time>=Date.parse(v.sentAt)&&time<Date.parse(v.expiresAt);
}
/** Session-bound decision, using only the explicitly displayed customer version.
 * Re-read the case and latest metadata, then compare the authoritative snapshot.
 * Server must independently enforce role, latest version, revision, time and idempotency.
 */
export function createQuoteDecisionFlow(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,deps:Dependencies){
 if(!uuid(scope.owner)||!scope.session)throw unavailable();
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function checked<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);let value:T;
  try{value=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);return value;
 }
 return {
  async decide(displayed:QuoteVersion,decision:Decision,operationId:string,observedAt:string):Promise<QuoteVersion>{
   const shown=parseQuoteVersion(displayed);
   if(!shown||!uuid(operationId)||!isPendingQuoteDecision(shown,observedAt)||(decision!=="accept"&&decision!=="reject"))throw unavailable();
   const c=parseServiceCase(await checked(()=>deps.cases.read(shown.caseId)));
   if(!c||c.id!==shown.caseId||caseRole(c,captured.owner)!=="requester"||c.status!=="sent")throw unavailable();
   const latest=await checked(()=>deps.history.list(c.id,null,1));
   const top=latest.items.length===1?parseQuoteVersionSummary(latest.items[0]):null;
   if(!top||top.id!==shown.id||top.caseId!==c.id||top.version!==shown.version||top.status!=="sent")throw unavailable();
   const current=parseQuoteVersion(await checked(()=>deps.history.read(c.id,shown.id)));
   if(!current||JSON.stringify(current)!==JSON.stringify(shown))throw unavailable();
   const command=parseDecideQuoteVersion({operationId,caseId:c.id,versionId:shown.id,expectedCaseRevision:c.revision,expectedVersion:shown.version,decision});
   const expected=command&&decideQuoteVersion({command,caseRecord:c,current,actorId:captured.owner,serverNow:observedAt});
   if(!command||!expected)throw unavailable();
   const confirmed=parseQuoteVersion(await checked(()=>deps.versions.decide(command,{caseRecord:c,current,observedAt})));
   if(!confirmed||confirmed.id!==shown.id||confirmed.caseId!==shown.caseId||confirmed.version!==shown.version||confirmed.status!==expected||confirmed.decidedAt===null||Date.parse(confirmed.sentAt)!==Date.parse(shown.sentAt)||Date.parse(confirmed.expiresAt)!==Date.parse(shown.expiresAt)||JSON.stringify(confirmed.customer)!==JSON.stringify(shown.customer))throw unavailable();
   return confirmed;
  }
 };
}
export type QuoteDecisionFlow=ReturnType<typeof createQuoteDecisionFlow>;
export type QuoteDecisionAccess={flow:QuoteDecisionFlow;operationId:()=>string};

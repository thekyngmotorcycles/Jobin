import {parseQuoteDraft,reviewQuoteDraft,type QuoteDraft,type StoredQuoteDraft} from "./quote-draft.ts";
import {parseServiceCase,caseRole,type ServiceCase} from "./service-case.ts";
import {QUOTE_CURRENCIES,QUOTE_UNITS,QUOTE_MAX_LINES,quoteQuantity,quotePrice,quoteLineAmount,type QuoteCurrency,type QuoteUnit} from "./manual-quote.ts";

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

export type QuoteVersionSummary=Omit<QuoteVersion,"customer">;
export type QuoteVersionPage={items:QuoteVersionSummary[];nextCursor:number|null};
export interface QuoteVersionHistoryRepository{
 list(caseId:string,beforeVersion:number|null,limit:number):Promise<QuoteVersionPage>;
 read(caseId:string,versionId:string):Promise<QuoteVersion|null>;
}
const statuses:readonly QuoteVersionStatus[]=["sent","accepted","rejected","expired","superseded"];
export function parseQuoteVersionSummary(v:unknown):QuoteVersionSummary|null{
 if(!record(v)||!uuid(v.id)||!uuid(v.caseId)||!positive(v.version)
 ||typeof v.status!=="string"||!statuses.includes(v.status as QuoteVersionStatus)||!instant(v.sentAt)||!instant(v.expiresAt)
 ||Date.parse(v.expiresAt)<=Date.parse(v.sentAt)||(v.decidedAt!==null&&!instant(v.decidedAt)))return null;
 if((v.status==="accepted"||v.status==="rejected")&&(v.decidedAt===null||Date.parse(v.decidedAt)>=Date.parse(v.expiresAt)))return null;
 if((v.status==="sent"||v.status==="superseded")&&v.decidedAt!==null)return null;
 if(v.decidedAt!==null&&(Date.parse(v.decidedAt)<Date.parse(v.sentAt)||(v.status==="expired"&&Date.parse(v.decidedAt)<Date.parse(v.expiresAt))))return null;
 return {id:v.id.toLowerCase(),caseId:v.caseId.toLowerCase(),version:v.version,status:v.status as QuoteVersionStatus,sentAt:v.sentAt,expiresAt:v.expiresAt,decidedAt:v.decidedAt};
}
const bounded=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
function cents(v:unknown,currency:QuoteCurrency):number|null{
 if(typeof v!=="string"||!v.startsWith(currency+" "))return null;
 const n=v.slice(currency.length+1);
 if(!/^(0|[1-9][0-9]{0,10})\.[0-9]{2}$/.test(n))return null;
 const result=Number(n.replace(".",""));
 return Number.isSafeInteger(result)&&result<=1000000000000?result:null;
}
/** Allowlisted customer projection, never the private source draft. */
export function parseCustomerQuoteSnapshot(v:unknown):CustomerQuoteSnapshot|null{
 if(!record(v)||typeof v.currency!=="string"||!QUOTE_CURRENCIES.includes(v.currency as QuoteCurrency)
 ||!Array.isArray(v.lines)||v.lines.length<1||v.lines.length>QUOTE_MAX_LINES
 ||!bounded(v.warranty,500)||!bounded(v.conditions,1000)||!bounded(v.validity,160))return null;
 const currency=v.currency as QuoteCurrency,total=cents(v.total,currency);
 if(total===null||typeof v.total!=="string")return null;
 const lines:CustomerQuoteSnapshot["lines"]=[],ids=new Set<number>();let subtotal=0,allVisible=true;
 for(const raw of v.lines){
  if(!record(raw)||!positive(raw.id)||ids.has(raw.id)||!bounded(raw.description,160)||!raw.description.trim()
  ||!bounded(raw.quantity,10)||quoteQuantity(raw.quantity)===null||typeof raw.unit!=="string"||!QUOTE_UNITS.includes(raw.unit as QuoteUnit))return null;
  ids.add(raw.id);
  const common={id:raw.id,description:raw.description,quantity:raw.quantity,unit:raw.unit as QuoteUnit};
  if(raw.unitPrice===undefined&&raw.amount===undefined){allVisible=false;lines.push(common);continue;}
  if(typeof raw.unitPrice!=="string"||typeof raw.amount!=="string")return null;
  const unitPrice=cents(raw.unitPrice,currency),amount=cents(raw.amount,currency),price=raw.unitPrice.slice(currency.length+1);
  if(unitPrice===null||amount===null||quotePrice(price)!==unitPrice||quoteLineAmount({...common,price})!==amount)return null;
  subtotal+=amount;lines.push({...common,unitPrice:raw.unitPrice,amount:raw.amount});
 }
 const clean:CustomerQuoteSnapshot={currency,lines,total:v.total,warranty:v.warranty,conditions:v.conditions,validity:v.validity};
 if(!allVisible)return v.breakdown===undefined?clean:null;
 if(!record(v.breakdown))return null;
 const b=v.breakdown,sub=cents(b.subtotal,currency),discount=cents(b.discount,currency),tax=cents(b.tax,currency);
 if(sub!==subtotal||discount===null||tax===null||discount>sub||tax>sub-discount||sub-discount+tax!==total
 ||typeof b.subtotal!=="string"||typeof b.discount!=="string"||typeof b.tax!=="string")return null;
 return {...clean,breakdown:{subtotal:b.subtotal,discount:b.discount,tax:b.tax}};
}
export function parseQuoteVersion(v:unknown):QuoteVersion|null{
 const summary=parseQuoteVersionSummary(v);
 if(!summary||!record(v))return null;
 const customer=parseCustomerQuoteSnapshot(v.customer);
 return customer?{...summary,customer}:null;
}

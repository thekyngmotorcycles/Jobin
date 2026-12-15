import {QUOTE_CURRENCIES,QUOTE_MAX_LINES,QUOTE_UNITS,quoteCustomerPreview,quoteTotals,type QuoteCurrency,type QuoteLine} from "./manual-quote.ts";

/** JQ-F01: a bounded, private draft. This is not a published quote or a server authorization. */
export type QuoteDraft={
 recipientId:string|null;
 caseId:string|null;
 currency:QuoteCurrency;
 lines:QuoteLine[];
 discount:string;
 tax:string;
 warranty:string;
 conditions:string;
 validity:string;
 warrantyPending:boolean;
 conditionsPending:boolean;
};
export type StoredQuoteDraft={id:string;revision:number;draft:QuoteDraft};
export type SaveQuoteDraft=
 |{kind:"create";operationId:string;draft:QuoteDraft}
 |{kind:"update";operationId:string;id:string;expectedRevision:number;draft:QuoteDraft};

/** A future authenticated backend owns identity, timestamps, revision and atomic writes.
 * Never pass a client-selected owner as an authorization credential.
 * List/detail must be scoped server-side. The adapter must reject stale sessions.
 */
export interface QuoteDraftRepository{
 read(id:string):Promise<StoredQuoteDraft|null>;
 save(command:SaveQuoteDraft):Promise<StoredQuoteDraft>;
}
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const bounded=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const nullableId=(v:unknown):v is string|null=>v===null||uuid(v);
const integer=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;

/** Allow unfinished inputs, including empty price/quantity. Never interpret them as zero.
 * Copy only named fields; no supplied totals, costs, roles or visibility beyond the approved eye.
 */
export function parseQuoteDraft(value:unknown):QuoteDraft|null{
 if(!record(value))return null;
 const {recipientId,caseId,currency,lines,discount,tax,warranty,conditions,validity,warrantyPending,conditionsPending}=value;
 if(!nullableId(recipientId)||!nullableId(caseId)||typeof currency!=="string"||!QUOTE_CURRENCIES.includes(currency as QuoteCurrency)
 ||!Array.isArray(lines)||lines.length>QUOTE_MAX_LINES||!bounded(discount,6)||!bounded(tax,6)
 ||!bounded(warranty,500)||!bounded(conditions,1000)||!bounded(validity,160)
 ||typeof warrantyPending!=="boolean"||typeof conditionsPending!=="boolean")return null;
 const clean:QuoteLine[]=[],ids=new Set<number>();
 for(const row of lines){
  if(!record(row)||!integer(row.id)||ids.has(row.id)||!bounded(row.description,160)
   ||!bounded(row.quantity,10)||!bounded(row.price,12)||typeof row.unit!=="string"
   ||!QUOTE_UNITS.includes(row.unit as QuoteLine["unit"])||(row.showPrice!==undefined&&typeof row.showPrice!=="boolean"))return null;
  ids.add(row.id);
  clean.push({id:row.id,description:row.description,quantity:row.quantity,unit:row.unit as QuoteLine["unit"],price:row.price,showPrice:row.showPrice===true});
 }
 return {recipientId:recipientId===null?null:recipientId.toLowerCase(),caseId:caseId===null?null:caseId.toLowerCase(),currency:currency as QuoteCurrency,lines:clean,discount,tax,warranty,conditions,validity,warrantyPending,conditionsPending};
}

/** A review is a derived allowlisted snapshot, not permission to send or a fiscal determination. */
export function reviewQuoteDraft(value:unknown){
 const draft=parseQuoteDraft(value);
 if(!draft||!draft.recipientId||!draft.lines.length
 ||(draft.warrantyPending&&!draft.warranty.trim())||(draft.conditionsPending&&!draft.conditions.trim()))return null;
 const totals=quoteTotals(draft.lines,draft.discount,draft.tax);
 const customer=quoteCustomerPreview(draft.lines,draft.discount,draft.tax,draft.currency);
 if(!totals||!customer)return null;
 return {totals,customer:{...customer,warranty:draft.warranty.trim(),conditions:draft.conditions.trim(),validity:draft.validity.trim()}};
}

/** Accept only a well-formed draft write. Revision equality and idempotency are server responsibilities. */
export function parseSaveQuoteDraft(value:unknown):SaveQuoteDraft|null{
 if(!record(value)||!uuid(value.operationId))return null;
 const draft=parseQuoteDraft(value.draft);
 if(!draft)return null;
 const operationId=value.operationId.toLowerCase();
 if(value.kind==="create")return {kind:"create",operationId,draft};
 if(value.kind==="update"&&uuid(value.id)&&integer(value.expectedRevision)&&value.expectedRevision<Number.MAX_SAFE_INTEGER)
  return {kind:"update",operationId,id:value.id.toLowerCase(),expectedRevision:value.expectedRevision,draft};
 return null;
}

/** The same draft model backs the manual and template-assisted editor.
 * Display-only recipient names are not IDs and never become private references.
 * No persistence or network operation takes place here.
 */
type EditorSeed=Pick<QuoteDraft,"lines"|"warrantyPending"|"conditionsPending">;
export function createQuoteEditorDraft(seed?:EditorSeed):QuoteDraft{
 return {recipientId:null,caseId:null,currency:"USD",lines:seed?.lines.map(line=>({...line}))??[],discount:"0",tax:"0",warranty:"",conditions:"",validity:"",warrantyPending:seed?.warrantyPending??false,conditionsPending:seed?.conditionsPending??false};
}
export function applyQuoteEditorSeed(draft:QuoteDraft,seed:EditorSeed):QuoteDraft{
 if(draft.lines.length>0)return draft;
 return {...draft,lines:seed.lines.map(line=>({...line})),warrantyPending:seed.warrantyPending,conditionsPending:seed.conditionsPending};
}
export function nextQuoteLineId(lines:readonly QuoteLine[]):number{
 return lines.reduce((max,line)=>Math.max(max,line.id),0)+1;
}

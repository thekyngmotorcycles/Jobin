import {createQuoteEditorDraft,type QuoteDraftRepository,type StoredQuoteDraft} from "./quote-draft.ts";
import {parseStoredQuoteDraft} from "./quote-draft-repository.ts";
import {bindQuoteDraftToCase} from "./quote-case-binding.ts";
import {parseServiceCase,type ServiceCaseRepository} from "./service-case.ts";
import type {MessageScope} from "./session-continuity.ts";
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
/** Explicit creation of a private, unbound F01 draft. Binding is a separate
 * F05 save against an authorized case, never an automatic or ordinary update.
 * An uncertain result can be recovered by repeating the SAME operation ID,
 * using the existing server idempotency contract. No automatic retry.
 */
export function createCaseDraftCreationFlow(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,deps:{cases:Pick<ServiceCaseRepository,"read">;drafts:Pick<QuoteDraftRepository,"save">}){
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid draft creation scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function checked<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);let value:T;
  try{value=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);return value;
 }
 return {async create(caseId:string,operationId:string):Promise<StoredQuoteDraft>{
  if(!uuid(caseId)||!uuid(operationId))throw Error("Draft creation unavailable");
  const c=parseServiceCase(await checked(()=>deps.cases.read(caseId.toLowerCase())));
  const draft=createQuoteEditorDraft();
  if(!c||c.id!==caseId.toLowerCase()||!bindQuoteDraftToCase(draft,c,captured.owner))throw Error("Draft creation unavailable");
  const stored=parseStoredQuoteDraft(await checked(()=>deps.drafts.save({kind:"create",operationId:operationId.toLowerCase(),draft})));
  if(!stored||stored.revision!==1||JSON.stringify(stored.draft)!==JSON.stringify(draft))throw Error("Invalid draft creation acknowledgement");
  return stored;
 }};
}
export type CaseDraftCreationFlow=ReturnType<typeof createCaseDraftCreationFlow>;

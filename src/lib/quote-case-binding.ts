import {parseQuoteDraft,type QuoteDraft} from "./quote-draft.ts";
import {parseServiceCase,caseRole} from "./service-case.ts";

/** Prepare an explicitly selected case binding. This is a local candidate only.
 * Never derive recipient UUIDs from names, routes, or an arbitrary account ID.
 * Never reassign a previously bound draft to another case or customer.
 * The server must independently verify session, ownership and participants.
 */
export function bindQuoteDraftToCase(input:unknown,caseInput:unknown,actorId:string):QuoteDraft|null{
 const draft=parseQuoteDraft(input),c=parseServiceCase(caseInput);
 if(!draft||!c||caseRole(c,actorId)!=="recipient"||!["review","sent","accepted","rejected","expired"].includes(c.status))return null;
 if(draft.caseId!==null||draft.recipientId!==null){
  return draft.caseId===c.id&&draft.recipientId===c.requesterId?draft:null;
 }
 return {...draft,caseId:c.id,recipientId:c.requesterId};
}

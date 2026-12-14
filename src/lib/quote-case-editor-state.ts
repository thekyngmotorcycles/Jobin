import {parseQuoteDraft,reviewQuoteDraft,type QuoteDraft} from "./quote-draft.ts";
import type {CaseEditorContext,CaseQuoteReview} from "./quote-case-editor-flow.ts";
/** Both binding and editable content must match the acknowledged stored draft. */
export function isCaseDraftDirty(context:CaseEditorContext,edited:unknown):boolean{
 const current=parseQuoteDraft(edited),stored=parseQuoteDraft(context.stored.draft);
 return !current||!stored||current.caseId!==context.caseRecord.id||current.recipientId!==context.caseRecord.requesterId||JSON.stringify(current)!==JSON.stringify(stored);
}
/** A save acknowledgement must not overwrite edits made while awaiting it. */
export function preserveCaseDraftEdits(edited:QuoteDraft,submitted:QuoteDraft,confirmed:CaseEditorContext):QuoteDraft{
 return JSON.stringify(parseQuoteDraft(edited))===JSON.stringify(parseQuoteDraft(submitted))?confirmed.draft:edited;
}

/** Explicit UTC date and minute; reject rollover dates and never invent a deadline. */
export function parseQuoteExpiryInput(value:string,now:string):string|null{
 if(!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/.test(value))return null;
 const iso=value.replace(" ","T")+":00.000Z",date=new Date(iso),observed=Date.parse(now);
 if(!Number.isFinite(date.getTime())||!Number.isFinite(observed)||date.toISOString()!==iso||date.getTime()<=observed)return null;
 return iso;
}
/** Only the exact saved revision and client projection shown in the confirmation
 * can be sent. The server still validates identity, versions and expiry. */
export function canConfirmCaseQuoteReview(context:CaseEditorContext,edited:QuoteDraft,review:CaseQuoteReview,now:string):boolean{
 const current=reviewQuoteDraft(edited),expiry=Date.parse(review.command.expiresAt),observed=Date.parse(now);
 return !isCaseDraftDirty(context,edited)&&!!current&&Number.isFinite(expiry)&&Number.isFinite(observed)&&expiry>observed
 &&review.command.caseId===context.caseRecord.id&&review.command.expectedCaseRevision===context.caseRecord.revision
 &&review.command.draftId===context.stored.id&&review.command.expectedDraftRevision===context.stored.revision
 &&JSON.stringify(current.customer)===JSON.stringify(review.customer);
}

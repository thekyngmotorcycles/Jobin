import {parseQuoteDraft,type QuoteDraft} from "./quote-draft.ts";
import type {CaseEditorContext} from "./quote-case-editor-flow.ts";
/** Both binding and editable content must match the acknowledged stored draft. */
export function isCaseDraftDirty(context:CaseEditorContext,edited:unknown):boolean{
 const current=parseQuoteDraft(edited),stored=parseQuoteDraft(context.stored.draft);
 return !current||!stored||current.caseId!==context.caseRecord.id||current.recipientId!==context.caseRecord.requesterId||JSON.stringify(current)!==JSON.stringify(stored);
}
/** A save acknowledgement must not overwrite edits made while awaiting it. */
export function preserveCaseDraftEdits(edited:QuoteDraft,submitted:QuoteDraft,confirmed:CaseEditorContext):QuoteDraft{
 return JSON.stringify(parseQuoteDraft(edited))===JSON.stringify(parseQuoteDraft(submitted))?confirmed.draft:edited;
}

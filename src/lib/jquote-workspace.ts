import {createServiceCaseRepository} from "./service-case-repository.ts";
import {createQuoteDraftRepository} from "./quote-draft-repository.ts";
import {createPrivateQuoteLibraryRepository} from "./quote-library-repository.ts";
import {createCaseDraftPickerRepository} from "./quote-case-draft-picker.ts";
import {createBoundQuoteDraftRepository} from "./quote-bound-draft-repository.ts";
import {createQuoteVersionHistoryRepository} from "./quote-version-repository.ts";
import {createQuoteVersionWriteRepository} from "./quote-version-write-repository.ts";
import {createCaseQuoteEditorFlow} from "./quote-case-editor-flow.ts";
import {createCaseDraftCreationFlow} from "./quote-case-draft-creation.ts";
import {createQuoteDecisionFlow} from "./quote-decision-flow.ts";
import type {MessageScope} from "./session-continuity.ts";

/** All transports must be constructed with the same verified credential.
 * This composition does not establish server permissions or enable an RPC.
 * Scope metadata is a continuity check, not an authentication credential.
 */
export type JQuoteTransport={
 readonly scope:Readonly<MessageScope>;
 cases:Parameters<typeof createServiceCaseRepository>[2];
 drafts:Parameters<typeof createQuoteDraftRepository>[2];
 library:Parameters<typeof createPrivateQuoteLibraryRepository>[2];
 picker:Parameters<typeof createCaseDraftPickerRepository>[2];
 bound:Parameters<typeof createBoundQuoteDraftRepository>[2];
 history:Parameters<typeof createQuoteVersionHistoryRepository>[2];
 versions:Parameters<typeof createQuoteVersionWriteRepository>[2];
};
const same=(a:Readonly<MessageScope>,b:Readonly<MessageScope>)=>a.owner===b.owner&&a.session===b.session;
/** A single composition per verified account/session, shared by the two entry
 * points. Creating it performs no reads, writes or subscriptions. The caller
 * must discard it on session changes and mount only after authorization.
 * Until a real server transport is approved, null retains the preview mode.
 */
export function createJQuoteWorkspace(scope:Readonly<MessageScope>,verify:(expected:Readonly<MessageScope>)=>Promise<void>,transport:JQuoteTransport|null,operationId:()=>string){
 if(!transport)return null;
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 if(!same(captured,transport.scope))throw Error("JQuote session mismatch");
 async function guard(expected:Readonly<MessageScope>){
  if(!same(captured,expected)||!same(captured,transport!.scope))throw Error("JQuote session mismatch");
  await verify(captured);
  if(!same(captured,transport!.scope))throw Error("JQuote session mismatch");
 }
 const repository=createServiceCaseRepository(captured,guard,transport.cases);
 const drafts=createQuoteDraftRepository(captured,guard,transport.drafts);
 const library=createPrivateQuoteLibraryRepository(captured,guard,transport.library);
 const quoteHistory=createQuoteVersionHistoryRepository(captured,guard,transport.history);
 const versions=createQuoteVersionWriteRepository(captured,guard,transport.versions);
 const picker=createCaseDraftPickerRepository(captured,guard,transport.picker);
 const boundDrafts=createBoundQuoteDraftRepository(captured,guard,transport.bound);
 const editorAccess=Object.freeze({
  flow:createCaseQuoteEditorFlow(captured,guard,{cases:repository,drafts,boundDrafts,history:quoteHistory,versions}),
  drafts:picker,
  operationId,
  catalogRepository:library,templateRepository:library,
  creation:createCaseDraftCreationFlow(captured,guard,{cases:repository,drafts})
 });
 const decisionAccess=Object.freeze({
  flow:createQuoteDecisionFlow(captured,guard,{cases:repository,history:quoteHistory,versions}),
  operationId
 });
 const requests=Object.freeze({repository,quoteHistory,editorAccess,decisionAccess});
 return Object.freeze({requests,drafts,library});
}
export type JQuoteWorkspace=NonNullable<ReturnType<typeof createJQuoteWorkspace>>;

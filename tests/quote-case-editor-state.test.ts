import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createQuoteEditorDraft} from "../src/lib/quote-draft.ts";
import type {CaseEditorContext} from "../src/lib/quote-case-editor-flow.ts";
import {isCaseDraftDirty,preserveCaseDraftEdits} from "../src/lib/quote-case-editor-state.ts";
const caseId="11111111-1111-4111-8111-111111111111",client="22222222-2222-4222-8222-222222222222",provider="33333333-3333-4333-8333-333333333333",draftId="44444444-4444-4444-8444-444444444444",now="2026-12-13T10:00:00Z";
const raw=createQuoteEditorDraft();
const draft={...raw,caseId,recipientId:client};
const context:CaseEditorContext={caseRecord:{id:caseId,requesterId:client,request:{recipientId:provider,kind:"repair",source:"panel",description:"Motor",area:"",availability:""},status:"review",revision:2,createdAt:now,updatedAt:now},stored:{id:draftId,revision:1,draft:raw},draft};
test("Binding itself counts as an unsaved change; review requires the acknowledged draft",()=>{
 assert.ok(isCaseDraftDirty(context,draft));
 const saved={...context,stored:{id:draftId,revision:2,draft}};
 assert.equal(isCaseDraftDirty(saved,draft),false);
 assert.ok(isCaseDraftDirty(saved,{...draft,warranty:"changed"}));
 assert.ok(isCaseDraftDirty(saved,{...draft,recipientId:provider}));
});
test("A late save acknowledgement does not replace subsequent local changes",()=>{
 const submitted={...draft,warranty:"30 days"},confirmed={...context,stored:{id:draftId,revision:2,draft:submitted},draft:submitted};
 const edited={...submitted,warranty:"60 days"};
 assert.deepEqual(preserveCaseDraftEdits(edited,submitted,confirmed),edited);
 assert.ok(isCaseDraftDirty(confirmed,edited));
 assert.deepEqual(preserveCaseDraftEdits(submitted,submitted,confirmed),submitted);
});
test("Existing editor uses controlled draft and locks recipient only in the case mode",()=>{
 const manual=readFileSync("src/components/ManualQuoteEditor.tsx","utf8"),wrapper=readFileSync("src/components/CaseQuoteEditor.tsx","utf8");
 assert.ok(manual.includes("caseEditor?.draft??localDraft"));
 assert.ok(manual.includes("!caseEditor.dirty&&!caseEditor.saving&&!caseEditor.unconfirmed"));
 assert.ok(manual.includes("!caseEditor&&recipientOpen"));
 assert.ok(manual.includes('title="Enviar presupuesto · En preparación" disabled'));
 assert.ok(wrapper.includes("result?.flow===flow&&result.caseId===caseId&&result.draftId===draftId"));
 assert.ok(wrapper.includes("pending.current||blocked.current||!dirty"));
 assert.ok(wrapper.includes("flow.save(context,submitted,operationId())"));
 assert.ok(wrapper.includes("preserveCaseDraftEdits(edited,submitted,confirmed)"));
 assert.doesNotMatch(wrapper,/\.send\(|AsyncStorage|fetch\(/);
});

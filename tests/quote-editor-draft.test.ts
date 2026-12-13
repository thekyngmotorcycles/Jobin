import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createQuoteEditorDraft,applyQuoteEditorSeed,nextQuoteLineId,parseQuoteDraft,reviewQuoteDraft} from "../src/lib/quote-draft.ts";
import {templateSeed,suggestedQuoteTemplates} from "../src/lib/quote-templates.ts";
import {toggleAllQuotePrices} from "../src/lib/manual-quote.ts";

test("A new editor draft is valid for private storage, but never ready to send",()=>{
 const draft=createQuoteEditorDraft();
 assert.deepEqual(parseQuoteDraft(draft),draft);
 assert.equal(draft.recipientId,null);
 assert.equal(draft.caseId,null);
 assert.equal(reviewQuoteDraft(draft),null);
 assert.equal(nextQuoteLineId(draft.lines),1);
});
test("Manual and assisted editors share the draft model and preserve unconfirmed template fields",()=>{
 const seed=templateSeed(suggestedQuoteTemplates("climate")[0])!;
 const initial=createQuoteEditorDraft(seed);
 assert.equal(initial.warrantyPending,seed.warrantyPending);
 assert.deepEqual(initial.lines,seed.lines);
 assert.ok(initial.lines.every(line=>line.price===""&&line.quantity===""));
 assert.equal(reviewQuoteDraft(initial),null);
 assert.deepEqual(parseQuoteDraft(initial),initial);
 seed.lines[0].description="mutated";
 assert.notEqual(initial.lines[0].description,"mutated");
});
test("Applying a template preserves existing non-line fields and cannot replace a populated draft",()=>{
 const seed=templateSeed(suggestedQuoteTemplates("climate")[0])!;
 const empty={...createQuoteEditorDraft(),discount:"5",conditions:"Test",currency:"EUR" as const};
 const populated=applyQuoteEditorSeed(empty,seed);
 assert.equal(populated.discount,"5");assert.equal(populated.conditions,"Test");assert.equal(populated.currency,"EUR");
 assert.deepEqual(populated.lines,seed.lines);
 assert.equal(applyQuoteEditorSeed(populated,seed),populated);
 assert.equal(nextQuoteLineId([{...populated.lines[0],id:9},{...populated.lines[0],id:3}]),10);
});
test("Price visibility remains shared and resetting never carries private draft values",()=>{
 const seed=templateSeed(suggestedQuoteTemplates("climate")[0])!;
 const initial=createQuoteEditorDraft(seed);
 const changed={...initial,lines:toggleAllQuotePrices(initial.lines),conditions:"private"};
 assert.ok(changed.lines.every(line=>line.showPrice));
 assert.ok(initial.lines.every(line=>!line.showPrice));
 assert.equal(createQuoteEditorDraft().conditions,"");
 assert.deepEqual(createQuoteEditorDraft().lines,[]);
});
test("Both editor surfaces consume the shared draft and still do not enable storage",()=>{
 const manual=readFileSync("src/components/ManualQuoteEditor.tsx","utf8");
 const smart=readFileSync("src/components/SmartQuoteWorkspace.tsx","utf8");
 assert.ok(manual.includes("useState(()=>createQuoteEditorDraft(initialSeed))"));
 assert.ok(manual.includes("setDraft(old=>applyQuoteEditorSeed(old,seed))"));
 assert.ok(manual.includes("setDraft(createQuoteEditorDraft())"));
 assert.ok(manual.includes('title="Enviar presupuesto · En preparación" disabled'));
 assert.ok(smart.includes("<ManualQuoteEditor initialRecipient="));
 assert.doesNotMatch(manual,/createQuoteDraftRepository|requireSupabase|AsyncStorage|fetch\(/);
});

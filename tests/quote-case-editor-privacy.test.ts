import test from "node:test";
import assert from "node:assert/strict";
import {createQuoteEditorDraft,type StoredQuoteDraft} from "../src/lib/quote-draft.ts";
import type {ServiceCase} from "../src/lib/service-case.ts";
import {createBoundQuoteDraftRepository} from "../src/lib/quote-bound-draft-repository.ts";
import {createCaseQuoteEditorFlow} from "../src/lib/quote-case-editor-flow.ts";
import {createQuoteVersionWriteRepository} from "../src/lib/quote-version-write-repository.ts";
import {prepareQuoteVersion,type SendQuoteVersion} from "../src/lib/quote-version.ts";
const provider="11111111-1111-4111-8111-111111111111",client="22222222-2222-4222-8222-222222222222",caseId="33333333-3333-4333-8333-333333333333",draftId="44444444-4444-4444-8444-444444444444",op="55555555-5555-4555-8555-555555555555",sendOp="66666666-6666-4666-8666-666666666666",versionId="77777777-7777-4777-8777-777777777777";
const now="2026-12-13T10:00:00Z",expiry="2026-12-20T10:00:00Z";
const c:ServiceCase={id:caseId,revision:2,requesterId:client,request:{recipientId:provider,kind:"repair",source:"inbox",description:"Motor",area:"",availability:""},status:"review",createdAt:now,updatedAt:now};
function setup(owner=provider){
 let saved:StoredQuoteDraft={id:draftId,revision:1,draft:{...createQuoteEditorDraft(),lines:[{id:1,description:"Motor",unit:"unidad",quantity:"2",price:"350",showPrice:false}]}};
 let active=true;const calls:string[]=[];
 const scope={owner,session:"test"},verify=async()=>{if(!active)throw Error("Session changed");};
 const boundDrafts=createBoundQuoteDraftRepository(scope,verify,{save:async(command)=>{calls.push("save");assert.equal(command.expectedDraftRevision,saved.revision);saved={id:draftId,revision:saved.revision+1,draft:command.draft};return saved;}});
 const versions=createQuoteVersionWriteRepository(scope,verify,{send:async(command:SendQuoteVersion)=>{calls.push("send");const p=prepareQuoteVersion({command,storedDraft:saved,caseRecord:c,actorId:provider,latestVersion:0,serverNow:now})!;return {id:versionId,caseId,version:1,status:"sent",sentAt:now,expiresAt:expiry,decidedAt:null,customer:p.customer};},decide:async()=>null});
 const flow=createCaseQuoteEditorFlow(scope,verify,{cases:{read:async()=>{calls.push("case");return c;}},drafts:{read:async()=>{calls.push("draft");return saved;}},boundDrafts,history:{list:async(id,cursor,limit)=>{calls.push("history");assert.equal(id,caseId);assert.equal(cursor,null);assert.equal(limit,1);return {items:[],nextCursor:null};}},versions});
 return {flow,calls,close:()=>{active=false;}};
}
test("Shared editor flow opens one existing draft and sends only after explicit save and review",async()=>{
 const {flow,calls}=setup();
 const opened=await flow.open(caseId,draftId);
 assert.equal(opened.draft.recipientId,client);
 assert.deepEqual(calls,["case","draft"]);
 await assert.rejects(flow.review(opened,sendOp,expiry,now),/Save current draft/);
 const saved=await flow.save(opened,opened.draft,op);
 assert.equal(saved.stored.revision,2);
 const review=await flow.review(saved,sendOp,expiry,now);
 assert.equal(review.customer.total,"USD 700.00");assert.ok(!("unitPrice" in review.customer.lines[0]));
 assert.deepEqual(calls,["case","draft","save","history"]);
 assert.equal((await flow.send(review)).id,versionId);
 assert.deepEqual(calls,["case","draft","save","history","send"]);
});
test("Unsaved edits or altered review cannot be transmitted",async()=>{
 const {flow,calls}=setup(),opened=await flow.open(caseId,draftId),saved=await flow.save(opened,opened.draft,op);
 await assert.rejects(flow.review({...saved,draft:{...saved.draft,warranty:"unsaved"}},sendOp,expiry,now),/Save current draft/);
 const review=await flow.review(saved,sendOp,expiry,now);
 await assert.rejects(flow.send({...review,customer:{...review.customer,total:"USD 1.00"}}),/Review changed/);
 assert.ok(!calls.includes("send"));
});
test("Customer cannot open a provider draft and a revoked session cannot continue editing",async()=>{
 const unauthorized=setup(client);
 await assert.rejects(unauthorized.flow.open(caseId,draftId),/Case editor unavailable/);
 assert.deepEqual(unauthorized.calls,["case"]);
 const {flow,calls,close}=setup(),opened=await flow.open(caseId,draftId);
 close();await assert.rejects(flow.save(opened,opened.draft,op),/Session changed/);
 assert.deepEqual(calls,["case","draft"]);
});
test("Bound save rejects substituted recipient or acknowledgement revision",async()=>{
 const {flow}=setup(),opened=await flow.open(caseId,draftId);
 const repo=createBoundQuoteDraftRepository({owner:provider,session:"one"},async()=>{}, {save:async()=>({...opened.stored,revision:99})});
 const command={operationId:op,draftId,expectedDraftRevision:1,caseId,expectedCaseRevision:2,draft:opened.draft};
 await assert.rejects(repo.save({...command,draft:{...opened.draft,recipientId:provider}},c),/Bound draft unavailable/);
 await assert.rejects(repo.save(command,c),/Invalid bound draft acknowledgement/);
});

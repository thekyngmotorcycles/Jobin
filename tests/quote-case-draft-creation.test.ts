import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createCaseDraftCreationFlow} from "../src/lib/quote-case-draft-creation.ts";
import {createQuoteDraftRepository} from "../src/lib/quote-draft-repository.ts";
import {createQuoteEditorDraft,type StoredQuoteDraft} from "../src/lib/quote-draft.ts";
import type {ServiceCase} from "../src/lib/service-case.ts";
const provider="11111111-1111-4111-8111-111111111111",client="22222222-2222-4222-8222-222222222222",caseId="33333333-3333-4333-8333-333333333333",id="44444444-4444-4444-8444-444444444444",op="55555555-5555-4555-8555-555555555555",now="2026-12-13T10:00:00Z";
const c:ServiceCase={id:caseId,requesterId:client,request:{recipientId:provider,kind:"repair",source:"panel",description:"Motor",area:"",availability:""},revision:2,status:"review",createdAt:now,updatedAt:now};
function setup(owner=provider){
 let active=true,loseAck=false,wrongAck=false,caseRecord=c,stored:StoredQuoteDraft|null=null,writes=0;
 const calls:string[]=[],scope={owner,session:"one"},verify=async()=>{if(!active)throw Error("Session changed");};
 const drafts=createQuoteDraftRepository(scope,verify,{read:async()=>stored,save:async command=>{
  calls.push("save");assert.equal(command.kind,"create");assert.equal(command.operationId,op);
  assert.deepEqual(command.draft,createQuoteEditorDraft());
  if(!stored){stored={id,revision:1,draft:command.draft};writes++;}
  if(loseAck){loseAck=false;throw Error("Response lost");}
  return wrongAck?{...stored,revision:2}:stored;
 }});
 const flow=createCaseDraftCreationFlow(scope,verify,{cases:{read:async()=>{calls.push("case");return caseRecord;}},drafts});
 return {flow,calls,writes:()=>writes,lose:()=>{loseAck=true;},wrong:()=>{wrongAck=true;},revoke:()=>{active=false;},changeCase:(value:ServiceCase)=>{caseRecord=value;}};
}
test("Explicit creation returns one empty private unbound draft using existing repository",async()=>{
 const {flow,calls,writes}=setup();assert.deepEqual(calls,[]);
 const created=await flow.create(caseId,op);
 assert.equal(created.id,id);assert.equal(created.revision,1);assert.equal(created.draft.caseId,null);assert.equal(created.draft.recipientId,null);assert.deepEqual(created.draft.lines,[]);
 assert.deepEqual(calls,["case","save"]);assert.equal(writes(),1);
});
test("Uncertain creation is recoverable with the same operation without duplicating a draft",async()=>{
 const {flow,lose,calls,writes}=setup();lose();
 await assert.rejects(flow.create(caseId,op),/Response lost/);assert.equal(writes(),1);assert.deepEqual(calls,["case","save"]);
 assert.equal((await flow.create(caseId,op)).id,id);assert.equal(writes(),1);assert.deepEqual(calls,["case","save","case","save"]);
});
test("Requester, substituted or ineligible case and revoked session cannot create",async()=>{
 const customer=setup(client);await assert.rejects(customer.flow.create(caseId,op),/Draft creation unavailable/);assert.equal(customer.writes(),0);
 const wrong=setup();wrong.changeCase({...c,id});await assert.rejects(wrong.flow.create(caseId,op));assert.equal(wrong.writes(),0);
 const cancelled=setup();cancelled.changeCase({...c,status:"cancelled"});await assert.rejects(cancelled.flow.create(caseId,op));assert.equal(cancelled.writes(),0);
 const revoked=setup();revoked.revoke();await assert.rejects(revoked.flow.create(caseId,op));assert.deepEqual(revoked.calls,[]);
});
test("Wrong create acknowledgement rejected; UI has one explicit action and same-op recovery",async()=>{
 const invalid=setup();invalid.wrong();await assert.rejects(invalid.flow.create(caseId,op),/Invalid saved draft response/);
 const picker=readFileSync("src/components/CaseDraftPicker.tsx","utf8"),ui=readFileSync("src/components/CaseDraftCreation.tsx","utf8");
 assert.ok(picker.includes("currentCreation&&access.creation"));
 assert.ok(picker.includes("setSelected({access,caseId,draftId})"));
 assert.ok(ui.includes("operation.current??operationId()"));
 assert.ok(ui.includes("if(pending.current)return;"));
 assert.ok(ui.includes("generation.current===token"));
 assert.ok(ui.includes("onPress={()=>{void create();}}"));
 assert.equal((ui.match(/flow\.create\(/g)??[]).length,1);
 assert.doesNotMatch(ui,/\.save\(|\.send\(|AsyncStorage|fetch\(/);
});

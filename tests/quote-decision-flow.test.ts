import test from "node:test";
import assert from "node:assert/strict";
import {createQuoteDecisionFlow,isPendingQuoteDecision} from "../src/lib/quote-decision-flow.ts";
import {createQuoteVersionWriteRepository} from "../src/lib/quote-version-write-repository.ts";
import {createQuoteEditorDraft,reviewQuoteDraft} from "../src/lib/quote-draft.ts";
import type {QuoteVersion} from "../src/lib/quote-version.ts";
import type {ServiceCase} from "../src/lib/service-case.ts";
const provider="11111111-1111-4111-8111-111111111111",client="22222222-2222-4222-8222-222222222222",caseId="33333333-3333-4333-8333-333333333333",id="44444444-4444-4444-8444-444444444444",op="55555555-5555-4555-8555-555555555555";
const now="2026-12-14T12:00:00Z",sentAt="2026-12-13T12:00:00Z",expiresAt="2026-12-20T12:00:00Z";
const customer=reviewQuoteDraft({...createQuoteEditorDraft(),recipientId:client,caseId,lines:[{id:1,description:"Motor",quantity:"1",unit:"unidad",price:"300",showPrice:false}]})!.customer;
const shown:QuoteVersion={id,caseId,version:1,status:"sent",sentAt,expiresAt,decidedAt:null,customer};
const c:ServiceCase={id:caseId,revision:4,requesterId:client,request:{recipientId:provider,kind:"repair",source:"panel",description:"Motor",area:"",availability:""},status:"sent",createdAt:sentAt,updatedAt:sentAt};
function setup(owner=client){
 let active=true,latest=shown,current=shown,wrongAck=false;const calls:string[]=[];
 const scope={owner,session:"test"},verify=async()=>{if(!active)throw Error("Session changed");};
 const versions=createQuoteVersionWriteRepository(scope,verify,{send:async()=>null,decide:async command=>{calls.push("decide");assert.equal(command.expectedCaseRevision,4);assert.equal(command.versionId,id);return {...current,status:command.decision==="accept"?"accepted":"rejected",decidedAt:now,...(wrongAck?{version:3}:{})};}});
 const flow=createQuoteDecisionFlow(scope,verify,{cases:{read:async()=>{calls.push("case");return c;}},history:{list:async(_id,cursor,limit)=>{calls.push("latest");assert.equal(cursor,null);assert.equal(limit,1);const {customer:_,...summary}=latest;return {items:[summary],nextCursor:null};},read:async()=>{calls.push("version");return current;}},versions});
 return {flow,calls,revoke:()=>{active=false;},changeLatest:(v:QuoteVersion)=>{latest=v;},changeCurrent:(v:QuoteVersion)=>{current=v;},wrongAck:()=>{wrongAck=true;}};
}
test("Explicit customer accept and reject confirm only the displayed version and hidden prices",async()=>{
 for(const decision of ["accept","reject"] as const){
  const {flow,calls}=setup();
  const result=await flow.decide(shown,decision,op,now);
  assert.equal(result.status,decision==="accept"?"accepted":"rejected");
  assert.equal("unitPrice" in result.customer.lines[0],false);
  assert.deepEqual(calls,["case","latest","version","decide"]);
 }
});
test("Provider and revoked session cannot make a customer decision",async()=>{
 const providerFlow=setup(provider);await assert.rejects(providerFlow.flow.decide(shown,"accept",op,now));assert.deepEqual(providerFlow.calls,["case"]);
 const revoked=setup();revoked.revoke();await assert.rejects(revoked.flow.decide(shown,"accept",op,now));assert.deepEqual(revoked.calls,[]);
});
test("Expired and superseded versions never reach write transport",async()=>{
 const expired=setup();assert.equal(isPendingQuoteDecision(shown,expiresAt),false);await assert.rejects(expired.flow.decide(shown,"accept",op,expiresAt));assert.deepEqual(expired.calls,[]);
 const newer=setup();newer.changeLatest({...shown,version:2});await assert.rejects(newer.flow.decide(shown,"accept",op,now));assert.deepEqual(newer.calls,["case","latest"]);
});
test("Changed terms and mismatched acknowledgement are not accepted",async()=>{
 const changed=setup();changed.changeCurrent({...shown,customer:{...customer,total:"USD 1.00"}});await assert.rejects(changed.flow.decide(shown,"accept",op,now));assert.deepEqual(changed.calls,["case","latest","version"]);
 const bad=setup();bad.wrongAck();await assert.rejects(bad.flow.decide(shown,"reject",op,now));assert.deepEqual(bad.calls,["case","latest","version","decide"]);
});

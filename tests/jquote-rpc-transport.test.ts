import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createJQuoteRpcTransport,JQUOTE_RPC,type JQuoteRpcClient} from "../src/lib/jquote-rpc-transport.ts";
import {createQuoteEditorDraft} from "../src/lib/quote-draft.ts";
const owner="11111111-1111-4111-8111-111111111111",target="22222222-2222-4222-8222-222222222222",draftId="33333333-3333-4333-8333-333333333333",op="44444444-4444-4444-8444-444444444444";
const scope={owner,session:"test"};
function setup(){
 let active=true,error:unknown=null;const calls:{name:string;args:Record<string,unknown>;retry:boolean}[]=[];
 const client:JQuoteRpcClient={scope:{...scope},rpc(name,args){return {retry(enabled){calls.push({name,args,retry:enabled});return Promise.resolve({data:[],error});}};}};
 const verify=async()=>{if(!active)throw Error("Session changed");};
 const transport=createJQuoteRpcTransport(scope,verify,client)!;
 return {transport,calls,client,verify,revoke:()=>{active=false;},fail:()=>{error={message:"private backend details"};}};
}
test("Candidate transport is inert without a session-bound client; no startup RPC",()=>{
 const f=setup();
 assert.equal(createJQuoteRpcTransport(scope,f.verify,null),null);
 assert.throws(()=>createJQuoteRpcTransport({...scope,session:"other"},f.verify,f.client),/session mismatch/);
 assert.deepEqual(f.calls,[]);
});
test("RPC mappings preserve revisions, explicit operations and null create arguments",async()=>{
 const {transport,calls}=setup(),draft=createQuoteEditorDraft();
 await transport.drafts.save({kind:"create",operationId:op,draft});
 await transport.drafts.save({kind:"update",operationId:op,id:draftId,expectedRevision:1,draft});
 await transport.bound.save({operationId:op,draftId,expectedDraftRevision:2,caseId:target,expectedCaseRevision:3,draft});
 await transport.versions.send({operationId:op,caseId:target,expectedCaseRevision:3,draftId,expectedDraftRevision:4,expectedLatestVersion:2,expiresAt:"2026-12-20T12:00:00Z"});
 await transport.versions.decide({operationId:op,caseId:target,versionId:draftId,expectedCaseRevision:4,expectedVersion:3,decision:"accept"});
 assert.deepEqual(calls.map(c=>c.name),[JQUOTE_RPC.draftSave,JQUOTE_RPC.draftSave,JQUOTE_RPC.bound,JQUOTE_RPC.send,JQUOTE_RPC.decide]);
 assert.deepEqual(calls[0].args,{op,target:null,expected:null,payload:draft});
 assert.deepEqual(calls[1].args,{op,target:draftId,expected:1,payload:draft});
 assert.deepEqual(calls[2].args,{op,target:draftId,expected:2,target_case:target,expected_case:3,payload:draft});
 assert.deepEqual(calls[3].args,{target,expected_case:3,target_draft:draftId,expected_draft:4,expected_latest:2,expiry:"2026-12-20T12:00:00Z",op});
 assert.deepEqual(calls[4].args,{target,version_id:draftId,expected_case:4,expected_version:3,decision:"accept",op});
 assert.ok(calls.every(c=>c.retry===false&&!Object.hasOwn(c.args,"owner")&&!Object.hasOwn(c.args,"session")));
});
test("Read and paging arguments match SQL signatures",async()=>{
 const {transport,calls}=setup();
 await transport.cases.list("all",null,20);await transport.picker.list(target,null,20);await transport.history.list(target,2,1);await transport.history.read(target,draftId);await transport.library.list("module",null,20);
 assert.deepEqual(calls.map(c=>c.args),[{filter_name:"all",after_id:null,page_size:20},{target,after_id:null,page_size:20},{target,before_version:2,page_size:1},{target,version_id:draftId},{k:"module",after_key:null,page_size:20}]);
});
test("RPC errors never retry or leak backend error text; revoked scope never dispatches",async()=>{
 const f=setup();f.fail();
 await assert.rejects(f.transport.cases.read(target),{message:"JQuote RPC unavailable"});assert.equal(f.calls.length,1);
 f.revoke();await assert.rejects(f.transport.cases.read(target),/Session changed/);assert.equal(f.calls.length,1);
});
test("All RPC names correspond to reviewed SQL; new wrappers remain disabled and invoker only",()=>{
 const sql=readFileSync("supabase/security-review/jquote-rpc-candidate.sql","utf8");
 const drafts=readFileSync("supabase/security-review/jquote-drafts.sql","utf8"),library=readFileSync("supabase/security-review/jquote-library.sql","utf8");
 for(const name of Object.values(JQUOTE_RPC))assert.ok((sql+drafts+library).includes("create function public."+name+"("),name);
 assert.equal((sql.match(/security invoker set search_path=''/g)??[]).length,10);
 assert.equal((sql.match(/revoke all on function public\./g)??[]).length,10);
 assert.doesNotMatch(sql,/grant execute|security definer|create table/i);
});

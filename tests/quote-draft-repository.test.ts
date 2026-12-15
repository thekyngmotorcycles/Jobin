import test from "node:test";
import assert from "node:assert/strict";
import {createQuoteDraftRepository,parseStoredQuoteDraft} from "../src/lib/quote-draft-repository.ts";
import {type QuoteDraft,type SaveQuoteDraft} from "../src/lib/quote-draft.ts";

const id="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222",op="33333333-3333-4333-8333-333333333333";
const draft=():QuoteDraft=>({recipientId:null,caseId:null,currency:"USD",lines:[{id:1,description:"Motor",quantity:"",unit:"unidad",price:"",showPrice:false}],discount:"0",tax:"0",warranty:"",conditions:"",validity:"",warrantyPending:false,conditionsPending:false});
const scope={owner:id,session:"session-a"};
const command=():SaveQuoteDraft=>({kind:"create",operationId:op,draft:draft()});
const response=()=>({id,revision:1,draft:draft()});
const ok=async()=>{};
test("Draft response is parsed, copied and bound to the requested ID",async()=>{
 const raw={...response(),owner:other,extra:"secret"};
 const store=createQuoteDraftRepository(scope,ok,{read:async()=>raw,save:async()=>raw});
 const result=await store.read(id);
 assert.deepEqual(result,response());assert.ok(!("owner" in result!));raw.draft.lines[0].price="20";assert.equal(result!.draft.lines[0].price,"");
 await assert.rejects(store.read(other),/Invalid draft response/);
 assert.equal(parseStoredQuoteDraft({...raw,revision:0}),null);
 assert.equal(parseStoredQuoteDraft({...raw,revision:"1"}),null);
});
test("Invalid command and stale session before dispatch never call transport",async()=>{
 let calls=0;
 const repo=createQuoteDraftRepository(scope,async()=>{throw Error("Session changed");},{read:async()=>{calls++;return null;},save:async()=>{calls++;return response();}});
 await assert.rejects(repo.read("bad"),/Invalid draft ID/);
 await assert.rejects(repo.save({...command(),operationId:"bad"}),/Invalid draft command/);
 await assert.rejects(repo.read(id),/Session changed/);
 await assert.rejects(repo.save(command()),/Session changed/);
 assert.equal(calls,0);
});
test("Late results and late errors from a former session are discarded",async()=>{
 for(const fails of [false,true]){
  let active=true;
  const verify=async()=>{if(!active)throw Error("Session changed");};
  const repo=createQuoteDraftRepository(scope,verify,{read:async()=>{active=false;if(fails)throw Error("Private error");return response();},save:async()=>{active=false;return response();}});
  await assert.rejects(repo.read(id),/Session changed/);
  active=true;await assert.rejects(repo.save(command()),/Session changed/);
 }
});
test("Save verifies acknowledgement and preserves explicit operation and revision",async()=>{
 let sent:SaveQuoteDraft|undefined;
 const repo=createQuoteDraftRepository(scope,ok,{read:async()=>null,save:async(c)=>{sent=c;return {id,revision:c.kind==="create"?1:c.expectedRevision+1,draft:c.draft};}});
 const update:SaveQuoteDraft={kind:"update",id,expectedRevision:2,operationId:op,draft:draft()};
 assert.equal((await repo.save(update)).revision,3);assert.deepEqual(sent,update);
 assert.equal(await repo.read(id),null);
 for(const bad of [{...response(),id:other,revision:3},{...response(),revision:4},{...response(),revision:3,draft:{...draft(),discount:"1"}}]){
  const reject=createQuoteDraftRepository(scope,ok,{read:async()=>null,save:async()=>bad});
  await assert.rejects(reject.save(update),/Invalid saved draft response/);
 }
});
test("Repository performs no background reads, retries, or implicit changes to draft",async()=>{
 let calls=0,checks=0;
 const repo=createQuoteDraftRepository(scope,async(expected)=>{checks++;assert.deepEqual(expected,scope);},{read:async()=>null,save:async()=>{calls++;throw Error("Network failed");}});
 assert.equal(calls,0);assert.equal(checks,0);
 await assert.rejects(repo.save(command()),/Network failed/);
 assert.equal(calls,1);assert.equal(checks,2);
});

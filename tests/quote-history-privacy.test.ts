import test from "node:test";
import assert from "node:assert/strict";
import {createQuoteVersionHistoryRepository} from "../src/lib/quote-version-repository.ts";
import type {MessageScope} from "../src/lib/session-continuity.ts";

const ownerA="11111111-1111-4111-8111-111111111111";
const ownerB="22222222-2222-4222-8222-222222222222";
const caseId="33333333-3333-4333-8333-333333333333";
const versionId="44444444-4444-4444-8444-444444444444";
const summary={id:versionId,caseId,version:1,status:"sent",sentAt:"2026-12-13T10:00:00Z",expiresAt:"2026-12-20T10:00:00Z",decidedAt:null};
const customer={currency:"USD",lines:[{id:1,description:"Motor",quantity:"2",unit:"unidad"}],total:"USD 700.00",warranty:"",conditions:"",validity:""};
const row={...summary,customer};

test("A pending private quote detail cannot cross the account boundary into another inbox",async()=>{
 let current:MessageScope={owner:ownerA,session:"a-session"};
 const verify=async(expected:Readonly<MessageScope>)=>{
  if(expected.owner!==current.owner||expected.session!==current.session)throw Error("Session changed");
 };
 let release:(v:unknown)=>void=()=>{throw Error("Not started");};
 let started:()=>void=()=>{};
 const entered=new Promise<void>(resolve=>{started=resolve;});
 const oldScope={...current};
 let calls=0;
 const a=createQuoteVersionHistoryRepository(oldScope,verify,{
  list:async()=>{calls++;return [summary];},
  read:async()=>{calls++;return new Promise<unknown>(resolve=>{release=resolve;started();});}
 });
 const pending=a.read(caseId,versionId);
 await entered;
 current={owner:ownerB,session:"b-session"};
 // Even mutation of the original input object cannot rebind the old adapter.
 Object.assign(oldScope,current);
 const b=createQuoteVersionHistoryRepository(current,verify,{list:async()=>[],read:async()=>null});
 assert.deepEqual(await b.list(caseId,null,20),{items:[],nextCursor:null});
 assert.equal(await b.read(caseId,versionId),null);
 const rejected=assert.rejects(pending,/Session changed/);
 release(row);
 await rejected;
 await assert.rejects(a.list(caseId,null,20),/Session changed/);
 assert.equal(calls,1);
});

test("Logging back in as the same account does not revive an old history adapter",async()=>{
 let current:MessageScope={owner:ownerA,session:"first-session"};
 const verify=async(expected:Readonly<MessageScope>)=>{
  if(expected.owner!==current.owner||expected.session!==current.session)throw Error("Session changed");
 };
 let calls=0;
 const old=createQuoteVersionHistoryRepository(current,verify,{list:async()=>{calls++;return [summary];},read:async()=>{calls++;return row;}});
 current={owner:ownerA,session:"new-session"};
 await assert.rejects(old.read(caseId,versionId),/Session changed/);
 await assert.rejects(old.list(caseId,null,20),/Session changed/);
 assert.equal(calls,0);
 const fresh=createQuoteVersionHistoryRepository(current,verify,{list:async()=>[summary],read:async()=>row});
 assert.deepEqual(await fresh.read(caseId,versionId),row);
});

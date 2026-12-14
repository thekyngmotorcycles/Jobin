import assert from "node:assert/strict";
import test from "node:test";
import {createPrivateQuoteLibraryRepository} from "../src/lib/quote-library-repository.ts";
import {orderCatalogModules,parseLibrarySettings,type LibraryWrite} from "../src/lib/quote-library.ts";
const scope={owner:"owner-a",session:"session-a"},op="11111111-1111-4111-8111-111111111111";
const settings={enabled:true,rules:"private",moduleOrder:[2,1]};
const module={id:1,name:"Motor",fields:["price"],archived:false,entries:[]};
const noop=async()=>{};
const transport={read:async()=>null,list:async()=>[],save:async()=>({revision:1,value:settings}),remove:async()=>true};
test("Order is validated and restores visual order from bounded metadata",()=>{
 assert.deepEqual(parseLibrarySettings(settings),settings);
 assert.equal(parseLibrarySettings({...settings,moduleOrder:[1,1]}),null);
 assert.deepEqual(orderCatalogModules([{id:1},{id:3},{id:2}],[2,1,9]).map(x=>x.id),[2,1,3]);
});
test("Reads are scoped, parse bounded pages, omit unexpected fields and derive cursor",async()=>{
 const repo=createPrivateQuoteLibraryRepository(scope,noop,{...transport,list:async()=>[{...module,entryCount:0,revision:1,secret:"private"}]});
 const page=await repo.listModules(null,1);
 assert.equal(page.nextCursor,"1");assert.ok(!("secret" in page.items[0]));assert.ok(!("entries" in page.items[0]));
 assert.equal((await repo.readSettings()).revision,0);
 await assert.rejects(repo.listModules("1",1),/Invalid library page response/);
 await assert.rejects(repo.listModules(null,33),/Invalid library page/);
});
test("Save verifies exact normalized acknowledgement regardless of JSONB key ordering",async()=>{
 const command:LibraryWrite={kind:"settings",item:"settings",expectedRevision:0,operationId:op,value:settings};
 const repo=createPrivateQuoteLibraryRepository(scope,noop,{...transport,save:async()=>({revision:1,value:{moduleOrder:[2,1],rules:"private",enabled:true}})});
 assert.equal((await repo.save(command)).revision,1);
 const wrong=createPrivateQuoteLibraryRepository(scope,noop,{...transport,save:async()=>({revision:2,value:settings})});
 await assert.rejects(wrong.save(command),/Invalid library acknowledgement/);
});
test("Scope checks discard late results and do not automatically retry",async()=>{
 let active=true,calls=0;
 const repo=createPrivateQuoteLibraryRepository(scope,async()=>{if(!active)throw Error("Session changed");},{...transport,list:async()=>{calls++;active=false;return [];}});
 await assert.rejects(repo.listTemplates(null,20),/Session changed/);
 await assert.rejects(repo.listTemplates(null,20),/Session changed/);assert.equal(calls,1);
});
test("Delete requires explicit stable ID, revision and operation, with no owner credential",async()=>{
 let calls=0;
 const repo=createPrivateQuoteLibraryRepository(scope,noop,{...transport,remove:async(c)=>{calls++;assert.deepEqual(c,{kind:"module",item:"1",expectedRevision:1,operationId:op});return true;}});
 await assert.rejects(repo.remove({kind:"module",item:"1",expectedRevision:0,operationId:op}),/Invalid library delete/);
 assert.equal(await repo.remove({kind:"module",item:"1",expectedRevision:1,operationId:op}),true);
 assert.equal(calls,1);
});

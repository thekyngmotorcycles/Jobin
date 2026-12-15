import assert from "node:assert/strict";
import test from "node:test";
import {createServiceCaseRepository} from "../src/lib/service-case-repository.ts";
import {parseServiceCase,summarizeCase,type CreateServiceRequest,type RequestTransition} from "../src/lib/service-case.ts";
const a="11111111-1111-4111-8111-111111111111",b="22222222-2222-4222-8222-222222222222",c="33333333-3333-4333-8333-333333333333",id="44444444-4444-4444-8444-444444444444",op="55555555-5555-4555-8555-555555555555",id2="66666666-6666-4666-8666-666666666666";
const scope={owner:a,session:"verified-session"};
const request:CreateServiceRequest["request"]={recipientId:b,kind:"repair",source:"panel",description:"Motor",area:"City",availability:""};
const row={id,revision:1,requesterId:a,request,status:"new",createdAt:"2026-12-12T10:00:00Z",updatedAt:"2026-12-12T10:00:00Z"};
const summary=summarizeCase(parseServiceCase(row)!,a)!;
const noop=async()=>{};
const transport={create:async()=>row,read:async()=>row,list:async()=>[summary],transition:async()=>({...row,revision:2,status:"cancelled"})};
test("Create binds sender and verifies original normalized input; rejects self and unverified context before dispatch",async()=>{
 let calls=0;
 const repo=createServiceCaseRepository(scope,noop,{...transport,create:async(cmd)=>{calls++;assert.deepEqual(cmd,{operationId:op,request});return row;}});
 assert.equal((await repo.create({operationId:op,request})).id,id);
 await assert.rejects(repo.create({operationId:op,request:{...request,recipientId:a}}),/Invalid or unavailable/);
 await assert.rejects(repo.create({operationId:op,request:{...request,source:"live"}}),/Invalid or unavailable/);
 assert.equal(calls,1);
 const wrong=createServiceCaseRepository(scope,noop,{...transport,create:async()=>({...row,request:{...request,description:"changed"}})});
 await assert.rejects(wrong.create({operationId:op,request}),/Invalid service case response/);
});
test("Both participants recover the same case; unrelated accounts or substituted IDs fail closed",async()=>{
 for(const owner of [a,b]){
  const repo=createServiceCaseRepository({owner,session:"verified"},noop,transport);
  assert.equal((await repo.read(id))?.id,id);
 }
 const other=createServiceCaseRepository({owner:c,session:"verified"},noop,transport);
 await assert.rejects(other.read(id),/Invalid service case response/);
 const repo=createServiceCaseRepository(scope,noop,transport);
 await assert.rejects(repo.read(id2),/Invalid service case response/);
});
test("List returns allowlisted metadata, filtered and monotonically paginated",async()=>{
 const repo=createServiceCaseRepository(scope,noop,{...transport,list:async()=>[{...summary,description:"private",request:{secret:true}}]});
 const page=await repo.list("new",null,1);
 assert.deepEqual(page,{items:[summary],nextCursor:id});
 await assert.rejects(repo.list("new",id,1),/Invalid service case response/);
 await assert.rejects(repo.list("closed",null,1),/Invalid service case response/);
 await assert.rejects(repo.list("all",null,51),/Invalid case page/);
 const bad=createServiceCaseRepository(scope,noop,{...transport,list:async()=>[{...summary,id:id2},summary]});
 await assert.rejects(bad.list("all",null,2),/Invalid service case response/);
});
test("Only explicit candidate actions with exact revision and participant acknowledgement are accepted",async()=>{
 const cmd:RequestTransition={caseId:id,expectedRevision:1,operationId:op,action:"cancel"};
 let calls=0;
 const repo=createServiceCaseRepository(scope,noop,{...transport,transition:async(input)=>{calls++;assert.deepEqual(input,cmd);return {...row,revision:2,status:"cancelled"};}});
 assert.equal((await repo.transition(cmd)).status,"cancelled");
 await assert.rejects(repo.transition({...cmd,action:"provide_information"}),/Invalid or unavailable/);
 assert.equal(calls,1);
 const recipient=createServiceCaseRepository({owner:b,session:"verified"},noop,{...transport,transition:async()=>({...row,revision:2,status:"review"})});
 assert.equal((await recipient.transition({...cmd,action:"begin_review"})).status,"review");
 await assert.rejects(recipient.transition(cmd),/Invalid service case response/);
});
test("Session changes before or during reads, writes and failures discard late responses without retries",async()=>{
 let active=true,calls=0;
 const verify=async()=>{if(!active)throw Error("Session changed");};
 const repo=createServiceCaseRepository(scope,verify,{...transport,read:async()=>{calls++;active=false;return row;}});
 await assert.rejects(repo.read(id),/Session changed/);
 await assert.rejects(repo.read(id),/Session changed/);assert.equal(calls,1);
 active=true;
 const failed=createServiceCaseRepository(scope,verify,{...transport,create:async()=>{active=false;throw Error("transport failure");}});
 await assert.rejects(failed.create({operationId:op,request}),/Session changed/);
});

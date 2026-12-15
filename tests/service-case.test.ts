import assert from "node:assert/strict";
import test from "node:test";
import {parseServiceRequestInput,parseCreateServiceRequest,parseServiceCase,caseRole,summarizeCase,parseRequestTransition,nextServiceCaseStatus,filterServiceCases} from "../src/lib/service-case.ts";
const customer="11111111-1111-4111-8111-111111111111",provider="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333",op="44444444-4444-4444-8444-444444444444";
const request={recipientId:provider,kind:"repair",source:"live",description:" Motor no funciona ",area:" Barrio ",availability:" Mañana "};
const row={id,revision:1,requesterId:customer,request,status:"new",createdAt:"2026-12-12T10:00:00Z",updatedAt:"2026-12-12T10:00:00Z"};
test("Request accepts only the shared approved fields and no price or client-selected owner",()=>{
 const clean=parseServiceRequestInput({...request,owner:customer,price:250,files:["private"],status:"accepted"})!;
 assert.deepEqual(clean,{...request,description:"Motor no funciona",area:"Barrio",availability:"Mañana"});
 assert.deepEqual(parseCreateServiceRequest({operationId:op,request,requesterId:provider}),{operationId:op,request:clean});
 for(const bad of [{...request,recipientId:"demo"},{...request,kind:"__proto__"},{...request,source:"flash"},{...request,description:" "},{...request,description:"x".repeat(1001)},{...request,area:"x".repeat(101)}])assert.equal(parseServiceRequestInput(bad),null);
});
test("Case identities, revisions and timestamps are checked; self requests rejected",()=>{
 const c=parseServiceCase({...row,privateCosts:"secret"})!;
 assert.ok(c);assert.ok(!("privateCosts" in c));assert.equal(c.request.description,"Motor no funciona");
 assert.equal(parseServiceCase({...row,requesterId:provider}),null);
 assert.equal(parseServiceCase({...row,revision:0}),null);
 assert.equal(parseServiceCase({...row,status:"__proto__"}),null);
 assert.equal(parseServiceCase({...row,updatedAt:"2026-12-11T10:00:00Z"}),null);
});
test("Two participants see same case identity with role-specific counterparty and minimal list data",()=>{
 const c=parseServiceCase(row)!;
 assert.equal(caseRole(c,customer),"requester");assert.equal(caseRole(c,provider),"recipient");assert.equal(caseRole(c,id),null);
 const left=summarizeCase(c,customer)!,right=summarizeCase(c,provider)!;
 assert.equal(left.id,right.id);assert.equal(left.counterpartyId,provider);assert.equal(right.counterpartyId,customer);
 assert.ok(!("request" in left));assert.equal(summarizeCase(c,id),null);
 assert.deepEqual(filterServiceCases([left],"new"),[left]);assert.deepEqual(filterServiceCases([left],"closed"),[]);
});
test("Only proposed F03 participant actions allowed; no quote acceptance or contract",()=>{
 assert.equal(nextServiceCaseStatus("new","recipient","request_information"),"information");
 assert.equal(nextServiceCaseStatus("information","requester","provide_information"),"review");
 assert.equal(nextServiceCaseStatus("new","recipient","begin_review"),"review");
 assert.equal(nextServiceCaseStatus("review","requester","cancel"),"cancelled");
 assert.equal(nextServiceCaseStatus("new","requester","begin_review"),null);
 assert.equal(nextServiceCaseStatus("information","recipient","provide_information"),null);
 assert.equal(nextServiceCaseStatus("review","recipient","cancel"),null);
 for(const status of ["sent","accepted","rejected","expired","cancelled"] as const)assert.equal(nextServiceCaseStatus(status,"requester","cancel"),null);
});
test("State transitions require explicit action and expected revision, no arbitrary status",()=>{
 const cmd={caseId:id,operationId:op,expectedRevision:1,action:"begin_review"};
 assert.deepEqual(parseRequestTransition({...cmd,owner:provider,status:"accepted"}),cmd);
 for(const bad of [{...cmd,action:"accept"},{...cmd,expectedRevision:0},{...cmd,operationId:"bad"},{...cmd,expectedRevision:Number.MAX_SAFE_INTEGER}])assert.equal(parseRequestTransition(bad),null);
});

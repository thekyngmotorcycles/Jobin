import test from "node:test";
import assert from "node:assert/strict";
import {initialCompanyFace,parseCompanyCardIndex,swipeCompanyFace} from "../src/lib/company-jcard-model.ts";
const a="d1111111-1111-4111-8111-111111111111",b="d2222222-2222-4222-8222-222222222222";
const items=[{id:a,name:"A",handle:"company_a",category:null,public_link:false},{id:b,name:"B",handle:"company_b",category:"HVAC",public_link:true}];
test("principal card can be loaded lazily without disclosing other private associations",()=>{
 const page=parseCompanyCardIndex({items:[items[0]],primaryId:b,nextCursor:a})!;
 assert.deepEqual(initialCompanyFace(page),{side:"business",companyId:b});
 assert.deepEqual(initialCompanyFace({items:[],primaryId:null,nextCursor:null}),{side:"personal"});
 assert.equal(parseCompanyCardIndex({items:[items[0],items[0]],primaryId:a,nextCursor:null}),null);
});
test("swipe is purely presentation state and has no operating context side effect",()=>{
 const face=initialCompanyFace({items,primaryId:a,nextCursor:null});
 assert.deepEqual(swipeCompanyFace(face,[a,b],1),{side:"business",companyId:b});
 assert.deepEqual(swipeCompanyFace(face,[a],1),face);
 assert.deepEqual(swipeCompanyFace({side:"personal"},[a,b],1),{side:"personal"});
 assert.deepEqual(face,{side:"business",companyId:a});
});

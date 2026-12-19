import test from "node:test";
import assert from "node:assert/strict";
import {captureCompanyQuoteScope,companyQuoteResponseStillCurrent,decodeCompanyQuoteCase,parseCompanyQuoteTransition} from "../src/lib/company-quote-case-model.ts";
import type {WorkspaceContext} from "../src/lib/workspace-context.ts";
const company="d1111111-1111-4111-8111-111111111111",other="d2222222-2222-4222-8222-222222222222",actor="a1111111-1111-4111-8111-111111111111",customer="b2222222-2222-4222-8222-222222222222",id="e1111111-1111-4111-8111-111111111111";
test("company quote scope preserves the human session and rejects a context switch",()=>{
 const context:WorkspaceContext={identity:{owner:actor,session:"session"},space:{kind:"shared",id:company}};
 const captured=captureCompanyQuoteScope(context);
 context.space={kind:"shared",id:other};
 assert.equal(captured.space.id,company);
 assert.throws(()=>companyQuoteResponseStillCurrent(captured,context));
 assert.throws(()=>captureCompanyQuoteScope({identity:context.identity,space:{kind:"personal"}}));
});
test("company case validates exact recipient and never cancels as the customer",()=>{
 const row={id,revision:1,requesterId:customer,request:{recipientId:company,kind:"repair",source:"inbox",description:"Fixture",area:"",availability:""},status:"new",createdAt:"2026-12-19T00:00:00Z",updatedAt:"2026-12-19T00:00:00Z"};
 assert.equal(decodeCompanyQuoteCase(row,company,id,actor).id,id);
 assert.throws(()=>decodeCompanyQuoteCase(row,other,id,actor));
 assert.throws(()=>decodeCompanyQuoteCase({...row,requesterId:actor},company,id,actor));
 assert.throws(()=>parseCompanyQuoteTransition({caseId:id,operationId:id,expectedRevision:1,action:"cancel"}));
});

import test from "node:test";
import assert from "node:assert/strict";
import {companyShopBuyerContext,companyShopSellerContext,captureCompanyShopChat} from "../src/lib/company-jshop-chat-context.ts";
import type {WorkspaceContext} from "../src/lib/workspace-context.ts";
const company="d1111111-1111-4111-8111-111111111111",other="d2222222-2222-4222-8222-222222222222";
test("commercial chat captures the company separately from the real login and session",()=>{
 const identity={owner:"human",session:"session"};
 const workspace:WorkspaceContext={identity,space:{kind:"shared",id:company}};
 const captured=companyShopSellerContext(workspace);
 workspace.space={kind:"shared",id:other};identity.session="new";
 assert.deepEqual(captured,{identity:{owner:"human",session:"session"},company,side:"seller"});
 assert.equal(captureCompanyShopChat(captured).company,company);
 assert.equal(companyShopBuyerContext(identity,other).side,"buyer");
});
test("personal workspace never falls back into the commercial seller context",()=>{
 const identity={owner:"human",session:"session"};
 assert.throws(()=>companyShopSellerContext({identity,space:{kind:"personal"}}));
 assert.throws(()=>companyShopSellerContext({identity,space:{kind:"legacy-company"}}));
 assert.throws(()=>companyShopBuyerContext({owner:company,session:"s"},company));
 assert.throws(()=>companyShopBuyerContext({owner:"human",session:""},company));
});

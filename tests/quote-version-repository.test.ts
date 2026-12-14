import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {parseQuoteVersion,parseQuoteVersionSummary} from "../src/lib/quote-version.ts";
import {createQuoteVersionHistoryRepository} from "../src/lib/quote-version-repository.ts";
const owner="11111111-1111-4111-8111-111111111111",caseId="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333",other="44444444-4444-4444-8444-444444444444";
const summary={id,caseId,version:2,status:"sent",sentAt:"2026-12-13T10:00:00Z",expiresAt:"2026-12-20T10:00:00Z",decidedAt:null};
const customer={currency:"USD",lines:[{id:1,description:"Motor",quantity:"2",unit:"unidad"}],total:"USD 700.00",warranty:"",conditions:"",validity:""};
const row={...summary,customer};
const scope={owner,session:"verified"},verify=async()=>{};
test("History metadata strips source draft and snapshot; detail permits only customer fields",()=>{
 assert.deepEqual(parseQuoteVersionSummary({...row,draft:{price:"private"}}),summary);
 assert.deepEqual(parseQuoteVersion({...row,draft:{price:"private"},customer:{...customer,internal:"secret"}}),row);
 assert.equal(parseQuoteVersion({...row,customer:{...customer,breakdown:{subtotal:"USD 700.00",discount:"USD 0.00",tax:"USD 0.00"}}}),null);
 assert.equal(parseQuoteVersion({...row,customer:{...customer,total:"EUR 700.00"}}),null);
});
test("Visible amounts are paired and validated; malformed decisions rejected",()=>{
 const visible={...customer,lines:[{...customer.lines[0],unitPrice:"USD 350.00",amount:"USD 700.00"}],breakdown:{subtotal:"USD 700.00",discount:"USD 0.00",tax:"USD 0.00"}};
 assert.ok(parseQuoteVersion({...row,customer:visible}));
 assert.equal(parseQuoteVersion({...row,customer:{...visible,lines:[{...visible.lines[0],amount:"USD 1.00"}]}}),null);
 assert.equal(parseQuoteVersionSummary({...summary,status:"accepted"}),null);
 assert.equal(parseQuoteVersionSummary({...summary,status:"accepted",decidedAt:summary.expiresAt}),null);
});
test("History requests bounded descending pages, detail only on demand and same-case IDs",async()=>{
 const calls:string[]=[];
 const repo=createQuoteVersionHistoryRepository(scope,verify,{list:async(c,cursor,limit)=>{calls.push("list");assert.equal(c,caseId);assert.equal(cursor,null);assert.equal(limit,1);return [summary];},read:async()=>{calls.push("read");return row;}});
 assert.deepEqual(await repo.list(caseId,null,1),{items:[summary],nextCursor:2});assert.deepEqual(calls,["list"]);
 assert.deepEqual(await repo.read(caseId,id),row);assert.deepEqual(calls,["list","read"]);
 await assert.rejects(repo.read(caseId,other),/Invalid quote history response/);
 await assert.rejects(repo.list(caseId,null,51),/Invalid quote history page/);
 const wrong=createQuoteVersionHistoryRepository(scope,verify,{list:async()=>[{...summary,caseId:other}],read:async()=>row});
 await assert.rejects(wrong.list(caseId,null,20),/Invalid quote history response/);
 const duplicate=createQuoteVersionHistoryRepository(scope,verify,{list:async()=>[summary,summary],read:async()=>row});
 await assert.rejects(duplicate.list(caseId,null,20),/Invalid quote history response/);
});
test("Changed session discards late list and detail; never retries automatically",async()=>{
 let active=true,calls=0;
 const repo=createQuoteVersionHistoryRepository(scope,async()=>{if(!active)throw Error("Session changed");},{list:async()=>{calls++;active=false;return [summary];},read:async()=>{calls++;return row;}});
 await assert.rejects(repo.list(caseId,null,20),/Session changed/);
 await assert.rejects(repo.read(caseId,id),/Session changed/);assert.equal(calls,1);
});
test("History shares existing case section; only explicit authorized customer decision is delegated",()=>{
 const inbox=readFileSync("src/components/ServiceCaseInbox.tsx","utf8"),history=readFileSync("src/components/QuoteVersionHistory.tsx","utf8");
 assert.ok(inbox.includes('selected?.id==="quotes"&&quoteHistory?<QuoteVersionHistory'));
 assert.ok(history.includes("repository.list(caseId,cursor,PAGE_SIZE)"));
 assert.ok(history.includes("repository.read(caseId,id)"));
 assert.ok(history.includes("return ()=>{active=false;}"));
 // The read-only history repository must never receive writes. Only the injected
 // customer decision flow may execute the explicitly confirmed action.
 assert.doesNotMatch(history,/\.send\(|AsyncStorage|fetch\(|\.rpc\(/);
 assert.doesNotMatch(history,/repository\.(decide|save|update|insert|delete)\(/);
 assert.equal((history.match(/\.decide\(/g)??[]).length,1);
 assert.ok(history.includes("decisionAccess.flow.decide(v,choice,decisionAccess.operationId(),new Date().toISOString())"));
 assert.ok(history.includes("if(!decisionAccess||!v||!choice||pending.current||blocked.current||!isPendingQuoteDecision(v,new Date().toISOString()))return;"));
 assert.ok(history.includes('onPress={()=>{void confirm();}}'));
 assert.ok(history.includes('current?.rows[0]?.id===detail.id?decisionAccess:undefined'));
 assert.ok(inbox.includes('role==="requester"&&value.status==="sent"?decisionAccess:undefined'));
 const reader=readFileSync("src/lib/quote-version-repository.ts","utf8");
 assert.doesNotMatch(reader,/\.send\(|\.decide\(|\.rpc\(|AsyncStorage|fetch\(/);
});

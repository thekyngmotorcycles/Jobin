import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {loadServiceCasePage,mergeServiceCasePage,SERVICE_CASE_PAGE_SIZE} from "../src/lib/service-case-inbox.ts";
import type {CaseSummary,ServiceCaseRepository} from "../src/lib/service-case.ts";
const row:CaseSummary={id:"11111111-1111-4111-8111-111111111111",revision:1,status:"new",kind:"repair",role:"recipient",counterpartyId:"22222222-2222-4222-8222-222222222222",createdAt:"2026-12-12T10:00:00Z",updatedAt:"2026-12-12T10:00:00Z"};
test("Inbox lists bounded metadata only; opening a page never reads details",async()=>{
 const calls:string[]=[];
 const repo:ServiceCaseRepository={list:async(filter,cursor,limit)=>{calls.push("list");assert.equal(filter,"new");assert.equal(cursor,null);assert.equal(limit,20);return {items:[row],nextCursor:null};},read:async()=>{throw Error("No detail fan-out");},create:async()=>{throw Error("No writes");},transition:async()=>{throw Error("No writes");}};
 assert.equal(SERVICE_CASE_PAGE_SIZE,20);
 assert.deepEqual(await loadServiceCasePage(repo,"new",null),{items:[row],nextCursor:null});assert.deepEqual(calls,["list"]);
});
test("Pagination deduplicates by ID and never replaces a newer revision",()=>{
 const next={...row,revision:2,status:"review" as const};
 assert.deepEqual(mergeServiceCasePage([next],[row],"all"),[next]);
 assert.deepEqual(mergeServiceCasePage([row],[next],"new"),[]);
 assert.deepEqual(mergeServiceCasePage([row],[row],"all"),[row]);
});
test("Shared workspace uses optional repository; existing entrypoints remain inactive until authorized",()=>{
 const workspace=readFileSync("src/components/QuoteRequestsWorkspace.tsx","utf8"),screen=readFileSync("src/components/ServiceCaseInbox.tsx","utf8");
 assert.ok(workspace.includes("if(repository)return focused?<View")&&workspace.includes("<ServiceCaseInbox key={listEpoch}"));
 assert.ok(workspace.includes('title="Enviar solicitud · En preparación" disabled'));
 assert.ok(screen.includes("key={activeFilter}"));
 assert.ok(screen.includes('const activeFilter=showFilters?filter:"all"'));
 assert.ok(screen.includes("repository.read(id)"));
 assert.ok(screen.includes("return ()=>{active=false;}"));
 assert.ok(screen.includes("state?.repository===repository"));
 assert.match(screen,/nextServiceCaseStatus\(value.status,role,pending\)/);
 assert.match(screen,/expectedRevision:value.revision/);
 assert.doesNotMatch(screen,/\.create\(|AsyncStorage|fetch\(/);
});

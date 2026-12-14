import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createCaseDraftPickerRepository} from "../src/lib/quote-case-draft-picker.ts";
import type {ServiceCase} from "../src/lib/service-case.ts";
const provider="11111111-1111-4111-8111-111111111111",client="22222222-2222-4222-8222-222222222222",caseId="33333333-3333-4333-8333-333333333333",id="44444444-4444-4444-8444-444444444444",now="2026-12-13T10:00:00Z";
const c:ServiceCase={id:caseId,requesterId:client,request:{recipientId:provider,kind:"repair",source:"panel",description:"Motor",area:"",availability:""},revision:2,status:"review",createdAt:now,updatedAt:now};
const row={caseId,id,revision:1,updatedAt:now,binding:"unbound",draft:{private:true}};
test("Picker returns only bounded case metadata, not private draft details",async()=>{
 let calls=0;
 const repo=createCaseDraftPickerRepository({owner:provider,session:"one"},async()=>{},{list:async(target,cursor,limit)=>{calls++;assert.equal(target,caseId);assert.equal(cursor,null);assert.equal(limit,1);return [row];}});
 assert.deepEqual(await repo.list(c,null,1),{items:[{id,revision:1,updatedAt:now,binding:"unbound"}],nextCursor:id});
 await assert.rejects(repo.list(c,null,51),/Draft picker unavailable/);assert.equal(calls,1);
});
test("Wrong participant, substituted case and duplicate cursor are rejected",async()=>{
 const transport={list:async()=>[row]};
 const customer=createCaseDraftPickerRepository({owner:client,session:"one"},async()=>{},transport);
 await assert.rejects(customer.list(c,null,20),/Draft picker unavailable/);
 const repo=createCaseDraftPickerRepository({owner:provider,session:"one"},async()=>{},transport);
 await assert.rejects(repo.list(c,id,20),/Invalid draft picker response/);
 const other=createCaseDraftPickerRepository({owner:provider,session:"one"},async()=>{},{list:async()=>[{...row,caseId:id}]});
 await assert.rejects(other.list(c,null,20),/Invalid draft picker response/);
});
test("Session change discards list and prevents another request",async()=>{
 let active=true,calls=0;
 const repo=createCaseDraftPickerRepository({owner:provider,session:"one"},async()=>{if(!active)throw Error("Session changed");},{list:async()=>{calls++;active=false;return [row];}});
 await assert.rejects(repo.list(c,null,20),/Session changed/);
 await assert.rejects(repo.list(c,null,20),/Session changed/);assert.equal(calls,1);
});
test("Both entry points share explicit selection and existing editor, with no automatic writes",()=>{
 const workspace=readFileSync("src/components/QuoteRequestsWorkspace.tsx","utf8"),inbox=readFileSync("src/components/ServiceCaseInbox.tsx","utf8"),picker=readFileSync("src/components/CaseDraftPicker.tsx","utf8");
 assert.ok(workspace.includes("editorAccess={editorAccess}"));
 assert.ok(inbox.includes('role==="recipient"'));
 assert.ok(inbox.includes('<CaseDraftPicker access={editorAccess}'));
 assert.ok(picker.includes("access.drafts.list(caseRecord,cursor,PAGE_SIZE)"));
 assert.ok(picker.includes("if(currentSelection)return <CaseQuoteEditor"));
 assert.ok(picker.includes("return ()=>{active=false;}"));
 assert.doesNotMatch(picker,/\.save\(|\.send\(|AsyncStorage|fetch\(/);
});

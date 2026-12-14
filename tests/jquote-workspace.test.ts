import test from "node:test";
import assert from "node:assert/strict";
import {createJQuoteWorkspace,type JQuoteTransport} from "../src/lib/jquote-workspace.ts";
import {prepareQuoteVersion,type QuoteVersion} from "../src/lib/quote-version.ts";
import type {StoredQuoteDraft} from "../src/lib/quote-draft.ts";
import type {ServiceCase} from "../src/lib/service-case.ts";
const provider="11111111-1111-4111-8111-111111111111",client="22222222-2222-4222-8222-222222222222",caseId="33333333-3333-4333-8333-333333333333",draftId="44444444-4444-4444-8444-444444444444",versionId="55555555-5555-4555-8555-555555555555",op="66666666-6666-4666-8666-666666666666",opSave="77777777-7777-4777-8777-777777777777",opSend="88888888-8888-4888-8888-888888888888",opDecision="99999999-9999-4999-8999-999999999999";
const now="2026-12-14T12:00:00Z",expiry="2026-12-21T12:00:00Z";
function fixture(){
 let c:ServiceCase={id:caseId,revision:2,requesterId:client,request:{recipientId:provider,kind:"repair",source:"panel",description:"Motor",area:"",availability:""},status:"review",createdAt:now,updatedAt:now};
 let draft:StoredQuoteDraft|null=null,version:QuoteVersion|null=null;
 const calls:string[]=[];
 const unavailable=async()=>{throw Error("Unexpected transport");};
 function transport(owner:string,session:string):JQuoteTransport{
  const isProvider=()=>{if(owner!==provider)throw Error("Private draft");};
  return {
   scope:{owner,session},
   cases:{create:unavailable,transition:unavailable,list:unavailable,read:async id=>{calls.push("case");return id===caseId?c:null;}},
   drafts:{read:async id=>{isProvider();calls.push("draft");return id===draftId?draft:null;},save:async command=>{isProvider();calls.push("create");assert.equal(command.kind,"create");draft={id:draftId,revision:1,draft:command.draft};return draft;}},
   library:{read:unavailable,list:unavailable,save:unavailable,remove:unavailable},
   picker:{list:async id=>{isProvider();calls.push("picker");assert.equal(id,caseId);return draft?[{id:draft.id,caseId,revision:draft.revision,updatedAt:now,binding:draft.draft.caseId===null?"unbound":"case"}]:[];}},
   bound:{save:async command=>{isProvider();calls.push("bound");assert.equal(command.expectedCaseRevision,c.revision);assert.equal(command.expectedDraftRevision,draft?.revision);draft={id:draftId,revision:command.expectedDraftRevision+1,draft:command.draft};return draft;}},
   history:{list:async()=>{calls.push("history");if(!version)return [];const {customer:_,...summary}=version;return [summary];},read:async(id,vid)=>{calls.push("version");return id===caseId&&vid===versionId?version:null;}},
   versions:{
    send:async command=>{isProvider();calls.push("send");assert.ok(draft);const result=prepareQuoteVersion({command,storedDraft:draft,caseRecord:c,actorId:owner,latestVersion:0,serverNow:now});assert.ok(result);version={id:versionId,caseId,version:result.version,status:"sent",sentAt:now,expiresAt:expiry,decidedAt:null,customer:result.customer};c={...c,revision:c.revision+1,status:"sent"};return version;},
    decide:async command=>{calls.push("decide");assert.equal(owner,client);assert.ok(version);assert.equal(command.expectedCaseRevision,c.revision);assert.equal(command.versionId,version.id);version={...version,status:command.decision==="accept"?"accepted":"rejected",decidedAt:now};c={...c,revision:c.revision+1,status:version.status==="accepted"?"accepted":"rejected"};return version;}
   }
  };
 }
 return {transport,calls,case:()=>c};
}
test("No transport preserves preview; composition performs no startup reads or writes",()=>{
 const f=fixture(),scope={owner:provider,session:"p"};
 assert.equal(createJQuoteWorkspace(scope,async()=>{},null,()=>op),null);
 const workspace=createJQuoteWorkspace(scope,async()=>{},f.transport(provider,"p"),()=>op);
 assert.ok(workspace);assert.equal(workspace.requests.editorAccess.catalogRepository,workspace.library);
 assert.deepEqual(f.calls,[]);
});
test("Shared workspace connects private create, open, save, version send and customer decision",async()=>{
 const f=fixture(),p={owner:provider,session:"p"},customer={owner:client,session:"c"};
 const verify=async()=>{};
 const a=createJQuoteWorkspace(p,verify,f.transport(provider,"p"),()=>op)!;
 const b=createJQuoteWorkspace(customer,verify,f.transport(client,"c"),()=>opDecision)!;
 const {editorAccess,quoteHistory}=a.requests;
 const created=await editorAccess.creation.create(caseId,op);
 assert.equal(created.id,draftId);assert.equal(created.draft.caseId,null);
 const list=await editorAccess.drafts.list(f.case(),null,20);
 assert.equal(list.items[0].id,draftId);
 const opened=await editorAccess.flow.open(caseId,draftId);
 const saved=await editorAccess.flow.save(opened,{...opened.draft,lines:[{id:1,description:"Motor",quantity:"1",unit:"unidad",price:"300",showPrice:false}]},opSave);
 const review=await editorAccess.flow.review(saved,opSend,expiry,now);
 const sent=await editorAccess.flow.send(review);
 assert.equal(sent.customer.total,"USD 300.00");assert.equal("unitPrice" in sent.customer.lines[0],false);
 assert.equal((await quoteHistory.list(caseId,null,1)).items[0].id,versionId);
 const delivered=await b.requests.quoteHistory.read(caseId,versionId);
 assert.ok(delivered);
 const accepted=await b.requests.decisionAccess.flow.decide(delivered,"accept",opDecision,now);
 assert.equal(accepted.status,"accepted");assert.deepEqual(accepted.customer,sent.customer);
 assert.equal(f.case().status,"accepted");
 assert.equal(f.calls.filter(x=>x==="create").length,1);
 assert.equal(f.calls.filter(x=>x==="send").length,1);
 assert.equal(f.calls.filter(x=>x==="decide").length,1);
});
test("Mismatched session rejects composition; revoked session rejects operations without transport",async()=>{
 const f=fixture(),scope={owner:provider,session:"p"};
 assert.throws(()=>createJQuoteWorkspace(scope,async()=>{},f.transport(client,"c"),()=>op),/session mismatch/);
 let active=true;
 const workspace=createJQuoteWorkspace(scope,async()=>{if(!active)throw Error("Session changed");},f.transport(provider,"p"),()=>op)!;
 active=false;
 await assert.rejects(workspace.requests.editorAccess.creation.create(caseId,op),/Session changed/);
 await assert.rejects(workspace.requests.quoteHistory.list(caseId,null,1),/Session changed/);
 assert.deepEqual(f.calls,[]);
});
test("Client cannot create or open private provider drafts through the shared composition",async()=>{
 const f=fixture(),scope={owner:client,session:"c"};
 const workspace=createJQuoteWorkspace(scope,async()=>{},f.transport(client,"c"),()=>op)!;
 await assert.rejects(workspace.requests.editorAccess.creation.create(caseId,op));
 await assert.rejects(workspace.requests.editorAccess.flow.open(caseId,draftId));
 assert.deepEqual(f.calls,["case","case"]);
});

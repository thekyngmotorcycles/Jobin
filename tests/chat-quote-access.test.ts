import assert from "node:assert/strict";
import test from "node:test";
import {isChatQuoteCase,loadChatQuotePage} from "../src/lib/chat-quote-access.ts";
import {summarizeCase,type ServiceCase,type ServiceCaseRepository} from "../src/lib/service-case.ts";

const client="11111111-1111-4111-8111-111111111111",professional="22222222-2222-4222-8222-222222222222",
 other="33333333-3333-4333-8333-333333333333";
const linked:ServiceCase={id:"44444444-4444-4444-8444-444444444444",revision:3,requesterId:client,status:"sent",
 createdAt:"2026-12-18T12:00:00Z",updatedAt:"2026-12-18T13:00:00Z",
 request:{recipientId:professional,kind:"replacement",source:"inbox",description:"Caso sintético",area:"",availability:""}};
const unrelated:ServiceCase={...linked,id:"55555555-5555-4555-8555-555555555555",request:{...linked.request,recipientId:other}};
test("chat quote access selects the same exact case for both verified participants",()=>{
 const sent=summarizeCase(linked,professional)!,received=summarizeCase(linked,client)!;
 assert.equal(isChatQuoteCase(linked,sent,professional,client),true);
 assert.equal(isChatQuoteCase(linked,received,client,professional),true);
 assert.equal(isChatQuoteCase(linked,received,other,professional),false);
 assert.equal(isChatQuoteCase(linked,received,client,other),false);
 assert.equal(isChatQuoteCase(linked,sent,client,professional),false);
 assert.equal(isChatQuoteCase(unrelated,received,client,professional),false);
 assert.equal(isChatQuoteCase(null,received,client,professional),false);
});

test("chat lookup filters by exact counterparty, preserving pagination without reads per row",async()=>{
 const seen:unknown[][]=[];
 const repository:ServiceCaseRepository={
  create:async()=>{throw Error("unexpected write");},transition:async()=>{throw Error("unexpected write");},
  read:async()=>{throw Error("unexpected read");},
  list:async(...args)=>{seen.push(args);return args[1]===null
   ?{items:[summarizeCase(unrelated,client)!],nextCursor:unrelated.id}
   :{items:[summarizeCase(linked,client)!],nextCursor:null};}
 };
 const first=await loadChatQuotePage(repository,professional,null);
 assert.deepEqual(first,{items:[],nextCursor:unrelated.id});
 const next=await loadChatQuotePage(repository,professional,first.nextCursor);
 assert.deepEqual(next,{items:[summarizeCase(linked,client)!],nextCursor:null});
 assert.deepEqual(seen,[["all",null,20],["all",unrelated.id,20]]);
});

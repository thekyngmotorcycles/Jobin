import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {parseClientQuoteOverview} from "../src/lib/jquote-client-overview.ts";
import {createServiceCaseRepository} from "../src/lib/service-case-repository.ts";
const owner="11111111-1111-4111-8111-111111111111",other="22222222-2222-4222-8222-222222222222";
const row={id:"33333333-3333-4333-8333-333333333333",revision:3,status:"accepted",kind:"repair",role:"requester",counterpartyId:other,createdAt:"2026-12-12T10:00:00Z",updatedAt:"2026-12-12T11:00:00Z"};
test("Global server counts are not computed from the five recent cases",()=>{
 const data={requested:100,quoted:60,pending:35,accepted:25,rejected:10,recent:[row]};
 assert.equal(parseClientQuoteOverview(data,owner).requested,100);
 for(const bad of [{...data,quoted:101},{...data,recent:[{...row,role:"recipient"}]},{...data,recent:[row,row]},{...data,accepted:90}]){
  assert.throws(()=>parseClientQuoteOverview(bad,owner),/Resumen no válido/);
 }
});
test("Directional case page fails closed if the server returns another role",async()=>{
 const repo=createServiceCaseRepository({owner,session:"test"},async()=>{},{
  create:async()=>null,read:async()=>null,transition:async()=>null,
  list:async(_filter,_cursor,_limit,role)=>{assert.equal(role,"recipient");return [row];}
 });
 await assert.rejects(repo.list("all",null,20,"recipient"),/Invalid service case response/);
});
test("Reception reads on entry and uses Profile switch; client action only appears in sent context",()=>{
 const screen=readFileSync("src/components/QuoteRequestsWorkspace.tsx","utf8");
 const wallet=readFileSync("src/components/WalletAvailabilitySetting.tsx","utf8");
 const switchSource=readFileSync("src/components/ProfilePreferenceSwitch.tsx","utf8");
 assert.match(screen,/void receive\(\)\.then/);
 assert.match(screen,/direction==="recipient"&&<ReceivingControl/);
 assert.match(screen,/direction==="requester"&&<Button title="Solicitar presupuesto"/);
 assert.match(screen,/<ProfileSegmentedSelector<CaseRole>/);
 assert.match(screen,/<ProfilePreferenceSwitch/);
 assert.match(wallet,/<ProfilePreferenceSwitch/);
 assert.match(switchSource,/<Switch \{\.\.\.props\}\/>/);
 const hub=readFileSync("src/components/ClientRequestHub.tsx","utf8");
 assert.match(hub,/myContacts\(scope\)/);
 assert.match(hub,/row.direction==="accepted"/);
 assert.match(hub,/findProfessionals\(/);
 assert.match(hub,/Platform.OS==="web"&&width>=720/);
});

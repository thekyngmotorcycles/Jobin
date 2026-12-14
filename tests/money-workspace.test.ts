import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {moneyAccount,isMoneyModule,MONEY_UNAVAILABLE,MONEY_NAVIGATION,MONEY_MODULES} from "../src/lib/money-workspace.ts";
import {allowedPanelModule,type PanelIdentity} from "../src/lib/panel-workspace.ts";
const scope={owner:"a",session:"s"};
const personal:PanelIdentity={card:{id:"a",accountType:"personal"},organization:null,reviewer:false};
const company:PanelIdentity={card:{id:"a",accountType:"company"},organization:{profile_id:"a"},reviewer:false};
test("Money scope derives from verified identity and session, not route parameters",()=>{
 assert.equal(moneyAccount(personal,scope),"personal");
 assert.equal(moneyAccount(company,scope),"company");
 assert.equal(moneyAccount(company,{owner:"b",session:"s"}),null);
 assert.equal(moneyAccount(personal,{owner:"a",session:""}),null);
 assert.equal(moneyAccount(company,null),null);
 assert.equal(moneyAccount({...company,organization:{profile_id:"b"}},scope),null);
 assert.equal(moneyAccount({...company,organization:null},scope),null);
 assert.equal(moneyAccount({...personal,organization:{profile_id:"a"}},scope),"personal");
 for(const id of MONEY_MODULES){
  assert.equal(isMoneyModule(id),true);
  assert.ok(allowedPanelModule(personal,scope,id));
  assert.ok(allowedPanelModule(company,scope,id));
  assert.equal(allowedPanelModule(company,{owner:"b",session:"s"},id),null);
 }
 assert.equal(isMoneyModule("statistics"),false);
 assert.equal(isMoneyModule(["income"]),false);
 assert.equal(isMoneyModule("unknown"),false);
});
test("Unintegrated monetary values are unknown; navigation reuses existing Panel routes",()=>{
 assert.ok(Object.values(MONEY_UNAVAILABLE).every(v=>v===null));
 for(const item of MONEY_NAVIGATION)assert.ok(allowedPanelModule(personal,scope,item.id));
 assert.deepEqual(MONEY_NAVIGATION.map(item=>item.id),["gifts","agreements","statistics"]);
});
test("Money surfaces are read-only, scoped, and mounted only when focused",()=>{
 const ui=readFileSync("src/components/MoneyWorkspace.tsx","utf8");
 const screen=readFileSync("src/app/panel-module.tsx","utf8");
 assert.ok(screen.indexOf("if(!item||!workspace.scope)")<screen.indexOf("<MoneyWorkspace"));
 assert.ok(screen.includes("account={moneyAccount(workspace.data,scope)}"));
 assert.ok(screen.includes('key={scope.owner+":"+scope.session+":"+item.id}'));
 assert.ok(ui.includes("if(!focused)return null"));
 assert.ok(ui.includes("if(!account)return"));
 assert.ok(ui.includes('title="Retirar" disabled'));
 assert.ok(ui.includes('title="Solicitar retiro" disabled'));
 assert.ok(ui.includes('title="Métodos de retiro" icon="card-outline" disabled'));
 assert.doesNotMatch(ui,/supabase|AsyncStorage|expo-iap|fetch\(|\.subscribe\(|\.insert\(|\.upsert\(|requestPurchase/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {parseConfirmedPanel,sharedPanelModules,panelResponseStillCurrent} from "../src/lib/universal-panel-model.ts";
import type {WorkspaceContext} from "../src/lib/workspace-context.ts";
const id="d1111111-1111-4111-8111-111111111111",other="d2222222-2222-4222-8222-222222222222";
const identity={owner:"human",session:"session"};
const context:WorkspaceContext={identity,space:{kind:"shared",id}};
const value={actorId:identity.owner,kind:"shared",spaceId:id,name:"Company",accountType:"personal",membership:{id,name:"Company",kind:"business",role:"sales",state:"active",revision:1},reviewer:false};
test("Panel validates selected business, human session and active membership",()=>{
 const panel=parseConfirmedPanel(value,context)!;
 assert.ok(panel);
 assert.equal(parseConfirmedPanel({...value,spaceId:other},context),null);
 assert.equal(parseConfirmedPanel({...value,membership:{...value.membership,state:"invited"}},context),null);
 assert.equal(parseConfirmedPanel({...value,reviewer:true},context),null);
 assert.equal(panelResponseStillCurrent(context,{identity,space:{kind:"shared",id:other}}),false);
 assert.equal(panelResponseStillCurrent(context,{identity:{...identity,session:"new"},space:{kind:"shared",id}}),false);
});
test("shared Panel uses existing module identifiers without opening unscoped legacy routes",()=>{
 const modules=sharedPanelModules(parseConfirmedPanel(value,context)!);
 assert.ok(modules.some(x=>x.id==="quotes"));
 assert.ok(!modules.some(x=>x.id==="content"||x.id==="credentials"));
 assert.ok(modules.every(x=>x.ready===false));
});

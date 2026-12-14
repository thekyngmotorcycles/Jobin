import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {QUOTE_MENU,quoteDestination} from "../src/lib/quote-navigation.ts";
test("Quote navigation has one private menu with six visual destinations",()=>{
 assert.deepEqual(QUOTE_MENU.map(entry=>entry.id),["requests","quotes","catalog","published","ai","new"]);
 for(const entry of QUOTE_MENU)assert.equal(quoteDestination(entry.id),entry);
 for(const invalid of [null,undefined,"",["catalog"],"other","__proto__","../services"])assert.equal(quoteDestination(invalid),null);
});
test("Quote subpages remain inside the verified Panel, with honest preparation states",()=>{
 const src=readFileSync("src/app/panel-module.tsx","utf8");
 assert.ok(src.indexOf("if(!item||!workspace.scope)")<src.indexOf('item.id==="quotes"?<QuoteWorkspace'));
 assert.ok(src.includes('module:"quotes",quote:id'));
 assert.ok(src.includes('key={scope.owner+":"+scope.session} destination={quote}'));
 assert.ok(src.includes('title="En preparación" message={selected.description}'));
 assert.ok(src.includes("Todavía no se crean ni envían presupuestos."));
 assert.ok(src.includes("SettingsMenuRow"));
});

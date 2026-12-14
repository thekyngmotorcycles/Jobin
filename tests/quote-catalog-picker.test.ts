import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {loadQuoteCatalogPicker,loadQuoteCatalogModule,selectQuoteCatalogEntry} from "../src/lib/quote-catalog-picker.ts";
import type {PrivateQuoteLibraryRepository,CatalogModuleSummary} from "../src/lib/quote-library.ts";
import type {CatalogModule} from "../src/lib/adaptive-catalog.ts";
import {quoteLineAmount} from "../src/lib/manual-quote.ts";
const module:CatalogModule={id:1,name:"Equipment",fields:["price","internal"],archived:false,entries:[{id:2,name:"Motor",values:{price:"350",internal:"PRIVATE"},mode:"fixed",currency:"USD",visibility:"private",humanReview:false,showQuotePrice:true}]};
const summary=(id:number,archived=false):CatalogModuleSummary=>({id,name:"Module "+id,fields:["price"],archived,entryCount:1,revision:1});
const repository=(enabled:boolean,calls:string[]):PrivateQuoteLibraryRepository=>({
 readSettings:async()=>{calls.push("settings");return {revision:1,value:{enabled,rules:"private",moduleOrder:[3,1]}};},
 listModules:async(cursor,limit)=>{calls.push("list");assert.equal(cursor,null);assert.equal(limit,32);return {items:[summary(1),summary(2,true),summary(3)],nextCursor:null};},
 readModule:async id=>{calls.push("detail:"+id);return id===1?{revision:1,value:module}:null;},
 listTemplates:async()=>{throw Error("Not needed");},readTemplate:async()=>{throw Error("Not needed");}
});
test("Open picker loads only settings and bounded metadata; no module detail fan-out",async()=>{
 const calls:string[]=[];const repo=repository(true,calls);
 const picker=await loadQuoteCatalogPicker(repo);
 assert.deepEqual(picker.modules.map(x=>x.id),[3,1]);assert.deepEqual(calls,["settings","list"]);
 assert.equal((await loadQuoteCatalogModule(repo,1))?.id,1);assert.deepEqual(calls,["settings","list","detail:1"]);
});
test("Disabled catalog never requests module metadata",async()=>{
 const calls:string[]=[];assert.deepEqual(await loadQuoteCatalogPicker(repository(false,calls)),{enabled:false,modules:[]});assert.deepEqual(calls,["settings"]);
});
test("Selected entry opens a reviewable snapshot with blank quantity and no internal costs",()=>{
 const line=selectQuoteCatalogEntry(module,2,5,"unidad","USD")!;
 assert.deepEqual(line,{id:5,description:"Motor",quantity:"",unit:"unidad",price:"350",showPrice:true});
 assert.equal(quoteLineAmount(line),null);
 assert.equal(quoteLineAmount({...line,quantity:"2"}),70000);
 assert.equal(selectQuoteCatalogEntry(module,2,5,"hora","EUR")?.price,"");
 assert.equal(selectQuoteCatalogEntry({...module,archived:true},2,5,"unidad","USD"),null);
 assert.equal(selectQuoteCatalogEntry(module,99,5,"unidad","USD"),null);
});
test("Manual and assisted editor reuse the picker, review sheet and remain disabled without repository",()=>{
 const manual=readFileSync("src/components/ManualQuoteEditor.tsx","utf8"),smart=readFileSync("src/components/SmartQuoteWorkspace.tsx","utf8"),picker=readFileSync("src/components/QuoteCatalogPicker.tsx","utf8");
 assert.ok(manual.includes("catalogRepository?<QuoteCatalogPicker"));
 assert.ok(manual.includes("setCatalogOpen(false);setEditing(line)"));
 assert.ok(manual.includes("disabled={amount===null}"));
 assert.ok(smart.includes("catalogRepository={catalogRepository}"));
 assert.ok(picker.includes("setUnit(null)"));
 assert.doesNotMatch(manual+picker,/requireSupabase|AsyncStorage|fetch\(/);
});

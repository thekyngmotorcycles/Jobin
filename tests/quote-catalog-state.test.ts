import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createPrivateCatalog,setPrivateCatalogEnabled,savePrivateCatalogModule,savePrivateCatalogEntry,nextCatalogId,prepareCatalogQuoteLine} from "../src/lib/quote-library.ts";
import type {CatalogModule,CatalogEntry} from "../src/lib/adaptive-catalog.ts";
const module=():CatalogModule=>({id:4,name:"Equipo",archived:false,fields:["price","internal"],entries:[]});
const entry=():CatalogEntry=>({id:8,name:"Motor",values:{price:"350",internal:"coste privado"},mode:"fixed",currency:"USD",visibility:"private",humanReview:false});
const initial=()=>savePrivateCatalogEntry(savePrivateCatalogModule(setPrivateCatalogEnabled(createPrivateCatalog(),true),module()),4,entry());
test("Disabling catalog preserves content, rules and IDs without exposing a quote selection",()=>{
 const original={...initial(),rules:"private"};
 const disabled=setPrivateCatalogEnabled(original,false);
 assert.equal(disabled.modules,original.modules);assert.equal(disabled.rules,"private");
 assert.equal(prepareCatalogQuoteLine(disabled,4,8,9,"unidad","USD"),null);
 assert.deepEqual(setPrivateCatalogEnabled(disabled,true),original);
 assert.equal(nextCatalogId(disabled.modules),9);
});
test("Module edits preserve latest entries and hidden values, including archive and rename",()=>{
 const c=initial();
 const changed=savePrivateCatalogModule(c,{...module(),name:"Renamed",fields:[],archived:true});
 assert.equal(changed.modules[0].entries,c.modules[0].entries);
 assert.equal(changed.modules[0].entries[0].values.internal,"coste privado");
 assert.equal(changed.modules[0].id,4);assert.equal(changed.modules[0].archived,true);
 assert.equal(savePrivateCatalogEntry(changed,4,entry()),changed);
});
test("Entry saves are scoped to the selected active module and retain other modules by reference",()=>{
 const c=savePrivateCatalogModule(initial(),{...module(),id:10});
 const changed=savePrivateCatalogEntry(c,4,{...entry(),name:"Renamed"});
 assert.equal(changed.modules[1],c.modules[1]);assert.equal(changed.modules[0].entries[0].id,8);
 assert.equal(changed.modules[0].entries[0].name,"Renamed");assert.equal(c.modules[0].entries[0].name,"Motor");
 assert.equal(savePrivateCatalogEntry(c,999,entry()),c);
 assert.equal(savePrivateCatalogEntry(c,4,{...entry(),values:{price:"bad"}}),c);
 assert.equal(savePrivateCatalogModule(c,{...module(),name:""}),c);
});
test("Catalog screen uses the shared model without new data reads or deleting contents on pause",()=>{
 const src=readFileSync("src/components/AdaptiveCatalog.tsx","utf8");
 assert.ok(src.includes("useJQuoteCatalog(repository)"));
 const state=readFileSync("src/components/useJQuoteCatalog.ts","utf8");
 assert.ok(state.includes("useState(createPrivateCatalog)"));
 assert.ok(state.includes("if(!repository||lock.current)return;"));
 assert.ok(src.includes("savePrivateCatalogModule(old,module)"));
 assert.ok(src.includes("savePrivateCatalogEntry(old,module.id,entry)"));
 assert.ok(src.includes("setPrivateCatalogEnabled(old,value)"));
 assert.doesNotMatch(src,/setEnabled\(false\);setModules\(\[\]\)/);
 assert.doesNotMatch(src,/requireSupabase|AsyncStorage|fetch\(/);
});

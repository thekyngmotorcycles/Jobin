import test from "node:test";
import assert from "node:assert/strict";
import {parsePrivateCatalog,parsePrivateTemplate,parseQuoteLibrary,prepareCatalogQuoteLine,type PrivateCatalog} from "../src/lib/quote-library.ts";
import {MAX_MODULES,MAX_ENTRIES} from "../src/lib/adaptive-catalog.ts";
import {MAX_TEMPLATES,suggestedQuoteTemplates} from "../src/lib/quote-templates.ts";
import {quoteTotals} from "../src/lib/manual-quote.ts";
const catalog=():PrivateCatalog=>({enabled:true,rules:"private rules",modules:[{id:1,name:"Equipos",fields:["description","price"],archived:false,entries:[{id:2,name:"Motor",values:{price:"350",internal:"PRIVATE COST",description:"Details"},mode:"fixed",currency:"USD",visibility:"private",humanReview:false,showQuotePrice:true,showPublicPrice:false}]}]});
const template=()=>suggestedQuoteTemplates("climate")[0];
test("Private catalog retains hidden values, normalizes preferences and strips untrusted fields",()=>{
 const original=catalog();
 const raw={...original,owner:"other",modules:[{...original.modules[0],owner:"other",entries:[{...original.modules[0].entries[0],total:1}]}]};
 const parsed=parsePrivateCatalog(raw)!;
 assert.ok(parsed);assert.ok(!("owner" in parsed));assert.ok(!("owner" in parsed.modules[0]));assert.ok(!("total" in parsed.modules[0].entries[0]));
 assert.equal(parsed.modules[0].entries[0].values.internal,"PRIVATE COST");
 assert.equal(parsed.modules[0].entries[0].showQuotePrice,true);assert.equal(parsed.modules[0].entries[0].showPublicPrice,false);
 original.modules[0].entries[0].values.internal="changed";assert.equal(parsed.modules[0].entries[0].values.internal,"PRIVATE COST");
});
test("Catalog rejects malformed, duplicate and oversized structures",()=>{
 const c=catalog(),m=c.modules[0],e=m.entries[0];
 for(const bad of [{...c,enabled:"true"},{...c,rules:"x".repeat(1001)},{...c,modules:[m,m]},{...c,modules:Array.from({length:MAX_MODULES+1},(_,i)=>({...m,id:i+1}))},{...c,modules:[{...m,fields:["price","price"]}]},{...c,modules:[{...m,entries:[e,e]}]},{...c,modules:[{...m,entries:Array.from({length:MAX_ENTRIES+1},(_,i)=>({...e,id:i+1}))}]},{...c,modules:[{...m,entries:[{...e,values:{unknown:"bad"}}]}]}])assert.equal(parsePrivateCatalog(bad),null);
});
test("Template validation preserves approved shape and never invents quantities or prices",()=>{
 const t=template();const parsed=parsePrivateTemplate({...t,owner:"other",items:t.items.map(i=>({...i,price:"10",quantity:"2"}))})!;
 assert.ok(parsed);assert.ok(!("owner" in parsed));assert.ok(parsed.items.every(i=>!("price" in i)&&!("quantity" in i)&&i.showPrice===false));
 assert.equal(parsePrivateTemplate({...t,warranty:"true"}),null);
 assert.equal(parsePrivateTemplate({...t,items:[{label:"x",unit:"other"}]}),null);
 const library=parseQuoteLibrary({catalog:catalog(),templates:[t]})!;
 assert.equal(library.templates.length,1);
 assert.equal(parseQuoteLibrary({catalog:catalog(),templates:[t,t]}),null);
 assert.equal(parseQuoteLibrary({catalog:catalog(),templates:Array.from({length:MAX_TEMPLATES+1},(_,i)=>({...t,id:"t-"+i}))}),null);
});
test("Catalog entry selection uses only the explicit quote preference, not public or internal data",()=>{
 const c=catalog();const line=prepareCatalogQuoteLine(c,1,2,3,"unidad","USD")!;
 assert.deepEqual(line,{id:3,description:"Motor",quantity:"",unit:"unidad",price:"350",showPrice:true});
 assert.equal(quoteTotals([line],"0","0"),null);
 c.modules[0].entries[0].showQuotePrice=false;c.modules[0].entries[0].showPublicPrice=true;
 assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","USD")?.showPrice,false);
});
test("Only reviewed fixed same-currency prices may be suggested; other prices stay pending",()=>{
 const c=catalog(),entry=c.modules[0].entries[0];
 assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","EUR")?.price,"");
 for(const mode of ["hour","free","commission","custom"] as const){entry.mode=mode;assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","USD")?.price,"");}
 entry.mode="fixed";entry.humanReview=true;
 assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","USD")?.price,"");
 entry.humanReview=false;entry.values.price="bad";
 assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","USD")?.price,"");
 c.modules[0].archived=true;
 assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","USD"),null);
 c.modules[0].archived=false;c.enabled=false;
 assert.equal(prepareCatalogQuoteLine(c,1,2,3,"unidad","USD"),null);
});

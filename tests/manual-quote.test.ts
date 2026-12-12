import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {QUOTE_MAX_LINES,quoteQuantity,quotePrice,quotePercent,quoteLineAmount,quoteTotals,type QuoteLine} from "../src/lib/manual-quote.ts";
const line=(price:string,quantity="1"):QuoteLine=>({id:1,description:"Motor",quantity,unit:"unidad",price});
test("Manual quote preview calculates exact minor units and explicit rounding",()=>{
 assert.deepEqual(quoteTotals([line("350"),line("150")],"10","10"),{subtotal:50000,discount:5000,tax:4500,total:49500});
 assert.equal(quoteLineAmount(line("0,01","0,5")),1);
 assert.equal(quoteLineAmount(line("0.01","0.499")),0);
 assert.deepEqual(quoteTotals([line("0.05")],"10","10"),{subtotal:5,discount:1,tax:0,total:4});
 assert.deepEqual(quoteTotals([line("100")],"100","100"),{subtotal:10000,discount:10000,tax:0,total:0});
});
test("Invalid, missing and excessive values cannot silently become zero",()=>{
 for(const value of [""," ","NaN","Infinity","-1","1e3","1,000.00","1.234","100000.01"])assert.equal(quotePrice(value),null);
 for(const value of ["","0","-1","1.0001","1000.001"])assert.equal(quoteQuantity(value),null);
 for(const value of ["","101","-1","0.001"])assert.equal(quotePercent(value),null);
 assert.equal(quoteTotals([line("bad")],"0","0"),null);
 assert.equal(quoteTotals([line("2")],"","0"),null);
 assert.equal(quoteTotals(Array.from({length:QUOTE_MAX_LINES+1},()=>line("1")),"0","0"),null);
 assert.equal(quoteTotals(Array.from({length:QUOTE_MAX_LINES},()=>line("100000","1000")),"0","100")?.total,1000000000000);
});
test("Manual quote preview stays in verified private Panel, never sends or stores",()=>{
 const panel=readFileSync("src/app/panel-module.tsx","utf8");
 const editor=readFileSync("src/components/ManualQuoteEditor.tsx","utf8");
 assert.ok(panel.indexOf("if(!item||!workspace.scope)")<panel.indexOf('item.id==="quotes"?<QuoteWorkspace'));
 assert.match(panel,/selected.id==="new"\?<ManualQuoteEditor\/>/);
 assert.match(panel,/key=\{scope.owner\+":"\+scope.session\} destination=\{quote\}/);
 assert.match(editor,/return focused\?<ManualQuotePreview \{\.\.\.props\}\/>:null/);
 assert.match(editor,/title="Enviar presupuesto · En preparación" disabled/);
 assert.match(editor,/No se consultan clientes reales/);
 assert.doesNotMatch(editor,/requireSupabase|AsyncStorage|fetch\(|sendContactRequest/);
});

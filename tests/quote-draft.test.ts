import assert from "node:assert/strict";
import test from "node:test";
import {parseQuoteDraft,parseSaveQuoteDraft,reviewQuoteDraft,type QuoteDraft} from "../src/lib/quote-draft.ts";
import {quoteTotals,QUOTE_MAX_LINES} from "../src/lib/manual-quote.ts";
const recipient="11111111-1111-4111-8111-111111111111",operationId="22222222-2222-4222-8222-222222222222",id="33333333-3333-4333-8333-333333333333";
const draft=():QuoteDraft=>({recipientId:recipient,caseId:null,currency:"USD",lines:[{id:1,description:"Motor",quantity:"1",unit:"unidad",price:"350"},{id:2,description:"Instalación",quantity:"1",unit:"servicio",price:"150",showPrice:true}],discount:"10",tax:"10",warranty:"",conditions:"",validity:"",warrantyPending:false,conditionsPending:false});
test("Private drafts preserve unfinished data without silently inventing prices or recipients",()=>{
 const d=draft();d.recipientId=null;d.lines[0].price="";d.lines[0].quantity="";
 const parsed=parseQuoteDraft(d)!;
 assert.equal(parsed.lines[0].price,"");assert.equal(parsed.lines[0].quantity,"");assert.equal(parsed.recipientId,null);
 assert.equal(reviewQuoteDraft(parsed),null);
 assert.ok(parseSaveQuoteDraft({kind:"create",operationId,draft:d}));
});
test("Review reuses the existing arithmetic and customer disclosure; private fields are stripped",()=>{
 const d=draft();
 const raw={...d,owner:"other",total:1,lines:[{...d.lines[0],cost:"SECRET",provider:"SECRET",amount:1},d.lines[1]]};
 const parsed=parseQuoteDraft(raw)!;
 assert.equal(parsed.lines[0].showPrice,false);assert.ok(!("owner" in parsed));assert.ok(!("cost" in parsed.lines[0]));
 const review=reviewQuoteDraft(raw)!;
 assert.deepEqual(review.totals,quoteTotals(d.lines,d.discount,d.tax));
 assert.equal(review.customer.total,"USD 495.00");
 assert.ok(!("unitPrice" in review.customer.lines[0]));assert.ok(!("amount" in review.customer.lines[0]));
 assert.ok(!("breakdown" in review.customer));assert.equal(review.customer.lines[1].amount,"USD 150.00");
 assert.ok(!JSON.stringify(review.customer).includes("SECRET"));
 d.lines[0].price="0";assert.equal(parsed.lines[0].price,"350");
});
test("Incomplete or invalid reviews fail closed",()=>{
 const d=draft();
 for(const change of [{recipientId:null},{discount:""},{tax:"101"},{warrantyPending:true},{conditionsPending:true},{lines:[]}])assert.equal(reviewQuoteDraft({...d,...change}),null);
 for(const price of ["","NaN","-1","1e3","100000.01"])assert.equal(reviewQuoteDraft({...d,lines:[{...d.lines[0],price}]}),null);
 assert.ok(reviewQuoteDraft({...d,warrantyPending:true,warranty:"12 meses"}));
});
test("Runtime boundary rejects malformed values, duplicate IDs and unapproved units",()=>{
 const d=draft();
 for(const change of [{recipientId:"name"},{caseId:"bad"},{currency:"BTC"},{warrantyPending:"false"},{conditions:null},{lines:undefined},{lines:Array.from({length:QUOTE_MAX_LINES+1},(_,i)=>({...d.lines[0],id:i+1}))},{lines:[d.lines[0],d.lines[0]]},{lines:[{...d.lines[0],id:NaN}]},{lines:[{...d.lines[0],unit:"other"}]},{lines:[{...d.lines[0],showPrice:"true"}]}])assert.equal(parseQuoteDraft({...d,...change}),null);
});
test("Write contract requires an operation ID and explicit revision on updates",()=>{
 const d=draft();
 assert.equal(parseSaveQuoteDraft({kind:"create",operationId:"",draft:d}),null);
 for(const revision of [undefined,0,-1,1.5,Number.MAX_SAFE_INTEGER,"1"])assert.equal(parseSaveQuoteDraft({kind:"update",operationId,id,expectedRevision:revision,draft:d}),null);
 assert.deepEqual(parseSaveQuoteDraft({kind:"update",operationId,id,expectedRevision:3,draft:d,owner:"other"}),{kind:"update",operationId,id,expectedRevision:3,draft:parseQuoteDraft(d)});
 assert.equal(parseSaveQuoteDraft({kind:"send",operationId,id,draft:d}),null);
});

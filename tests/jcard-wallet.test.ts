import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {walletCategory,walletGroups,walletResults,walletHighlights} from "../src/lib/jcard-wallet.ts";
import type {SavedJCard} from "../src/lib/saved-jcards";
const make=(id:string,values:Partial<SavedJCard>={}):SavedJCard=>({targetId:id,side:"business",title:"Empresa "+id,subtitle:"Climatización HVAC",favorite:false,savedAt:"2026-11-20",available:true,...values});
const a=make("a",{favorite:true}),b=make("b",{subtitle:"Electricidad",savedAt:"2026-11-25"}),c=make("c",{side:"personal",title:"Profesional",subtitle:"JCard personal"}),hidden=make("d",{available:false,title:"JCard no disponible",subtitle:"El propietario ocultó la tarjeta"});
const items=[a,b,c,hidden];
test("Wallet search is accent insensitive, matches multiple words and retains distinct faces",()=>{
 assert.deepEqual(walletResults(items,{query:"climatizacion empresa",category:"",filter:"all",order:"recent"}),[a]);
 const same=make("a",{side:"personal",subtitle:"JCard personal"});
 assert.equal(walletResults([a,same],{query:"",category:"",filter:"all",order:"recent"}).length,2);
});
test("Groups reflect real public categories only; hidden and personal cards remain distinguishable",()=>{
 assert.equal(walletCategory(c).key,"personal");assert.equal(walletCategory(hidden).key,"unavailable");
 assert.equal(walletGroups(items).reduce((n,g)=>n+g.count,0),4);
 assert.deepEqual(walletResults(items,{query:"",category:walletCategory(b).key,filter:"all",order:"recent"}),[b]);
 assert.deepEqual(walletResults(items,{query:"",category:"",filter:"favorites",order:"recent"}),[a]);
 assert.deepEqual(walletHighlights(items).map(x=>x.targetId),["a","b","c"]);
});
test("Wallet uses shared typography, horizontal real cards and scoped fresh reads without false usage labels",()=>{
 const s=readFileSync("src/components/SavedJCardsGallery.tsx","utf8");
 assert.ok(s.includes("useRoyalHiveTypography()"));assert.ok(s.includes("snapToInterval={cardWidth+8}"));
 assert.ok(s.includes("listSavedJCards(owner,scope)"));assert.ok(s.includes("await assertMessageScope(scope)"));
 assert.ok(s.includes("disabled={!item.available}"));assert.ok(s.includes("walletHighlights(items)"));
 assert.ok(!s.includes("Más utilizadas"));assert.ok(!s.includes("DEMO_SAVED_JCARDS"));
});

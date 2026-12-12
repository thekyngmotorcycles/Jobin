import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {createBusinessSessionMemory} from "../src/lib/business-session-memory.ts";
import {jshopMapPixel,jshopMapQuery,jshopProductPins,publicJShopMapPoint} from "../src/lib/jshop-product-map.ts";
import {jshopCatalogueRows,rememberJShopId} from "../src/lib/jshop-session-core.ts";
import type {JShopListing} from "../src/lib/jshop-model.ts";

const item=(id:string,overrides:Partial<JShopListing>={}):JShopListing=>({
 id,title:"Taladro "+id,description:"",category:"Herramientas",condition:"Usado",price:15,currency:"PEN",
 location:"Lima",locationLat:-12.04,locationLon:-77.04,photos:[],createdAt:1,updatedAt:1,
 sellerId:"seller",sellerName:"Tienda",sellerHandle:"tienda",status:"published",...overrides,
});
const area={city:"Lima",label:"Lima, Perú",lat:-12.04,lon:-77.04,zoom:12,radiusMiles:15};
const viewport={width:320,height:400,center:area,zoom:13};

test("A viewport query stays within the selected radius and skips distant panning",()=>{
 assert.ok(jshopMapQuery(area,viewport)!.radiusMiles!<area.radiusMiles);
 assert.deepEqual(jshopMapQuery(area,{...viewport,zoom:5}),area);
 assert.equal(jshopMapQuery(area,{...viewport,center:{lat:5,lon:10}}),null);
 assert.equal(jshopMapQuery(area,{...viewport,width:0}),null);
});

test("Markers reject precise, private, missing and invalid coordinates before projection",()=>{
 assert.deepEqual(publicJShopMapPoint(item("valid")),{lat:-12.04,lon:-77.04});
 const blocked:Partial<JShopListing>[]=[
  {locationLat:-12.04512},{locationLon:Infinity},{locationLat:null},{locationLon:-180.01},{locationLat:87},
  {status:"paused"},{status:"sold"},
 ];
 for(const [index,override] of blocked.entries())assert.equal(publicJShopMapPoint(item(String(index),override)),null);
 const pins=jshopProductPins([item("center"),item("same"),item("apart",{locationLon:-77.02}),item("hidden",{locationLon:-77.2}),
  item("precise",{locationLat:-12.041}),item("sold",{status:"sold"})],area,viewport);
 assert.deepEqual(pins.map(pin=>[pin.label,pin.items.map(entry=>entry.id)]),[
  ["2 artículos",["center","same"]],["PEN 15",["apart"]],
 ]);
 const far={...viewport,zoom:8};
 assert.deepEqual(jshopProductPins([item("out",{locationLon:-76.76})],area,far),[]);
 const wrapped=jshopMapPixel({lat:0,lon:-179.99},{...viewport,center:{lat:0,lon:179.99},zoom:10});
 assert.ok(wrapped.x>160&&wrapped.x<200);
});

test("Recent ads are ID-only, newest first, bounded, and never restored across A→B→A",()=>{
 const memory=createBusinessSessionMemory<readonly string[]>();
 const a={owner:"a",session:"a1"},b={owner:"b",session:"b1"};
 let seen:string[]=[];
 for(let i=0;i<51;i++)seen=rememberJShopId(seen,String(i));
 assert.equal(seen.length,50);assert.equal(seen[0],"50");assert.equal(seen.includes("0"),false);
 seen=rememberJShopId(seen,"20");
 assert.equal(seen[0],"20");assert.equal(new Set(seen).size,50);
 memory.write(a,seen);
 assert.equal(memory.read(b),null);
 assert.equal(memory.read(a),null);
 memory.write(a,seen);
 assert.equal(memory.read({...a,session:"a2"}),null);
 memory.clear();
 assert.equal(memory.read(a),null);
});

test("Grid defaults to two columns and the list keeps the same catalogue items",()=>{
 assert.deepEqual(jshopCatalogueRows([1,2,3,4,5],true),[[1,2],[3,4],[5]]);
 assert.deepEqual(jshopCatalogueRows([1,2,3],false),[[1],[2],[3]]);
 assert.deepEqual(jshopCatalogueRows([],true),[]);
 const home=readFileSync("src/app/jshop.tsx","utf8");
 const routes=[...home.matchAll(/\{title:"[^"]+",icon:"[^"]+",route:"([^"]+)"\}/g)].map(match=>match[1]);
 assert.deepEqual(routes,["/jshop/recent","/jshop/settings","/notifications","/jshop/guide"]);
 assert.match(home,/<FlatList/);
 assert.match(home,/scrollToOffset/);
 assert.match(home,/target<=available\|\|finished/);
 assert.match(home,/onContentSizeChange=.*restoreScroll/);
 assert.match(home,/request.current\?\.abort/);
 assert.doesNotMatch(home,/readJShopDrafts|JShopCategories|Artículos guardados/);
 const root=readFileSync("src/app/_layout.tsx","utf8");
 const signedIn=root.slice(root.indexOf('<Stack.Protected guard={phase==="signed-in"}>'),root.indexOf('<Stack.Protected guard={phase==="onboarding"}>'));
 assert.match(signedIn,/<Stack.Screen name="jshop\/map"/);
 assert.match(signedIn,/<Stack.Screen name="jshop\/recent"/);
});


test("Approved JShop B reuses profile typography, unframed toolbar and a nonduplicated empty state",()=>{
 const home=readFileSync("src/app/jshop.tsx","utf8");
 const ui=readFileSync("src/components/JShopUI.tsx","utf8");
 assert.ok(home.includes("<ProfileTypographyScope><JShopScreen/>"));
 assert.ok(home.includes("fontSize:type.input"));
 assert.equal((home.match(/<JShopIconButton toolbar /g)??[]).length,4);
 assert.ok(ui.includes("borderWidth:navigationChrome||toolbar?0:1"));
 assert.ok(ui.includes("minHeight:JOBEEN_CONTROL.touchTarget"));
 assert.ok(ui.includes("profileActionSurface("));
 assert.ok(ui.includes("fontWeight:adaptive?\"600\":\"800\""));
 assert.ok(ui.includes("borderWidth:adaptive?0:1"));
 assert.ok(home.includes("No hay artículos disponibles"));
 assert.doesNotMatch(home,/title:"Crear anuncio"/);
 assert.ok(home.includes('title:"Limpiar filtros"'));
 assert.ok(home.includes('title:"Cambiar zona"'));
 assert.ok(home.includes('title:"Reintentar"'));
});

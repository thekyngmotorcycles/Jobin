import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {jshopMayShowCatalogPreview} from "../src/lib/jshop-session-core.ts";

test("First catalogue paint waits for seller names only during searches and for rows during scroll restore",()=>{
 assert.equal(jshopMayShowCatalogPreview("",null),true);
 assert.equal(jshopMayShowCatalogPreview("  ",0),true);
 assert.equal(jshopMayShowCatalogPreview("vendedor",0),false);
 assert.equal(jshopMayShowCatalogPreview("",140),false);
});
test("Catalogue previews use current authorized published results, never persistence",()=>{
 const api=readFileSync("src/lib/jshop-api.ts","utf8");
 const hydrate=api.slice(api.indexOf("async function hydrate"),api.indexOf("const selection"));
 assert.match(hydrate,/await assertMessageScope\(scope\);\s*if\(signal\?\.aborted\|\|!rows.length\)return \[\];[\s\S]*onPublished\?\.\(listings\);[\s\S]*profilesQuery/);
 assert.match(api,/filter\(row=>row.status==="published"\),scope,signal,onPublished\)/);
 const screen=readFileSync("src/app/jshop.tsx","utf8");
 assert.match(screen,/if\(valid\(\)&&scopeRef.current===scope\)setPreview\(items\)/);
 assert.match(screen,/const verifiedScope=!!authSession&&scopeRef.current\?\.session===authSession/);
 assert.match(screen,/finally\{if\(valid\(\)\)\{setPreview\(\[\]\);setLoading\(false\);/);
 assert.doesNotMatch(screen,/(?:localStorage|AsyncStorage|SecureStore)/);
});

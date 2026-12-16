import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const route=(file:string)=>readFileSync("src/app/"+file+".tsx","utf8");

test("JShop options use the Profile drawer without replacing the listings",()=>{
 const catalog=route("jshop");
 assert.match(catalog,/<FlatList ref={list}/);
 assert.match(catalog,/<ProfileOptionsDrawer visible title="JShop"/);
 assert.match(catalog,/onPress=\{\(\)=>\{setMenuOpen\(false\);router.push\(entry.route\);\}\}/);
 assert.doesNotMatch(catalog,/<Modal /);
});

test("JShop publication and report reuse the official form without removing the input constraints",()=>{
 const publish=route("jshop/publish"),report=route("jshop/report");
 assert.match(publish,/style=\{\[s.formInput/);
 assert.match(publish,/maxLength=\{options\?\.maxLength\}/);
 assert.match(report,/style=\{\[s.formInput/);
 assert.match(report,/maxLength=\{1000\}/);
 assert.match(report,/aria-checked=\{reason===item\}/);
});

test("JShop seller empties use the same component as the catalogue and remain below the data and error branches",()=>{
 const seller=route("jshop/mine");
 assert.match(seller,/error\?null:\s*<JShopEmpty/);
 assert.match(route("jshop"),/<JShopEmpty/);
});

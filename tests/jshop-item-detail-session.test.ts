import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
test("JShop renders its authorized detail without waiting for the favorite check",()=>{
 const detail=read("src/app/jshop/item/[id].tsx");
 const load=detail.slice(detail.indexOf(" useFocusEffect("),detail.indexOf(" const listing=item"));
 assert.match(detail,/<JShopItemScreen key=\{session\+":"\+id\}/);
 assert.match(load,/await assertMessageScope\(scope\);\s*if\(!current\(\)\|\|scopeRef.current!==scope\)return;\s*\/\/ Restore[\s\S]*?const retainedPhoto=[^\n]*\n\s*if\(retainedPhoto<0\)selectedPublicPhoto.current=null;\s*setViewer\(user\);setItem\(found\);setSelectedPhoto\(Math.max\(0,retainedPhoto\)\);setLoading\(false\)/);
 assert.ok(load.indexOf("setItem(found)")<load.indexOf("loadJShopFavoriteIds(user,scope,controller.signal)"));
 assert.match(load,/if\(current\(\)&&scopeRef.current===scope\)\{setSaved\(favorites.includes\(id\)\);setFavoriteState\("ready"\);\}/);
 assert.match(load,/controller.abort\(\)/);
 assert.match(detail,/favoriteState!=="ready"\|\|operation.current/);
 assert.match(detail,/disabled=\{favoriteState!=="ready"\|\|busy\}/);
});

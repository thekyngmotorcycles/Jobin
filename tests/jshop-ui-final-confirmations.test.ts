import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

test("JShop confirms the original publish or removal intent without relying on browser-native Alert",()=>{
 const create=readFileSync("src/app/jshop/publish.tsx","utf8");
 const detail=readFileSync("src/app/jshop/item/[id].tsx","utf8");
 assert.doesNotMatch(create,/Alert.alert/);
 assert.doesNotMatch(detail,/Alert.alert/);
 assert.match(create,/<JobeenNoticeDialog visible title="Publicar anuncio"/);
 assert.match(create,/scopeRef.current===publishIntent.scope&&focusRevision.current===publishIntent.revision\)void save\(true\)/);
 assert.match(detail,/scopeRef.current===deleteIntent.origin&&item\?\.id===deleteIntent.targetId/);
 assert.match(detail,/void deleteItem\(deleteIntent.origin,deleteIntent.targetId\)/);
 assert.match(detail,/origin.owner!==viewer\|\|!item\|\|item.id!==targetId/);
});


test("JShop filters and search radius announce selected options without changing their behavior",()=>{
 const filters=readFileSync("src/components/JShopFiltersSheet.tsx","utf8");
 const location=readFileSync("src/app/jshop/location.tsx","utf8");
 assert.match(filters,/accessibilityLabel=\{label\} accessibilityState=\{\{checked:selected\}\} aria-checked=\{selected\}/);
 assert.match(filters,/aria-checked=\{pending.order===id\}/);
 assert.match(location,/aria-checked=\{radius===km\}/);
});

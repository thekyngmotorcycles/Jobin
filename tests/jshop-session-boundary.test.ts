import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
test("Every JShop request preserves the initiating authenticated session",()=>{
 const api=read("src/lib/jshop-api.ts");
 for(const name of ["loadJShopListings","loadJShopListingsNear","loadMyJShopListings","loadJShopListing","loadJShopFavoriteIds","loadFavoriteJShopListings","setJShopFavorite","reportJShopListing","setJShopListingStatus","deleteJShopListing","publishJShopDraft"]){
  const fn=api.slice(api.indexOf("export async function "+name+"("));
  assert.ok(fn.indexOf("expectedScope:MessageScope")<fn.indexOf("{"),name+" must require the original scope");
 }
 assert.ok(api.includes("if(scope.owner!==ownerId)"));
 assert.ok(api.includes("rows.some(row=>row.user_id!==scope.owner)"));
 assert.ok(api.includes("rows.some(row=>row.seller_id!==scope.owner)"));
 assert.ok(api.includes("ownedPhotoPath(row.seller_id,path)"));
 assert.ok(!api.includes("remove(item.photoPaths)"));
});
test("JShop views invalidate old results and report actions on navigation",()=>{
 const report=read("src/app/jshop/report.tsx"),saved=read("src/app/jshop/favorites.tsx"),detail=read("src/app/jshop/item/[id].tsx");
 assert.ok(report.includes("originRef.current=null"));
 assert.ok(report.includes("origin.listing!==listing"));
 assert.ok(report.includes("reportJShopListing(origin.listing,origin.scope.owner,reason,details,origin.scope)"));
 assert.ok(saved.includes("loadFavoriteJShopListings(user,scope)"));
 assert.ok(saved.includes('scopeRef.current=null;setUserId("");setSaved([])'));
 assert.ok(detail.includes("deleteJShopListing(viewer,listing,origin)"));
 assert.ok(detail.includes("setJShopListingStatus(viewer,listing.id,status,scope)"));
 assert.ok(detail.includes("setJShopFavorite(viewer,listing.id,!saved,scope)"));
});

test("Recently viewed ads only record a committed detail and revalidate the same session on read",()=>{
 const detail=read("src/app/jshop/item/[id].tsx"),history=read("src/lib/jshop-session.ts"),recent=read("src/app/jshop/recent.tsx");
 assert.match(detail,/const openedId=listing\?\.id/);
 assert.match(detail,/if\(!focused\|\|!scope\|\|loading\|\|!openedId\|\|openedId!==id\)return/);
 assert.match(detail,/recordJShopView\(scope,openedId\)/);
 assert.match(history,/createBusinessSessionMemory<readonly string\[\]>/);
 assert.match(history,/event==="SIGNED_OUT"\)clear\(\)/);
 assert.match(history,/sessionExitFence\.subscribe\(\(\)=>\{if\(sessionExitFence\.current\(\)\)clear\(\)/);
 assert.match(recent,/loadJShopListingsByIds\(ids,scope,false,controller\.signal\)/);
 assert.match(recent,/await assertMessageScope\(scope\);\s*if\(!controller\.signal\.aborted&&scopeRef\.current===scope\)setItems/);
 assert.doesNotMatch(history,/AsyncStorage|SecureStore|photos|locationLat/);
});

test("Progressive JShop hides catalogue rows immediately if the verified session changes",()=>{
 const screen=read("src/app/jshop.tsx");
 assert.match(screen,/const scope=await captureMessageScope\(\);\s*if\(!valid\(\)\|\|scope\.session!==authSession\)return;\s*scopeRef\.current=scope/);
 assert.match(screen,/return clear;\s*\},\[authSession,clear,focused,reload\]\)/);
 assert.match(screen,/request\.current\?\.abort\(\);scopeRef\.current=null/);
 assert.match(screen,/setCatalogue\(\[\]\);setPreview\(\[\]\)/);
 assert.match(screen,/const verifiedScope=!!authSession&&scopeRef\.current\?\.session===authSession/);
 assert.match(screen,/useMemo\(\(\)=>!verifiedScope\?\[\]:filterJShopListings\(hasPreview\?preview:catalogue,filters\)/);
});

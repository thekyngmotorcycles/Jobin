import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
test("P4 preserves business presentation only in the matching account and session",()=>{
 const p=read("src/app/(tabs)/profile.tsx"),c=read("src/lib/business-card-cache.ts");
 assert.ok(!p.includes('setBusinessOwner("");setBusiness(EMPTY_BUSINESS_CARD)'));
 assert.ok(p.includes("businessOwner===workspace.data.card.id&&businessSession===workspaceSession"));
 assert.ok(c.includes("pending?.scope.owner===owner&&pending.scope.session===scope.session"));
 assert.ok(c.includes("generation!==revision"));
 assert.ok(c.includes("sessionExitFence.subscribe"));
 assert.ok(!c.includes("AsyncStorage"));
});
test("P4 warms business then Wallet only after Home data; no retention side effects",()=>{
 const h=read("src/components/HomePublishedPosts.tsx");
 assert.ok(h.includes("if(loading||!scope)return"));
 assert.ok(h.indexOf("await warmOwnBusinessCard(scope)")<h.indexOf("await warmWallet(scope.owner,scope)"));
 assert.ok(h.includes("live=false;clearTimeout(timer)"));
 assert.ok(h.includes('const canPrefetch=()=>live&&AppState.currentState!=="background"'));
 assert.ok(h.includes("if(canPrefetch())await warmWallet(scope.owner,scope)"));
 assert.ok(!h.includes("maintainWallet("));
});
test("P4 Wallet first load uses stack skeleton and own profile prevents native overscroll",()=>{
 const w=read("src/components/SavedJCardsGallery.tsx"),p=read("src/app/(tabs)/profile.tsx");
 assert.ok(w.includes("loading&&!ready&&!error&&<WalletSkeleton/>"));
 assert.ok(w.includes("walletStackWidth(index,3)"));
 assert.ok(w.includes("if(reduced)return"));
 assert.ok(p.includes('overScrollMode="never" bounces={false} removeClippedSubviews={false}'));
 assert.ok(p.includes("stickyHeaderIndices={androidSticky?undefined:[1]}"));
});

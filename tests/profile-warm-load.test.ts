import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createBusinessSessionMemory} from "../src/lib/business-session-memory.ts";
const read=(p:string)=>readFileSync(p,"utf8");
test("Own warm snapshots are bounded to exact owner and session",()=>{
 const memory=createBusinessSessionMemory<string>();
 const a={owner:"a",session:"1"},b={owner:"b",session:"1"};
 memory.write(a,"cover");assert.equal(memory.read(a),"cover");assert.equal(memory.read(b),null);
 memory.write(a,"cover");assert.equal(memory.read({...a,session:"2"}),null);
 memory.write(a,"cover");memory.clear();assert.equal(memory.read(a),null);
 const cache=read("src/lib/own-profile-memory.ts");
 assert.ok(cache.includes("if(target!==scope.owner)"));assert.ok(cache.includes("await assertMessageScope(scope)"));
 assert.ok(cache.includes('event==="SIGNED_OUT"'));assert.ok(cache.includes("sessionExitFence.subscribe"));
 assert.ok(!cache.includes("AsyncStorage"));
});
test("Own appearance loads both faces in one remote read, never a visitor cache",()=>{
 const store=read("src/lib/jcard-appearance.ts"),card=read("src/components/JobinCard.tsx");
 const refresh=store.slice(store.indexOf("export async function refreshOwnJCardAppearances"),store.indexOf("export async function saveJCardAppearance"));
 assert.equal((refresh.match(/readPublicJCardAppearances\(/g)||[]).length,1);
 assert.ok(card.includes("if(!ownAppearanceScope)setAppearanceState(null)"));
 assert.ok(card.includes("readOwnJCardAppearanceCache(ownerId,ownAppearanceScope)"));
 assert.ok(card.includes("if(!showOwnerActions){"));
 assert.ok(card.includes("readPublicJCardAppearances(ownerId,scope)"));
});
test("Cover caching is owner-only; history retains exact session; Wallet never displays stale visitors on reentry",()=>{
 const cover=read("src/components/JCardSharedCover.tsx"),profile=read("src/app/(tabs)/profile.tsx"),wallet=read("src/components/SavedJCardsGallery.tsx");
 assert.ok(cover.includes("if(owner){const cached=await readOwnCoverMemory(target,scope)"));
 assert.ok(cover.includes("if(!owner)setLoaded(null)"));
 assert.ok(cover.includes("await rememberOwnCover(target!,origin,{path:null,url:null})"));
 assert.ok(profile.includes("previous.owner===ownerId&&previous.session===workspaceSession?previous:null"));
 assert.ok(profile.includes("useMemo(()=>Animated.multiply"));
 assert.ok(wallet.includes("const next=await listSavedJCards(owner,scope)"));
 assert.ok(wallet.includes("catalogRequest.then"));
 assert.ok(wallet.includes("setReady(false);setItems([])"));
});

test("Cached appearance and Wallet require a current explicit session",()=>{
 const card=read("src/components/JobinCard.tsx"),profile=read("src/app/(tabs)/profile.tsx");
 assert.ok(card.includes("appearanceState.target===ownerId&&appearanceOwnerScope&&appearanceState.scope.owner===appearanceOwnerScope.owner&&appearanceState.scope.session===appearanceOwnerScope.session"));
 assert.ok(profile.includes('mode==="jcards"&&ownerId&&workspaceSession&&<SavedJCardsGallery key={ownerId+":"+workspaceSession}'));
});

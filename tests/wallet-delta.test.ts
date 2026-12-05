import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {decodeWalletDelta,walletKnownVersions} from "../src/lib/wallet-delta.ts";
const id="72222222-2222-4222-8222-222222222222",key=id+":personal",version="a".repeat(64),changed="b".repeat(64);
const row={saver_id:"owner",target_id:id,card_side:"personal" as const,available:true,title:"Current"};
const entry={key,version,row};
test("Cold, warm and changed Wallet rows require a fresh matching manifest",()=>{
 assert.deepEqual(decodeWalletDelta("owner",[],[{key,version,available:true,row}]),[entry]);
 assert.deepEqual(walletKnownVersions([entry]),{[key]:version});
 assert.deepEqual(decodeWalletDelta("owner",[entry],[{key,version,available:true}]),[entry]);
 const next={...row,title:"Updated"};
 assert.deepEqual(decodeWalletDelta("owner",[entry],[{key,version:changed,available:true,row:next}]),[{key,version:changed,row:next}]);
 assert.throws(()=>decodeWalletDelta("owner",[entry],[{key,version:changed,available:true}]));
});
test("Revocation, deletion, duplicates and cross-account cache fail closed",()=>{
 const hidden={...row,available:false,title:"JCard no disponible"};
 assert.deepEqual(decodeWalletDelta("owner",[entry],[{key,version:changed,available:false,row:hidden}]),[{key,version:changed,row:hidden}]);
 assert.deepEqual(walletKnownVersions([{key,version:changed,row:hidden}]),{});
 assert.deepEqual(decodeWalletDelta("owner",[entry],[]),[]);
 assert.throws(()=>decodeWalletDelta("owner",[entry],[{key,version,available:false}]));
 assert.throws(()=>decodeWalletDelta("other",[entry],[{key,version,available:true}]));
 assert.throws(()=>decodeWalletDelta("owner",[entry],[{key,version,available:true},{key,version,available:true}]));
 assert.throws(()=>decodeWalletDelta("owner",[],null));
});
test("Delta uses existing authorized v4 projection, scoped volatile memory and fresh per-card actions",()=>{
 const sql=readFileSync("supabase/security-review/jcard-wallet-delta.sql","utf8"),api=readFileSync("src/lib/saved-jcards.ts","utf8"),ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8");
 assert.ok(sql.includes("security invoker"));assert.ok(sql.includes("public.jobeen_saved_jcard_previews_v4()"));assert.ok(sql.includes("where s.saver_id=auth.uid()"));
 assert.ok(sql.includes("when available and p_known->>key=version"));assert.ok(api.includes("walletMemory.read(scope)"));
 assert.ok(api.includes("walletMemory.clear()"));assert.ok(api.includes("sessionExitFence.subscribe"));assert.ok(!api.includes("AsyncStorage"));
 assert.ok(ui.includes("setReady(false);"));assert.ok(ui.includes("listSavedJCards(owner,scope,item)"));
});

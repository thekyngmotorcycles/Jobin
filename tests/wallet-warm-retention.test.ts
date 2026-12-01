import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {isPublicWalletImage,walletPreviewFresh,walletInactiveDays,WALLET_TOTAL_LIMIT,WALLET_FAVORITE_LIMIT,WALLET_RETENTION_DAYS,WALLET_WARNING_DAYS,WALLET_PREVIEW_TTL_MS} from "../src/lib/wallet-warm-policy.ts";
test("Bounded preview lifetime and approved limits",()=>{
 assert.deepEqual([WALLET_TOTAL_LIMIT,WALLET_FAVORITE_LIMIT,WALLET_RETENTION_DAYS,WALLET_WARNING_DAYS],[250,100,180,15]);
 assert.equal(walletPreviewFresh(1000,1001),true);assert.equal(walletPreviewFresh(1000,1000+WALLET_PREVIEW_TTL_MS),false);assert.equal(walletPreviewFresh(1000,999),false);
 assert.equal(walletInactiveDays({savedAt:"2026-01-01",lastOpenedAt:"2026-07-01"},Date.parse("2026-07-02")),1);
});
test("Warm presentation never extends authorization via local edits; individual action remains verified",()=>{
 const api=readFileSync("src/lib/saved-jcards.ts","utf8"),ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),sql=readFileSync("supabase/security-review/jcard-wallet-retention.sql","utf8");
 assert.ok(api.includes("walletPresentation.write(scope,{...cached,items:"));
 assert.ok(api.includes("await assertMessageScope(scope)"));
 assert.ok(ui.includes("cached.verifiedAt+WALLET_PREVIEW_TTL_MS"));
 assert.ok(ui.includes("listSavedJCards(owner,scope,item)"));assert.ok(ui.includes("recordWalletOpen(item,owner,scope)"));
 assert.ok(sql.includes("s.saver_id=viewer and not s.favorite"));assert.ok(sql.includes("interval '180 days'"));assert.ok(sql.includes("interval '15 days'"));
 assert.ok(sql.includes(">=250")&&sql.includes(">=100"));
});

test("Warm preview is read before remote requests and single-card changes retain other versions",()=>{
 const ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),api=readFileSync("src/lib/saved-jcards.ts","utf8");
 assert.ok(ui.indexOf("const scope=await readMessageScope()")<ui.indexOf("const cached=await readWalletPreview(owner,scope)"));
 assert.ok(ui.indexOf("const cached=await readWalletPreview(owner,scope)")<ui.indexOf("await warmWallet(owner,scope)"));
 assert.ok(api.includes('versions.filter(e=>e.key!==targetId+":"+side)'));
});

test("Only unsigned public object images are eligible for the Wallet memory cache",()=>{
 assert.equal(isPublicWalletImage("https://project.supabase.co/storage/v1/object/public/personal-jcard-avatars/id/photo.jpg"),true);
 for(const uri of ["https://project.supabase.co/storage/v1/object/sign/private/photo.jpg?token=secret","https://project.supabase.co/storage/v1/object/public/photos/a.jpg?token=secret","https://example.com/a.jpg","file:///photo.jpg"])assert.equal(isPublicWalletImage(uri),false);
});

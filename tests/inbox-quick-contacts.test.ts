import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {changeInboxFavorite,inboxFavoriteIds,matchesInboxSearch,rankInboxContacts,type QuickContact} from "../src/lib/inbox-quick-contacts.ts";

const peer=(n:number)=>"11111111-1111-4111-8111-"+String(n).padStart(12,"0");
const contact=(n:number,count:number,lastAt="2026-12-16"):QuickContact=>({id:peer(n),name:"Contacto "+n,interactions:count,lastAt});
test("favorite contact order is stable and is followed by real interactions and recency",()=>{
 const directory=[contact(1,0),contact(2,15),contact(3,5),contact(4,3),contact(5,3,"2026-12-17"),contact(6,1),contact(7,0)];
 assert.deepEqual(rankInboxContacts(directory,[peer(1)],new Set()).map(c=>c.id),[1,2,3,5,4].map(peer));
 assert.deepEqual(rankInboxContacts(directory,[peer(7),peer(2),peer(8)],new Set([peer(7),peer(3)])).map(c=>c.id),[2,5,4,6].map(peer));
 assert.deepEqual(rankInboxContacts([contact(1,0)],[],new Set()),[]);
});
test("device pin list is bounded, uses only IDs and never silently evicts a favorite",()=>{
 const five=[1,2,3,4,5].map(peer);
 assert.deepEqual(inboxFavoriteIds([peer(1),null,peer(1),"not an id",...five,peer(6)]),five);
 assert.deepEqual(inboxFavoriteIds({ids:five}),[]);
 assert.throws(()=>changeInboxFavorite(five,peer(6)),/Desfija/);
 assert.deepEqual(changeInboxFavorite(five,peer(1)),five.slice(1));
 assert.deepEqual(changeInboxFavorite(five.slice(1),peer(6)),[peer(6),...five.slice(1)]);
});
test("conversation search is local, matches accents and can match across fields",()=>{
 assert.equal(matchesInboxSearch("  JOSE  taládro  ","José Pérez",null,"Taladro usado"),true);
 assert.equal(matchesInboxSearch("fresa","José Pérez",null,"Taladro usado"),false);
 assert.equal(matchesInboxSearch("  ",null),true);
});
test("inbox uses one batched identity read, gates quick actions and does not mount Casa",()=>{
 const inbox=readFileSync("src/app/(tabs)/inbox.tsx","utf8");
 const store=readFileSync("src/lib/inbox-favorites-store.ts","utf8");
 assert.doesNotMatch(inbox,/SocialHeader|Story|jobin_jcard_data/);
 assert.match(inbox,/from\("profiles"\).select\("id,display_name"\).in\("id",ids\.slice/);
 assert.match(inbox,/contacts\.filter\(row=>row\.status==="accepted"\)/);
 assert.match(inbox,/requested\.has\(id\)\?null:await loadPublicCard\(id,scope\)/);
 assert.match(inbox,/verifiedNow&&blockVerified/);
 assert.match(inbox,/inboxScope\.current\?\.session===session/);
 assert.match(store,/serializePrivateWrite\(key\(scope\)/);
 assert.match(store,/await assertMessageScope\(scope\);\s*await AsyncStorage\.setItem/);
 assert.match(store,/scope\.owner/);
});

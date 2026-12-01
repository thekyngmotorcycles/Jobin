import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const src=(path:string)=>readFileSync(path,"utf8");
const sql=src("supabase/migrations/20261120191635_jobeen_saved_jcards.sql");
const api=src("src/lib/saved-jcards.ts");
const candidate=src("supabase/security-review/saved-jcard-visibility.sql");
const gallery=src("src/components/SavedJCardsGallery.tsx");
const visitor=src("src/app/jcard.tsx");
const card=src("src/components/JobinCard.tsx");
const actions=src("src/components/ProfileCommunityActions.tsx");
const own=src("src/app/(tabs)/profile.tsx");
test("Anyone signed in can bookmark a displayed public face, without owner approval",()=>{
 assert.ok(sql.includes('card_side in (\'personal\',\'business\')'));
 assert.ok(sql.includes('saver_id=(select auth.uid())'));
 assert.ok(sql.includes('v.personal_enabled else v.business_enabled'));
 assert.ok(sql.includes('p.deactivated_at is null'));
 assert.ok(api.includes('if(!business?.name?.trim())'));
 assert.ok(!sql.includes("owner_approved"));
 assert.ok(api.includes(".insert({target_id:targetId,card_side:side"));
 assert.ok(visitor.includes("saveVisibleJCard(user,activeCardSide,viewer,origin.scope)"));
 assert.ok(actions.includes("Guardar JCard empresarial"));
});
test("Bookmarks contain references, not cached phone numbers or emails",()=>{
 const ddl=sql.slice(sql.indexOf("create table public.jobeen_saved_jcards"),sql.indexOf(");",sql.indexOf("create table public.jobeen_saved_jcards"))+2);
 assert.ok(!ddl.includes("phone"));
 assert.ok(!ddl.includes("email"));
 assert.ok(!ddl.includes("name"));
 assert.ok(api.includes('rpc("jobeen_saved_jcard_previews"'));
 assert.ok(candidate.includes("not private.is_blocked(p_target,(select auth.uid()))"));
 assert.ok(candidate.includes("then v.personal_enabled else v.business_enabled"));
 assert.ok(candidate.includes("length(btrim(b.name))>0"));
 assert.ok(candidate.includes("as restrictive for insert"));
 assert.ok(api.includes('title:!item.available?"JCard no disponible"'));
 assert.ok(!api.includes('from("profiles")'));
 assert.ok(!api.includes('from("jcard_visibility")'));
 assert.ok(api.includes('targetId:item.target_id,side:item.card_side'));
 assert.ok(!api.includes('select("*")'));
});
test("Saved collection is readable and editable only by the user who saved it",()=>{
 assert.ok(sql.includes("JCards saver reads own collection"));
 assert.ok(sql.includes("JCards saver removes own bookmarks"));
 assert.ok(sql.includes("grant update (favorite)"));
 assert.ok(sql.includes("revoke all on public.jobeen_saved_jcards from anon"));
 assert.ok(sql.includes("enable row level security"));
 assert.ok(api.includes("setSavedJCardFavorite"));
 assert.ok(api.includes("removeSavedJCard"));
});
test("Gallery supports search, favorite and remove, and restores scoped previews on focus",()=>{
 assert.ok(gallery.includes("useFocusEffect"));
 assert.ok(gallery.includes("await warmWallet(owner,scope)"));
 assert.ok(gallery.includes("await readWalletPreview(owner,scope)"));
 assert.ok(gallery.includes("Buscar en mis JCards"));
 assert.ok(gallery.includes('label:"Favoritas"'));
 assert.ok(gallery.includes("setSavedJCardFavorite"));
 assert.ok(gallery.includes("removeSavedJCard"));
 // A hidden reference may expand its private notes or be removed, but must
 // never open the target profile or expose a public contact action.
 assert.ok(gallery.includes("if(!scope||!item.available||!validAction(item,scope))return;"));
 assert.ok(gallery.includes("if(item.available)void openCard(item);else setSelected(null);"));
 assert.ok(gallery.includes("{available&&snapshot&&<Pressable"));
 assert.ok(gallery.includes("if(allowed)router.push"));
 assert.ok(gallery.includes("await recordWalletOpen(item,owner,scope)"));
 assert.ok(gallery.includes('pathname:"/jcard",params:{user:item.targetId,card:item.side}'));
});
test("Saved business JCards show their real category glyph, not a generic building",()=>{
 const art=src("src/lib/category-icons.ts");
 const wallet=src("src/lib/jcard-wallet.ts");
 assert.ok(gallery.includes('walletCategory(item,catalog)'),"The preview resolves the official catalog category");
 assert.ok(gallery.includes("CategoryGlyph")&&src("src/components/CategoryGlyph.tsx").includes('name="motorbike"'),"Motorcycles use the shared glyph");
 // Both faces use the live official catalogue; unknown or inactive
 // categories share one neutral fallback instead of inventing a sector.
 assert.ok(wallet.includes("if(item.professionCode&&official)return"));
 assert.ok(wallet.includes('catalog.find(c=>c.code===item.categoryCode)'));
 assert.ok(wallet.includes('catalog.find(c=>c.code===resolved.code)'));
 assert.ok(wallet.includes('key:"uncategorized",label:"Sin categoría"'));
 assert.ok(gallery.includes('(item.side==="business"?"Negocio":"Personal")'),"Personal and business faces remain identifiable");
 assert.ok(wallet.includes('"eye-off-outline"'),"Hidden cards retain the unavailable indicator");
 assert.ok(art.includes('climatizacion:"climate"'),"Climatización resolves to the climate category");
 assert.ok(art.includes('hvac:"climate"'),"HVAC resolves to the climate category");
 assert.ok(art.includes('climate:"snow-outline"'),"Climate category shows the approved snowflake glyph");
 assert.ok(!gallery.includes('item.side==="business"?"business-outline"'),"Do not regress to generic business glyph");
});
test("Owner visibility still controls what can be saved; the accordion remains unchanged",()=>{
 assert.ok(visitor.includes("readJCardVisibility(user,scope)"));
 assert.ok(visitor.includes('onActiveSideChange={setActiveCardSide}'));
 assert.ok(visitor.includes("publicRevision.current!==generation"));
 assert.ok(visitor.includes("publicVisibility={cardVisibility} publicScope={snapshot?.scope}"));
 assert.ok(actions.includes("onToggleSaved?"));
 assert.ok(card.includes("onActiveSideChange?.("));
 for(const page of [visitor,own]){
  assert.ok(page.includes("Animated.multiply(profileScrollY,0.5)"));
  assert.ok(page.includes("stickyHeaderIndices"));
  assert.equal(page.includes("topHeaderOffset=profileScrollY.interpolate("),page===visitor,"Only visitor retains top navigation retreat");
  assert.ok(page.includes("transform:[{translateY:smoothHeroParallax}]"));
 }
});

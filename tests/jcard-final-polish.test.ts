import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {businessReviewDisplay,businessPhoneLabel} from "../src/lib/jcard-review-display.ts";
const source=(p:string)=>readFileSync(p,"utf8");
test("Five stars stay empty before ten reviews, then reflect actual average to the nearest half",()=>{
 for(const count of [0,1,6,9]){
  const r=businessReviewDisplay(4.9,count);
  assert.equal(r.score,"0.0");assert.deepEqual(r.stars,Array(5).fill("empty"));assert.equal(r.unlocked,false);
 }
 assert.equal(businessReviewDisplay(null,0).countLabel,"Sin reseñas");
 assert.equal(businessReviewDisplay(5,1).countLabel,"1 reseña");
 assert.equal(businessReviewDisplay(5,42).countLabel,"42 reseñas");
 assert.deepEqual(businessReviewDisplay(3.5,18).stars,["full","full","full","half","empty"]);
 assert.deepEqual(businessReviewDisplay(4.2,35).stars,["full","full","full","full","empty"]);
 assert.deepEqual(businessReviewDisplay(5,42).stars,Array(5).fill("full"));
 for(const invalid of [null,NaN,Infinity,0,6])assert.equal(businessReviewDisplay(invalid,15).unlocked,false);
});
test("Phone display normalizes ESP/ENG only; no custom labels are rewritten",()=>{
 for(const [label,expected] of [["Esp","ESP"],["eng","ENG"],["ENG","ENG"],["Ventas","Ventas"],["Español","Español"],["",""]])assert.equal(businessPhoneLabel(label),expected);
});
test("All business faces reuse one compact review row; geometry and privacy stay intact",()=>{
 const card=source("src/components/JobinCard.tsx"),review=source("src/components/BusinessReviewSummary.tsx");
 assert.equal((card.match(/<BusinessReviewSummary rating=\{rating\}/g)??[]).length,2);
 assert.ok(review.includes('flexDirection:"row"')&&review.includes("numberOfLines={1}"));
 assert.ok(card.includes("const cardHeight=surface.height;"));
 assert.ok(card.includes("visibility.business_show_phone")&&card.includes("visibility.business_show_email"));
});
test("Profile actions follow shared private dimensions and singular counter labels",()=>{
 const counts=source("src/components/ProfileFollowCounts.tsx"),actions=source("src/components/ProfileCommunityActions.tsx"),card=source("src/components/JobinCard.tsx"),shared=source("src/components/ProfileSharedSections.tsx");
 assert.ok(counts.includes('counts?.followers===1?"Seguidor":"Seguidores"')&&counts.includes('counts?.contacts===1?"Contacto":"Contactos"'));
 assert.ok(!actions.includes("marginVertical:10")&&!actions.includes("minHeight:52"));
 const ownerRow=card.slice(card.indexOf("{showOwnerActions&&ownerQuickActions&&"),card.indexOf("{showOwnerActions&&!ownerQuickActions"));
 const visitorRow=actions.slice(actions.indexOf(" return <View>"),actions.indexOf("  <Modal visible={menuOpen}"));
 for(const s of [visitorRow,ownerRow]){
  assert.equal(s.split("minHeight:PROFILE_CONTROL_RHYTHM.actionTouchHeight").length-1,3,"Every action retains a full touch target");
  assert.equal(s.split("borderRadius:PROFILE_CONTROL_RHYTHM.actionRadius").length-1,3);
  assert.equal(s.split("profileActionSurface(").length-1,3,"All actions share the independent compact painted surface");
  assert.ok(s.includes("gap:PROFILE_CONTROL_RHYTHM.gap")&&s.includes("paddingVertical:10"));
  assert.equal(s.split('pointerEvents="none"').length-1,3,"Decorative surfaces cannot consume touches");
 }
 assert.ok(shared.includes("gap:actionsInset>0?PROFILE_CONTROL_RHYTHM.cardActionGap:PROFILE_CONTROL_RHYTHM.gap")&&shared.includes("jcardSurfaceMetrics.maxWidth+2*actionsInset"));
});
test("Profile and other routes use the same satin material without route-specific opacity",()=>{
 for(const path of ["src/components/PersistentBottomTabs.tsx","src/app/(tabs)/_layout.tsx"]){
  const s=source(path);assert.ok(s.includes("<SharedBottomNavigation"));assert.ok(!s.includes("profileOpaque"));assert.ok(s.includes("bottomNavigationGeometry(inset.bottom)"));
 }
 const surface=source("src/components/NavigationFade.tsx");assert.ok(surface.includes("NAVIGATION_SATIN_STOPS"));assert.ok(surface.includes('overflow:"hidden"'));assert.ok(surface.includes('pointerEvents="none"'));
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {resolveCategory} from "../src/lib/category-icons.ts";
import {declaredOpeningYear,verifiedTenureTier} from "../src/lib/business-tenure.ts";
import {scrollProfileWeb} from "../src/lib/profile-section-scroll.ts";
test("Category resolver uses exact catalogue keys and neutral unknowns",()=>{
 assert.equal(resolveCategory("Motocicletas y vehículos recreativos").motorcycle,true);
 assert.equal(resolveCategory("Climatización HVAC").icon,"snow-outline");
 assert.equal(resolveCategory("Refrigeración").code,"refrigeration");
 assert.equal(resolveCategory("Unknown company").icon,"grid-outline");
 assert.equal(resolveCategory("Motorcycles",[{code:"motorcycles",label:"Motorcycles"}]).motorcycle,true);
});
test("Declared date is not evidence and anniversary tiers use a separate full date",()=>{
 assert.equal(declaredOpeningYear("2025",2026),2025);assert.equal(declaredOpeningYear("2027",2026),null);assert.equal(declaredOpeningYear(""),null);
 const now=new Date("2026-11-28T00:00:00Z");
 assert.equal(verifiedTenureTier(null,now),null);assert.equal(verifiedTenureTier("2025-02-30",now),null);
 assert.equal(verifiedTenureTier("2026-01-01",now),"verified");assert.equal(verifiedTenureTier("2024-01-01",now),"bronze");
 assert.equal(verifiedTenureTier("2023-11-28",now),"silver");assert.equal(verifiedTenureTier("2021-11-28",now),"silver");assert.equal(verifiedTenureTier("2021-11-27",now),"gold");
});
test("Web scroll uses its own node and both profiles measure the hero",()=>{
 const calls:unknown[]=[];scrollProfileWeb({getScrollableNode:()=>({scrollTo:(o:unknown)=>calls.push(o)}),scrollTo:o=>calls.push(o)},250,false);
 assert.deepEqual(calls,[{top:250,behavior:"instant"}]);
 for(const path of ["src/app/(tabs)/profile.tsx","src/app/jcard.tsx"]){const ui=readFileSync(path,"utf8");assert.ok(ui.includes("setTabOffset(event.nativeEvent.layout.height)"));assert.ok(ui.includes("scrollProfileWeb(profileScroll.current"));}
});
test("Identity and excellence use shared components, no self-attested tenure badge",()=>{
 const card=readFileSync("src/components/JobinCard.tsx","utf8"),badge=readFileSync("src/components/IdentityBadge.tsx","utf8"),review=readFileSync("src/app/reviews.tsx","utf8");
 assert.ok(card.includes("IdentityBadge verified={b?.licenseVerified===true}")&&card.includes("IdentityBadge verified={card.identityVerified===true}"));
 assert.ok(badge.includes('strokeDasharray="0.8 3"')&&badge.includes("!verified?<Path")&&badge.includes("stroke={tone.check}"));
 assert.ok(!card.includes('voteLevel("tenure")')&&!review.includes('key:"tenure"'));
 assert.ok(card.includes("año de apertura declarado, sin verificar")&&!card.includes("verifiedTenureTier("));
});

test("Approved turquoise identity badge has bevel, gradient and check shadow; unverified is an empty dotted hexagon",()=>{
 const badge=readFileSync("src/components/IdentityBadge.tsx","utf8"),theme=readFileSync("src/theme/jcard.ts","utf8");
 assert.ok(theme.includes("export const jcardIdentityBadge")&&theme.includes('check:"#FFFFFF"'));
 assert.ok(badge.includes("LinearGradient")&&badge.includes("tone.highlight")&&badge.includes("tone.checkShade")&&badge.includes("tone.shadow")&&badge.includes("useId()"));
 assert.match(badge,/!verified\?<Path d=\{HEX\} fill="none"[^>]*strokeDasharray="0.8 3"/);
 assert.ok(!badge.includes("businessGold")&&!badge.includes("businessBronze"));
});

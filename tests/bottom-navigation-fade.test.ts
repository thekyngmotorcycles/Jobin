import assert from "node:assert/strict";
import test from "node:test";
import {bottomNavigationGeometry,HOME_NAVIGATION_SATIN,NAVIGATION_SATIN,NAVIGATION_SATIN_STOPS,sectionSatinGeometry,sectionSatinPath} from "../src/theme/navigation-fade.ts";
import {readFileSync} from "node:fs";
test("Satin bottom capsule has no exterior haze and fits five 48 dp controls",()=>{
 for(const inset of [0,12,24,34,48])for(const width of [320,360,390,440]){
  const g=bottomNavigationGeometry(inset);
  assert.equal(g.height,52+8+inset);
  assert.equal(g.height-g.bottom,g.paintHeight);
  assert.equal(g.paintHeight,2*g.radius);
  assert.equal(g.height-g.paddingTop-g.paddingBottom,48);
  assert.ok((width-2*g.sideMargin)/5>=48);
 }
 assert.equal(NAVIGATION_SATIN.sideMargin,10);
 assert.ok(NAVIGATION_SATIN_STOPS.every(s=>s.opacity>=.88&&s.opacity<1));
});
test("All mobile navigation shares the same contained decorative surface",()=>{
 const source=(p:string)=>readFileSync(p,"utf8");
 const shared=source("src/components/SharedBottomNavigation.tsx");
 assert.ok(shared.includes("<NavigationFade/>")&&shared.includes("paddingHorizontal:geometry.sideMargin"));
 const surface=source("src/components/NavigationFade.tsx");
 assert.ok(surface.includes('overflow:"hidden"'));
 assert.ok(surface.includes('pointerEvents="none"'));
 for(const p of ["src/app/(tabs)/_layout.tsx","src/components/PersistentBottomTabs.tsx"]){
  const s=source(p);assert.ok(s.includes("<SharedBottomNavigation"));assert.ok(!s.includes("profileOpaque"));
 }
});
test("Outer section envelope reaches both screen edges independently of the capsule",()=>{
 for(const margin of [5,10]){const g=sectionSatinGeometry(margin,5);assert.equal(g.left,0);assert.equal(g.right,0);assert.equal(g.top,0);assert.equal(g.bottom,0);}
});

test("Home header and shared lower capsule have balanced painted heights without reducing hit targets",()=>{
 const h=HOME_NAVIGATION_SATIN,g=bottomNavigationGeometry(0);
 assert.equal(h.paintHeight,48-2*h.inset);
 assert.equal(h.radius*2,h.paintHeight);
 assert.equal(g.paintHeight,52);
 assert.equal(g.paintHeight-h.paintHeight,8);
 assert.equal(h.icon,24);assert.equal(h.createIcon,26);
 const header=readFileSync("src/components/SocialHeader.tsx","utf8");
 assert.ok(header.includes("<CompactNavigationSurface home={showComposer}/>"));
 assert.ok(header.includes("<CompactNavigationSurface group home={showComposer}/>"));
 const surface=readFileSync("src/components/NavigationFade.tsx","utf8");
 assert.ok(surface.includes("top={7} bottom={7} radius={17}"),"Visitor profile stays compact");
});

test("Profile sheet has curved shoulders and a continuous full-width lower edge",()=>{
 for(const w of [320,360,390,440])for(const h of [54,72]){const d=sectionSatinPath(w,h,w<380?5:10,5);assert.ok(d.startsWith("M 0 "+h*.68+" C "));assert.equal((d.match(/ C /g)||[]).length,2);assert.ok(d.endsWith(" V "+h+" H 0 Z"));assert.ok(d.includes(" "+w+" "+h*.68+" V "));assert.ok(!d.includes("NaN"));}
});

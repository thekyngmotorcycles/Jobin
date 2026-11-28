import assert from "node:assert/strict";
import test from "node:test";
import {bottomNavigationGeometry,NAVIGATION_SATIN,NAVIGATION_SATIN_STOPS,sectionSatinGeometry} from "../src/theme/navigation-fade.ts";
import {readFileSync} from "node:fs";
test("Satin bottom capsule has no exterior haze and fits five 48 dp controls",()=>{
 for(const inset of [0,12,24,34,48])for(const width of [320,360,390,440]){
  const g=bottomNavigationGeometry(inset);
  assert.equal(g.height,58+8+inset);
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
test("Outer section envelope has equal clearance from the painted track",()=>{
 for(const margin of [5,10]){const g=sectionSatinGeometry(margin,5);assert.equal(margin-g.left,5);assert.equal(margin-g.right,5);assert.equal(g.top,0);assert.equal(g.bottom,0);}
});

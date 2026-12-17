import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {JOBEEN_CONTROL,PROFILE_SEGMENTED,PROFILE_CONTROL_RHYTHM,profileActionSurface} from "../src/theme/control-metrics.ts";
import {royalHiveTypography} from "../src/theme/typography.ts";
const read=(path:string)=>readFileSync(path,"utf8");
const shared=read("src/components/ProfileSharedSections.tsx");
const appearance=read("src/components/JCardAppearanceEditor.tsx");
const selector=read("src/components/ProfileSegmentedSelector.tsx");

test("Universal selector geometry is centered, including at twice the system text size",()=>{
 const m=PROFILE_SEGMENTED;
 assert.deepEqual([m.touchHeight,m.trackHeight,m.trackRadius,m.pillHeight,m.pillRadius],[50,46,23,38,19]);
 assert.equal(2*m.trackInset+m.trackHeight,m.touchHeight);
 assert.equal(2*m.innerGap+m.pillHeight,m.trackHeight);
 assert.equal(m.borderWidth,1);
 assert.deepEqual([m.activeWeight,m.inactiveWeight,m.duration],["600","500",180]);
 for(const [width,size] of [[320,12],[360,13],[402,14]]){
  const typography=royalHiveTypography(width,true);
  assert.equal(typography.type.segmented,size);
  assert.ok(typography.lineHeight.segmented*2<=m.pillHeight);
 }
});

test("Profile sections, both face selectors, and Appearance tabs share one renderer",()=>{
 assert.equal(shared.split("<ProfileSegmentedSelector ").length-1,2);
 assert.ok(shared.includes("if(!personalAvailable||!businessAvailable)return null"));
 assert.ok(appearance.includes("<ProfileAboutSelector side={side} onSelect={onSelect}/>"));
 assert.ok(appearance.includes("<ProfileSegmentedSelector options={tabs}"));
 assert.ok(selector.includes("height:metrics.touchHeight")&&selector.includes("height:metrics.pillHeight"));
 assert.ok(selector.includes("minWidth:JOBEEN_CONTROL.touchTarget")&&selector.includes("useReducedMotion()"));
 const route=read("src/app/jcard-backgrounds.tsx");
 assert.ok(route.includes("header:({navigation,back})=><JCardAppearanceHeader"));
 assert.ok(route.includes("onBack={back?()=>navigation.goBack():undefined}"));
});

test("Profile action capsules preserve their existing 52 dp surface and touch geometry",()=>{
 const r=PROFILE_CONTROL_RHYTHM;
 assert.equal(r.actionTouchHeight-2*r.actionInset,52);
 assert.ok(r.actionTouchHeight>=JOBEEN_CONTROL.touchTarget);
 assert.equal(r.actionRadius,20);assert.equal(r.icon,18);assert.equal(r.gap,8);
 assert.equal(r.cardActionGap+r.actionInset,20);
 assert.equal(profileActionSurface("test",undefined,0.8).borderRadius,16);
 assert.deepEqual(profileActionSurface("test"),{position:"absolute",left:0,right:0,top:4,bottom:4,borderRadius:20,backgroundColor:"test"});
 for(const [path,start,end] of [
  ["src/components/JobinCard.tsx","{showOwnerActions&&ownerQuickActions&&","{showOwnerActions&&!ownerQuickActions"],
  ["src/components/ProfileCommunityActions.tsx"," return <View>","  <ProfileOptionsDrawer visible={menuOpen}"]
 ]){
  const src=readFileSync(path,"utf8");const row=src.slice(src.indexOf(start),src.indexOf(end,src.indexOf(start)));
  assert.equal(row.split("profileActionSurface(").length-1,3);
  assert.equal(row.split("minHeight:actionHeight").length-1,3);
  assert.equal(row.split('pointerEvents="none"').length-1,3);
  assert.ok(row.includes("gap:PROFILE_CONTROL_RHYTHM.gap"));
  assert.equal((row.match(/size=\{PROFILE_CONTROL_RHYTHM.icon\*(scale|actionScale)\}/g)??[]).length,3);
 }
 for(const path of ["src/app/(tabs)/profile.tsx","src/app/jcard.tsx"]){
  const src=readFileSync(path,"utf8");assert.ok(src.includes("paddingBottom:PROFILE_CONTROL_RHYTHM.heroBottom"));
  assert.ok(src.includes("paddingHorizontal:PROFILE_CONTROL_RHYTHM.horizontalInset"));
  assert.ok(src.includes("PROFILE_CONTROL_RHYTHM.aboutTop"));
 }
});

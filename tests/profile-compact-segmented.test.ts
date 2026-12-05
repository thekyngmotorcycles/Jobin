import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {JOBEEN_CONTROL,PROFILE_SEGMENTED,PROFILE_CONTROL_RHYTHM,profileActionSurface} from "../src/theme/control-metrics.ts";
import {royalHiveTypography} from "../src/theme/typography.ts";
const shared=readFileSync("src/components/ProfileSharedSections.tsx","utf8");
const section=shared.slice(shared.indexOf("export function ProfileSectionTabs"),shared.indexOf("export type ProfileAboutSide"));
const about=shared.slice(shared.indexOf("export function ProfileAboutSelector"),shared.indexOf("export function ProfilePersonalContact"));
test("Compact track and moving pill preserve at least 48 dp hit geometry",()=>{
 const m=PROFILE_SEGMENTED;assert.equal(m.touchHeight,JOBEEN_CONTROL.touchTarget);assert.equal(m.touchHeight,48);
 assert.equal(PROFILE_CONTROL_RHYTHM.sectionTouchHeight-2*m.trackInset,44);assert.equal(PROFILE_CONTROL_RHYTHM.sectionTouchHeight-2*m.pillInset,36);
 assert.ok(m.pillInset>m.trackInset);
 for(const width of [320,360,390,402,440])for(const scale of [1,1.3,2]){
  const line=royalHiveTypography(width,true).lineHeight.segmented;
  const height=Math.max(PROFILE_CONTROL_RHYTHM.sectionTouchHeight,Math.ceil(line*scale)+2*m.textPadding);
  assert.ok(height>=48);assert.ok(height-2*m.pillInset>=line*scale);
  const half=(width-40-2*m.horizontalInset)/2;assert.ok(half>=48);
 }
});
test("Both selectors paint the background and selection inside independent touch rows",()=>{
 for(const source of [section,about]){
  assert.ok(source.includes(source===section?"minHeight:PROFILE_CONTROL_RHYTHM.sectionTouchHeight":"minHeight:PROFILE_CONTROL_RHYTHM.aboutTouchHeight"));
  assert.ok(source.includes("minWidth:JOBEEN_CONTROL.touchTarget"));
  assert.ok(source.includes("paddingVertical:PROFILE_SEGMENTED.textPadding"));
  const track=source===section?"PROFILE_SEGMENTED.trackInset":"PROFILE_CONTROL_RHYTHM.aboutTrackInset";
  const pill=source===section?"PROFILE_SEGMENTED.pillInset":"PROFILE_CONTROL_RHYTHM.aboutPillInset";
  const trackSource=source===section?shared.slice(shared.indexOf("function ProfileSectionTrack"),shared.indexOf("export function ProfileSectionTabs")):source;
  assert.ok(trackSource.includes(`top:${track},bottom:${track}`));
  assert.equal(source.split(`top:${pill},bottom:${pill}`).length-1,2);
  assert.ok(source.includes('pointerEvents="none"'));
  assert.ok(source.includes('useReducedMotion()'));
 }
 assert.ok(section.includes("alignItems:\"stretch\"")&&section.includes("<ScrollView horizontal"));
 assert.ok(about.includes("if(!personalAvailable||!businessAvailable)return null"));
 assert.ok(about.includes("outputRange:[0,half]")&&about.includes("width-2*PROFILE_SEGMENTED.horizontalInset"));
});

test("W2.2 spaces independent 52, 44 and 46 dp surfaces with at least 48 dp touch rows",()=>{
 const r=PROFILE_CONTROL_RHYTHM,m=PROFILE_SEGMENTED,h=JOBEEN_CONTROL.touchTarget;
 assert.equal(r.actionTouchHeight-2*r.actionInset,52);assert.equal(r.sectionTouchHeight-2*m.trackInset,44);
 assert.equal(r.aboutTouchHeight-2*r.aboutTrackInset,46);assert.equal(r.aboutTouchHeight-2*r.aboutPillInset,38);
 assert.ok([r.actionTouchHeight,r.sectionTouchHeight,r.aboutTouchHeight].every(n=>n>=h));
 assert.equal(r.actionRadius,20);assert.equal(r.icon,18);assert.equal(r.gap,8);
 assert.equal(r.cardActionGap+r.actionInset,20);
 assert.equal(m.trackInset+r.aboutTop+r.aboutTrackInset,16);
 assert.equal(m.trackInset+r.contentTop,16);
 assert.equal(r.aboutTrackInset+r.aboutAfter+r.gap,18);
 assert.equal(r.actionInset+r.heroBottom+m.outerVerticalPadding+m.trackInset,16);
 assert.equal(profileActionSurface("test",undefined,0.8).borderRadius,16);
 assert.deepEqual(profileActionSurface("test"),{position:"absolute",left:0,right:0,top:4,bottom:4,borderRadius:20,backgroundColor:"test"});
 for(const [path,start,end] of [
  ["src/components/JobinCard.tsx","{showOwnerActions&&ownerQuickActions&&","{showOwnerActions&&!ownerQuickActions"],
  ["src/components/ProfileCommunityActions.tsx"," return <View>","  <Modal visible={menuOpen}"]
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

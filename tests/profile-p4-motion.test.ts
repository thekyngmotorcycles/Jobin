import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path:string)=>readFileSync(path,"utf8");
test("Capsule animates position and width on UI thread before section render and retains target",()=>{
 const source=read("src/components/ProfileSharedSections.tsx");
 const tabs=source.slice(source.indexOf("export function ProfileSectionTabs"),source.indexOf("export type ProfileAboutSide"));
 assert.ok(tabs.includes("useAnimatedStyle"));
 assert.ok(tabs.includes("position.value=withTiming(nextLayout.x"));
 assert.ok(tabs.includes("pillWidth.value=withTiming(nextLayout.width"));
 assert.ok(!tabs.includes("useNativeDriver:false"));
 assert.ok(tabs.includes("old?.section===next&&old.x===nextLayout.x&&old.width===nextLayout.width"));
 assert.ok(tabs.includes("if(target)movePill(tab.id,target);onSelect(tab.id)"));
 assert.ok(tabs.includes('fontWeight:"600",opacity:0'));
 assert.ok(tabs.includes('fontWeight:adaptive&&!selected?"500":"600"'));
 assert.ok(tabs.includes("if(maxScroll>0)"));
});
test("Both profiles retain the approved parallax and do not reissue a scroll when already pinned",()=>{
 for(const path of ["src/app/(tabs)/profile.tsx","src/app/jcard.tsx"]){
  const page=read(path);
  assert.ok(page.includes("onProfileScroll=useMemo(()=>Animated.event"));
  assert.ok(page.includes("onScroll={onProfileScroll}"));
  assert.ok(page.includes("if(pinnedRef.current!==pinned)"));
  assert.ok(page.includes("webScrollRequest===handledWebScroll.current"));
  assert.ok(page.includes("if(tabOffset>0&&y>tabOffset+2)"));
  assert.ok(page.includes("else if(tabOffset>0&&y<tabOffset-2)"));
  assert.ok(page.includes("scrollTo({y:tabOffset,animated:false})"));
  assert.ok(page.includes("Animated.multiply(profileScrollY,0.5)"));
 }
});

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {videoFormatOrder} from "../src/lib/video-section-preference.ts";
import {VIDEO_NAVIGATION,videoNavigationGeometry,videoCatalogGeometry} from "../src/theme/video-navigation.ts";
const read=(path:string)=>readFileSync(path,"utf8");
test("Videos geometry preserves icon scale, aligned centers and non-overlapping hit areas at all reference widths",()=>{
 assert.equal(VIDEO_NAVIGATION.icon,20);assert.equal(VIDEO_NAVIGATION.touch,48);
 for(const [width,font,available] of [[320,12,208],[360,13,248],[402,14,290]]){
  const g=videoNavigationGeometry(width);
  assert.equal(g.fontSize,font);assert.equal(g.selectorWidth,available);
  assert.equal(g.rowHeight,56);assert.equal(g.center,28);
  assert.deepEqual(g.centers,[28,76,124]);assert.equal(g.railWidth,56);
 }
 const accessible=videoNavigationGeometry(320,2.5,10,12);
 assert.ok(accessible.rowHeight>56);assert.equal(accessible.selectorWidth,186);
 assert.equal(accessible.centers[2]-accessible.centers[1],48);
});
test("all three video destinations share the fixed rail and only the selector scrolls",()=>{
 const bar=read("src/components/FeedTopBar.tsx");
 for(const section of ["streams","videos","academy"]){
  const screen=read("src/app/(tabs)/"+section+".tsx");
  assert.ok(screen.includes('<FeedTopBar section="'+section+'"'));
  if(section!=="videos"){assert.ok(screen.includes("useVideoCatalogLayout()"));assert.ok(screen.includes("style={layout.scrollStyle}"));assert.ok(screen.includes("onRailExpandedChange={layout.onRailExpandedChange}"));assert.doesNotMatch(screen,/marginLeft:inset.left\+nav.railWidth/);}
 }
 assert.deepEqual(videoFormatOrder("videos",false),["videos","streams","academy"]);
 assert.deepEqual(videoFormatOrder("academy",false),["academy","streams","videos"]);
 assert.deepEqual(videoFormatOrder("academy",true),["streams","videos","academy"]);
 assert.ok(bar.includes("top:touch*index"));
 assert.ok(bar.includes("top:g.centers[0]-touch/2"));
 assert.ok(bar.includes('name="search-outline" size={icon}'));
 assert.ok(bar.includes("horizontal showsHorizontalScrollIndicator={false}"));
 assert.doesNotMatch(bar,/TopNavigationFade|SatinNavigationSurface|adjustsFontSizeToFit/);
 assert.ok(bar.includes('pointerEvents="box-none"'));
 assert.ok(bar.includes("expanded=formatsPinned||opened"));
 assert.ok(bar.includes("duration:reduceMotion?0:180"));
 assert.ok(bar.includes("importantForAccessibility={available?"));
 assert.ok(bar.includes("setFormatsPinned(!formatsPinned)"));
 assert.ok(bar.includes("disabled={academy}"));
 assert.ok(read("src/app/(tabs)/videos.tsx").includes("active={focused && active === index}"));
 assert.doesNotMatch(bar,/fetch\(|useVideoPlayer|VideoView|AsyncStorage/);
});

test("Only Flash category row moves with native scroll; rail and bottom navigation stay independent",()=>{
 const bar=read("src/components/FeedTopBar.tsx"),videos=read("src/app/(tabs)/videos.tsx");
 assert.ok(videos.includes("Animated.diffClamp("));
 assert.ok(videos.includes("useNativeDriver:true"));
 assert.ok(videos.includes("next>lastPage.current"));
 assert.ok(bar.includes("translateY:move"));
 assert.ok(bar.includes("accessibilityElementsHidden={hidden}"));
 assert.ok(bar.includes("onRevealHeader?.()"));
 assert.doesNotMatch(bar,/LinearGradient|RadialGradient|WORK_FILTERS|indicator/);
});

test("Live and Academy reclaim symmetric content width when collapsed while expanded rail has its own safe target area",()=>{
 for(const width of [320,360,402,440])for(const fontScale of [1,2]){
  const collapsed=videoCatalogGeometry(width,fontScale,0,0,false),expanded=videoCatalogGeometry(width,fontScale,0,0,true);
  assert.equal(collapsed.left,collapsed.right);assert.equal(expanded.left-collapsed.left,56);assert.equal(expanded.right,collapsed.right);assert.equal(expanded.top,collapsed.top);
  assert.ok((width-2*collapsed.padding-collapsed.gap)/2>=140);
 }
 const inset=videoCatalogGeometry(402,1,9,13,false);assert.equal(inset.left,9);assert.equal(inset.right,13);
 const bar=read("src/components/FeedTopBar.tsx");assert.match(bar,/formatsPinned\|\|railExpanded/);assert.match(bar,/onRailExpandedChange\?\.\(focused&&expanded\)/);
 const cards=read("src/components/StreamGrid.tsx");assert.match(cards,/LinearGradient/);assert.match(cards,/royalHiveTypography\(width,true\)/);assert.match(cards,/numberOfLines=\{3\}/);assert.match(cards,/numberOfLines=\{2\}/);assert.match(cards,/width>=1000\?4:width>=700\?3:2/);
});

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {BOTTOM_NAVIGATION_SATIN_STOPS} from "../src/theme/navigation-fade.ts";
import {themeTokens} from "../src/theme/palettes.ts";
import {opacity,rgba,composite,contrastRatio} from "../src/theme/color.ts";
import {videoFormatOrder} from "../src/lib/video-section-preference.ts";
import {VIDEO_NAVIGATION,videoNavigationGeometry,videoCatalogGeometry,VIDEO_FORMAT_BUBBLE} from "../src/theme/video-navigation.ts";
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
  if(section!=="videos"){assert.ok(screen.includes("useVideoCatalogLayout()"));assert.ok(screen.includes("style={layout.scrollStyle}"));assert.ok(screen.includes("<ScrollView onScrollBeginDrag={dismiss.onScrollBeginDrag} style={layout.scrollStyle}"));assert.match(screen,/onStartShouldSetResponderCapture=\{dismiss\.onStartShouldSetResponderCapture\}/);assert.doesNotMatch(screen,/marginLeft:inset.left\+nav.railWidth/);}
 }
 assert.deepEqual(videoFormatOrder("videos"),["videos","streams","academy"]);
 assert.deepEqual(videoFormatOrder("academy"),["academy","streams","videos"]);
 assert.deepEqual(videoFormatOrder("streams"),["streams","videos","academy"]);
 assert.ok(bar.includes("top:touch*index"));
 assert.ok(bar.includes("top:g.centers[0]-touch/2"));
 assert.ok(bar.includes('name="search-outline" size={icon}'));
 assert.ok(bar.includes("horizontal showsHorizontalScrollIndicator={false}"));
 assert.doesNotMatch(bar,/TopNavigationFade|adjustsFontSizeToFit/);
 assert.ok(bar.includes('pointerEvents="box-none"'));
 assert.ok(bar.includes("expanded=focused&&formatMenuSection===props.section"));
 assert.ok(bar.includes("duration:reduceMotion?0:VIDEO_FORMAT_BUBBLE.duration"));
 assert.ok(bar.includes("importantForAccessibility={available?"));
 assert.doesNotMatch(bar,/formatsPinned|setFormatsPinned|pin-outline|chevron-down/);
 assert.ok(bar.includes('accessibilityLabel="Buscar"'));assert.doesNotMatch(bar,/disabled=\{academy\}/);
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

test("Live and Academy keep symmetric content geometry independent of the format overlay",()=>{
 for(const width of [320,360,402,440])for(const fontScale of [1,2]){
  const collapsed=videoCatalogGeometry(width,fontScale,0,0);
  assert.equal(collapsed.left,collapsed.right);assert.equal(collapsed.left,0);
  assert.ok((width-2*collapsed.padding-collapsed.gap)/2>=140);
 }
 const inset=videoCatalogGeometry(402,1,9,13);assert.equal(inset.left,9);assert.equal(inset.right,13);
 const bar=read("src/components/FeedTopBar.tsx");assert.doesNotMatch(bar,/onRailExpandedChange|railExpanded|formatsPinned/);
 const cards=read("src/components/StreamGrid.tsx");assert.match(cards,/LinearGradient/);assert.match(cards,/royalHiveTypography\(width,true\)/);assert.match(cards,/numberOfLines=\{3\}/);assert.match(cards,/numberOfLines=\{2\}/);assert.match(cards,/width>=1000\?4:width>=700\?3:2/);
});

test("Format bubble occupies three 48 dp cells, no arrow or pin, and outside touches keep their action",()=>{
 assert.equal(VIDEO_FORMAT_BUBBLE.collapsedHeight,48);assert.equal(VIDEO_FORMAT_BUBBLE.expandedHeight,144);assert.equal(VIDEO_FORMAT_BUBBLE.radius,22);assert.equal(VIDEO_FORMAT_BUBBLE.duration,180);
 const bar=read("src/components/FeedTopBar.tsx"),provider=read("src/state/VideoSectionNavigation.tsx");
 assert.match(bar,/<View pointerEvents="none" accessible=\{false\} testID="video-format-bubble"/);
 assert.match(bar,/toggleFormatMenu\(section\)/);assert.match(bar,/closeFormats\(\);\s*if\(section==="academy"\)/);
 assert.match(bar,/dismiss\(\);return false/);assert.match(bar,/closeFormats\(\);item\.select\(\)/);assert.match(bar,/closeFormats\(\);props\.onSearch\(\)/);
 assert.match(provider,/useEffect\(\(\)=>\{closeFormats\(\);\},\[path,authKey,closeFormats\]\)/);
 for(const section of ["streams","academy","videos"]){const screen=read("src/app/(tabs)/"+section+".tsx");assert.match(screen,/useVideoFormatDismiss\(\)/);assert.doesNotMatch(screen,/onRailExpandedChange|formatsPinned/);}
 assert.match(read("src/app/(tabs)/videos.tsx"),/dismiss\.onScrollBeginDrag\(\);setHeaderRevealed\(false\)/);
});

test("Selector paint fills the animated capsule and is independently 85% opaque in either theme",()=>{
 const bubble=VIDEO_FORMAT_BUBBLE,bar=read("src/components/FeedTopBar.tsx");
 assert.equal(bubble.opacity,.85);
 assert.deepEqual(BOTTOM_NAVIGATION_SATIN_STOPS.map(s=>s.opacity),[.72,.68,.72]);
 const surface=bar.slice(bar.indexOf('testID="video-format-bubble"'),bar.indexOf("{destinations.map"));
 assert.match(surface,/position:"absolute",left:VIDEO_FORMAT_BUBBLE.inset,right:VIDEO_FORMAT_BUBBLE.inset/);
 assert.match(surface,/top:VIDEO_FORMAT_BUBBLE.inset,bottom:VIDEO_FORMAT_BUBBLE.inset/);
 assert.match(surface,/borderRadius:VIDEO_FORMAT_BUBBLE.radius,backgroundColor:opacity\(colors.paper,VIDEO_FORMAT_BUBBLE.opacity\)/);
 assert.match(bar,/height:expansion.interpolate\(\{inputRange:\[0,1\],outputRange:\[VIDEO_FORMAT_BUBBLE.collapsedHeight,VIDEO_FORMAT_BUBBLE.expandedHeight\]\}\)/);
 assert.doesNotMatch(bar,/SatinNavigationSurface|<Svg|LinearGradient/);
 for(const height of [48,72,96,120,144]){
  const paintedHeight=height-2*bubble.inset;
  assert.ok(paintedHeight>=2*bubble.radius);
 }
 for(const index of [0,1,2]){
  const center=(index+.5)*VIDEO_NAVIGATION.touch,half=VIDEO_NAVIGATION.icon/2;
  assert.ok(center-half>=bubble.inset&&center+half<=bubble.expandedHeight-bubble.inset);
 }
 for(const mode of ["light","dark"] as const){
  const colors=themeTokens(mode),fill=opacity(colors.paper,bubble.opacity);
  assert.ok(Math.abs(rgba(fill)[3]-.85)<1/255);
  for(const background of ["#000000","#ffffff"])assert.ok(contrastRatio(colors.navIcon,composite(fill,background))>=4.5);
 }
});

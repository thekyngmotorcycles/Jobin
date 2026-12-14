import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {playbackFraction,playbackTime,seekPosition} from "../src/lib/video-progress.ts";
import {themeTokens} from "../src/theme/palettes.ts";
import {rgba} from "../src/theme/color.ts";
import {FLASH_PLAYER,flashPlayerGeometry,flashStatusGeometry} from "../src/theme/flash-player.ts";

test("seek uses clip duration and clamps both boundaries, including invalid metadata",()=>{
 assert.equal(seekPosition(75,300,120),30);
 assert.equal(seekPosition(-1,300,120),0);
 assert.equal(seekPosition(350,300,120),120);
 assert.equal(seekPosition(50,0,120),0);
 assert.equal(seekPosition(50,100,Infinity),0);
 assert.equal(playbackFraction(2,0),0);
 assert.equal(playbackTime(125.8),"2:05");
 assert.equal(playbackTime(NaN),"0:00");
});
test("Royal Hive watermark gold uses the same hue as the solid active state",()=>{
 for(const theme of ["light","dark"] as const){
  const c=themeTokens(theme);
  const rest=rgba(c.mediaProgress),active=rgba(c.mediaProgressActive);
  assert.deepEqual(rest.slice(0,3),active.slice(0,3));
  assert.ok(rest[3]>.4&&rest[3]<.5);
  assert.equal(active[3],1);
 }
});
test("Flashes keeps scrubbing distinct from paging and the global navigation",()=>{
 const controls=readFileSync("src/components/VideoPlaybackControls.tsx","utf8");
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 const videos=readFileSync("src/app/(tabs)/videos.tsx","utf8");
 const layout=readFileSync("src/app/(tabs)/_layout.tsx","utf8");
 assert.match(controls,/player\.currentTime=next/);
 assert.match(controls,/onResponderTerminate/);
 assert.match(controls,/accessibilityRole="adjustable"/);
 assert.match(controls,/FLASH_PROGRESS_HEIGHT=48/);
 assert.match(videos,/scrollEnabled=\{scrubbingId===null\}/);
 assert.doesNotMatch(feed,/navClearance\+FLASH_PROGRESS_HEIGHT/);
 assert.match(feed,/bottom=\{g.progressBottom\}/);
 assert.match(controls,/shown=paused\|\|revealed/);
 assert.match(controls,/if\(!active\|\|!shown\)return/);
 assert.match(controls,/seekIntent.current=shown/);
 assert.match(feed,/bindPlaybackLifecycle/);
 assert.doesNotMatch(layout,/FLASH_NAV_HANDLE_HEIGHT|flashExpanded|flashOffset|flash-navigation/);
 assert.match(layout,/key="fixed-navigation"/);
 assert.match(layout,/desktop\|\|keyboardVisible\?null:homeFeed\?/);
 const navigation=readFileSync("src/theme/navigation.ts","utf8");
 assert.match(navigation,/useFlashNavigationClearance\(\)\{return useTabClearance\(\)\.barHeight;\}/);
});

test("Compact Flash layout preserves 48 dp controls, equal rail spacing and no permanent progress reservation",()=>{
 assert.equal(FLASH_PLAYER.avatar,36);assert.equal(FLASH_PLAYER.action,24);assert.equal(FLASH_PLAYER.audio,26);assert.equal(FLASH_PLAYER.touch,48);
 for(const height of [560,720,840])for(const inset of [0,24,34]){
  const nav=60+inset,top=84,g=flashPlayerGeometry(height,nav,top,96);
  assert.equal(g.railHeight,288);assert.ok(g.railTop>=top);assert.ok(g.railTop+g.railHeight<=height-nav);
  assert.equal(g.infoBottom,nav+4);assert.equal(g.progressBottom,g.infoBottom+96);
 }
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 assert.match(feed,/size=\{FLASH_PLAYER.avatar\} framed=\{false\}/);
 assert.doesNotMatch(feed,/professionals\.find|score\.toFixed|SoundLine|★/);
 assert.match(feed,/numberOfLines=\{1\}/);
 assert.match(feed,/DEMO · INTERACCIONES DE EJEMPLO/);
});
test("Home contextual entry returns to the same tab without using an arbitrary back route",()=>{
 const provider=readFileSync("src/state/VideoSectionNavigation.tsx","utf8"),home=readFileSync("src/app/(tabs)/index.tsx","utf8"),bar=readFileSync("src/components/FeedTopBar.tsx","utf8");
 assert.match(home,/openHomeFlash\(card.post.postId\)/);
 assert.match(provider,/homeOrigin===authKey/);
 assert.match(provider,/setHomeOrigin\(null\);router.navigate\("\/\(tabs\)"\)/);
 assert.match(bar,/accessibilityLabel="Volver a Casa"/);
 assert.match(provider,/videoSectionForPath\(path\)!=="videos"\)setHomeOrigin\(null\)/);
});

test("Refined rail keeps six equal touch cells and scrolls within the available height at larger font scales",()=>{
 for(const height of [320,569,780,874])for(const scale of [1,1.5,2.5]){
  const nav=60,top=84,g=flashPlayerGeometry(height,nav,top,96,scale);
  assert.ok(g.railCellHeight>=48);
  assert.ok(g.railHeight<=g.railCellHeight*6);
  assert.ok(g.railTop>=top&&g.railTop+g.railHeight<=height-nav);
  assert.equal(g.infoBottom,nav+4);assert.equal(g.progressBottom,nav+4+96);
  if(scale===1)assert.equal(g.railCellHeight,48);
 }
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 assert.match(feed,/scrollEnabled=\{g.railHeight<g.railCellHeight\*FLASH_PLAYER.railCells\}/);
 assert.match(feed,/size=\{FLASH_PLAYER.audio\} icon=\{muted\?"volume-mute-outline":"volume-high-outline"\}/);
 assert.doesNotMatch(feed,/mediaDiscLine/);
 assert.match(feed,/justifyContent:expanded\?"flex-start":"center"/);
 assert.match(feed,/minHeight:Math.max\(48,typography.lineHeight.caption\*fontScale\+4\)/);
 assert.match(feed,/DEMO · INTERACCIONES DE EJEMPLO/);
});
test("Loading and recoverable error use the safe video content area without reserving progress or hiding retry",()=>{
 for(const height of [569,780,874])for(const inset of [0,24])for(const home of [false,true])for(const disclosure of [false,true]){
  const nav=60+inset,info=96,g=flashStatusGeometry(height,nav,info,inset,home,disclosure);
  assert.ok(g.top>=inset+92);
  assert.equal(g.bottom,nav+4+info);assert.equal(g.top+g.height+g.bottom,height);
  assert.ok(g.height>=150);
 }
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 assert.match(feed,/top:statusLayout.top,bottom:statusLayout.bottom,alignItems:"center",justifyContent:"center"/);
 assert.match(feed,/onPress=\{onRetry\}/);assert.match(feed,/mediaState==="loading"/);
 assert.doesNotMatch(feed,/top:"37%"/);
 assert.match(feed,/size=\{34\} framed=\{false\}/);
 assert.match(feed,/accessibilityLabel="Escribir comentario"/);
});

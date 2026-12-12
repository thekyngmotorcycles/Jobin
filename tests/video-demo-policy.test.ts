import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {videoDemoAllowed,demoWebFlag,demoPlaybackState} from "../src/lib/video-demo-policy.ts";
import {bindPlaybackLifecycle,type PlaybackState} from "../src/lib/playback-lifecycle.ts";
import {contrastRatio} from "../src/theme/color.ts";
import {ROYAL_HIVE_PALETTE,themeTokens} from "../src/theme/palettes.ts";
test("Video demo fixtures fail closed outside development and preview",()=>{
 assert.equal(videoDemoAllowed(false,"android","development",undefined),true);
 for(const channel of [null,undefined,"production","security-pilot","unknown"])assert.equal(videoDemoAllowed(false,"android",channel,"1"),false);
 assert.equal(videoDemoAllowed(false,"web",null,"1"),true);
 assert.equal(videoDemoAllowed(false,"web","development",undefined),false);
 assert.equal(videoDemoAllowed(true,"web",null,undefined),true);
 for(const branch of ["development","test/web-device-viewer","fix/video-demo-playback","fix/video-catalog-layout","sync/viewer-video-fix1","sync/viewer-video-fix2","fix/video-unified-search","sync/viewer-video-fix3","fix/flash-player-refinement","sync/viewer-video-fix4","fix/video-selector-opacity","sync/viewer-video-selector-opacity"]){
  assert.equal(demoWebFlag("preview",branch),"1");assert.equal(demoWebFlag("production",branch),"0");
 }
 for(const branch of ["main","unknown",undefined])assert.equal(demoWebFlag("preview",branch),"0");
});
test("Playback state distinguishes loading, recoverable errors and duration limit",()=>{
 assert.equal(demoPlaybackState("idle",0),"loading");assert.equal(demoPlaybackState("loading",0),"loading");
 assert.equal(demoPlaybackState("error",4),"error");assert.equal(demoPlaybackState("readyToPlay",4),"ready");
 assert.equal(demoPlaybackState("readyToPlay",181),"limit");
 for(const mode of ["light","dark"] as const){
  const bg=ROYAL_HIVE_PALETTE[mode].media;
  assert.ok(contrastRatio("#FFFFFF",bg)>=4.5);assert.ok(contrastRatio(themeTokens(mode).mediaTabMuted,bg)>=4.5);
 }
});
test("Local MP4 fixture is small, bundled, and no demo route exposes it outside development",()=>{
 const file=readFileSync("assets/demo/flash-test.mp4");
 assert.equal(file.toString("ascii",4,8),"ftyp");assert.ok(file.length<10000);
 assert.ok(file.includes(Buffer.from("avc1")));assert.ok(file.includes(Buffer.from("mdat")));
 const read=(p:string)=>readFileSync(p,"utf8");
 for(const path of ["src/app/(tabs)/index.tsx","src/app/(tabs)/videos.tsx","src/app/(tabs)/streams.tsx","src/app/search.tsx","src/app/stream/[id].tsx","src/app/creator/[id].tsx","src/components/FeedVideo.tsx"])assert.match(read(path),/videoDemoEnabled/);
 const feed=read("src/components/FeedVideo.tsx");
 assert.match(feed,/useVideoPlayer\(videoDemoAsset/);
 assert.doesNotMatch(feed,/useVideoPlayer\(clip.video/);
 assert.match(feed,/key=\{props.clip.postId\+":"\+attempt\}/);
 assert.match(feed,/backgroundColor:media,overflow:"hidden"/);
 assert.match(feed,/opacity:ready\?1:0/);
 assert.match(feed,/onPress=\{onRetry\}/);
 assert.match(feed,/active&&ready&&!sheet&&!shareOpen&&<FlashProgress/);
 assert.match(read("src/app/(tabs)/videos.tsx"),/No hay Flashes disponibles/);
});

test("Demo sharing retains the contextual title and author but provides no public or external video link",()=>{
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 assert.match(feed,/contentTitle="Compartir video"/);
 assert.match(feed,/Video de prueba de @.*clip\.handle.*solo desarrollo/);
 assert.doesNotMatch(feed,/clip\.video|jobin:\/\/videos|link=\{/);
});

test("Quote preview stays inside the development media gates and pauses playback until dismissed",()=>{
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 const live=readFileSync("src/app/stream/[id].tsx","utf8");
 const profile=readFileSync("src/app/creator/[id].tsx","utf8");
 assert.match(feed,/if\(!videoDemoEnabled\)return null/);
 assert.match(live,/if\(!videoDemoEnabled\|\|!room\)/);
 assert.match(profile,/if\(!videoDemoEnabled\|\|!clip\)/);
 assert.match(feed,/playing=active&&ready&&!paused&&!sheet&&!shareOpen/);
 assert.match(feed,/bindPlaybackLifecycle\(player,playing,AppState.currentState/);
 assert.match(feed,/active&&sheet==="quote"&&<QuoteRequestSheet/);
 assert.match(feed,/if\(!active\)setSheet\(current=>current==="quote"\?null:current\)/);
 assert.match(live,/bindPlaybackLifecycle\(player,focused&&!quoteOpen,AppState.currentState/);
 assert.match(live,/focused&&quoteOpen&&<QuoteRequestSheet/);
 assert.match(live,/if\(!focused\)setQuoteOpen\(false\)/);
 const calls:string[]=[];
 let listener:(state:PlaybackState)=>void=()=>{};
 const subscribe=(next:(state:PlaybackState)=>void)=>{listener=next;return()=>{listener=()=>{};};};
 const player={play:()=>calls.push("play"),pause:()=>calls.push("pause")};
 let dispose=bindPlaybackLifecycle(player,true,"active",subscribe);
 dispose();
 dispose=bindPlaybackLifecycle(player,false,"active",subscribe);
 listener("background");listener("active");dispose();
 assert.deepEqual(calls,["play","pause","pause","pause"]);
 dispose=bindPlaybackLifecycle(player,true,"active",subscribe);
 assert.equal(calls.at(-1),"play");
 dispose();
 const count=calls.length;listener("active");assert.equal(calls.length,count);
});

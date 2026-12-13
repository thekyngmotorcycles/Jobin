import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHomePhotoWindow} from "../src/lib/home-photo-window.ts";

test("Android Casa opens only the initial window and the next viewport of public photos",()=>{
 const window=createHomePhotoWindow();
 const loaded:number[]=[];
 for(let i=0;i<54;i++)window.measure({},i*300,300,()=>loaded.push(i));
 window.setHeight(560);
 assert.deepEqual([...loaded],[]);
 window.setSectionTop(400);
 assert.deepEqual([...loaded],[0,1,2]);
 window.scroll(900);
 assert.deepEqual([...loaded],[0,1,2,3,4,5]);
 window.scroll(9000);
 assert.ok(loaded.includes(29));
 assert.ok(!loaded.includes(18),"fast jump does not download every intervening image");
 window.scroll(0);
 assert.equal(loaded.filter(i=>i===0).length,1,"scrolling back does not remount started photos");
 assert.ok(!loaded.includes(53));
});

test("layout and viewport changes unlock nearby rows; removed rows cannot start loading",()=>{
 const window=createHomePhotoWindow(),loaded:string[]=[];
 const removed={},kept={};
 window.measure(removed,1400,150,()=>loaded.push("removed"));
 window.measure(kept,2000,150,()=>loaded.push("stale layout"));
 window.measure(kept,1000,150,()=>loaded.push("kept"));
 window.forget(removed);
 window.setSectionTop(240);
 window.setHeight(530);
 assert.deepEqual([...loaded],[]);
 window.setHeight(640);
 window.scroll(1500);
 assert.deepEqual([...loaded],["kept"]);
});

test("only Casa's public Android thumbnails opt in; tile geometry, viewer, and URL authorization stay independent",()=>{
 const home=readFileSync("src/app/(tabs)/index.tsx","utf8");
 const feed=readFileSync("src/components/HomePublishedPosts.tsx","utf8");
 const gallery=readFileSync("src/components/PostPhotoGallery.tsx","utf8");
 assert.match(home,/Platform\.OS==="android"\?createHomePhotoWindow/);
 assert.match(feed,/androidPhotos&&post\.kind==="photos"&&post\.publicPhotoBucket&&post\.photoUrls\.length/);
 assert.match(feed,/<View key=\{post.id\}>\{content\(true\)\}/);
 assert.match(gallery,/loadThumbnails=true/);
 assert.match(gallery,/photos\[tile.index\]\?\(!loadThumbnails\?null:/);
 assert.match(gallery,/await assertMessageScope\(captured\)/);
 assert.match(gallery,/<ZoomPhoto key=\{selected\} uri=\{photos\[selected\]\}/);
});

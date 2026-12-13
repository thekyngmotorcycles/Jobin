import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createHomeFeedWindow,HOME_FEED_INITIAL_ROWS,HOME_FEED_NEXT_ROWS} from "../src/lib/home-feed-window.ts";

test("Casa adds at most one extra group per layout and clears pending work when leaving",()=>{
 const window=createHomeFeedWindow();
 let count=HOME_FEED_INITIAL_ROWS;
 const reveal=()=>{count+=HOME_FEED_NEXT_ROWS;};
 window.setHeight(500);
 window.measure("A",2600,reveal);
 window.scroll(1500);
 assert.equal(count,8);
 window.scroll(1600);
 assert.equal(count,16);
 window.scroll(3100);
 assert.equal(count,16,"no layout for the newly added rows yet");
 window.measure("A",3800,reveal);
 assert.equal(count,24,"continues if the new layout also ends near the viewport");
 window.measure("A",6000,reveal);
 window.clear();
 window.scroll(5500);
 assert.equal(count,24,"losing focus cancels pending rendering");
});

test("Casa orders and filters its authorized page before mounting the first group",()=>{
 const feed=readFileSync("src/components/HomePublishedPosts.tsx","utf8");
 assert.ok(feed.indexOf("posts.filter")<feed.indexOf("visible.slice(0,limit)"));
 assert.ok(feed.indexOf("a.id===featuredPostId")<feed.indexOf("visible.slice(0,limit)"));
 assert.ok(feed.includes("scope&&mounted.map"));
 assert.match(feed,/\(!feedWindow\|\|!loading&&!waitingAudience&&!more\)&&children/);
 assert.match(feed,/revision\.current\+\+;setScope\(null\);setPosts\(\[\]\);setSavedIds\(\[\]\);feedWindow\?\.clear\(\);/);
 assert.ok(feed.includes("const [loaded,hidden,savedPosts]=await Promise.all("));
});


test("a deep scroll is restored only after a fresh matching view has enough rows",()=>{
 const restored:number[]=[];
 let reveals=0;
 const w=createHomeFeedWindow(y=>restored.push(y));
 w.setHeight(500);
 w.measure("A/all",9500);
 w.scroll(7600);
 w.clear();w.scroll(0); // native/browser viewport may collapse while no rows are authorized
 assert.equal(restored.length,0);
 w.measure("A/all",2400,()=>reveals++);
 assert.equal(reveals,1);
 assert.equal(restored.length,0);
 w.measure("A/all",8500);
 assert.deepEqual(restored,[7600]);
 w.clear();w.scroll(0);
 w.measure("B/all",8500);
 assert.deepEqual(restored,[7600],"no offset from another account session");
 w.scroll(3500);w.clear();w.jumpToTop();
 w.measure("B/all",8500);
 assert.deepEqual(restored,[7600],"publishing stays at the top");
});

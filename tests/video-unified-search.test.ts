import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {SEARCH_KINDS,searchKindForMode,isMediaSearchKind,searchKindLabel,searchPlaceholder,academySearchResults,emptyMediaSearchMessage,emptyVideoFeedMessage,mediaQueryMatches} from "../src/lib/video-search.ts";
import {visiblePosts,FEED_POSTS} from "../src/lib/feed.ts";
import {visibleStreams,LIVE_STREAMS} from "../src/lib/streams.ts";
const read=(p:string)=>readFileSync(p,"utf8");
test("All video sections enter the same enabled contextual search and preserve access to other categories",()=>{
 assert.deepEqual(["live","flash","academy",undefined].map(searchKindForMode),["Streams","Flashes","JAcademy","Todo"]);
 assert.ok(SEARCH_KINDS.includes("JAcademy"));assert.equal(searchKindLabel("Streams"),"En vivo");assert.equal(searchPlaceholder("JAcademy"),"Buscar cursos");
 for(const [section,mode] of [["streams","live"],["videos","flash"],["academy","academy"]])assert.ok(read("src/app/(tabs)/"+section+".tsx").includes('params:{mode:"'+mode+'"}'));
 const header=read("src/components/FeedTopBar.tsx");assert.match(header,/accessibilityLabel="Buscar"/);assert.match(header,/closeFormats\(\);props.onSearch\(\)/);assert.doesNotMatch(header,/disabled=\{academy\}/);
 const search=read("src/app/search.tsx");assert.match(search,/SEARCH_KINDS.map/);assert.match(search,/searchKindForMode\(mode\)/);assert.match(search,/viewMode==="map"&&!mediaKind/);assert.match(search,/respectJCardVisibility/);assert.match(search,/framed=\{false\}/);assert.match(search,/readRecentSearches\(scope.owner,scope\)/);
 assert.match(read("src/components/PersistentBottomTabs.tsx"),/pathname==="\/search"&&isMediaSearchKind\(searchKindForMode\(mode\)\)\?"videos"/);
});
test("Academy is searchable but returns no fictional training records",()=>{
 for(const q of ["","soldadura","electricidad","cualquier curso"])assert.deepEqual(academySearchResults(q),[]);
 assert.ok(isMediaSearchKind("JAcademy"));assert.ok(!isMediaSearchKind("Empresas"));
 assert.match(emptyMediaSearchMessage("JAcademy"),/No se encontraron cursos/);
});
test("Live and Flash Following, Local and For You are independent and fail honestly when city is unset",()=>{
 assert.equal(visiblePosts("Following",[]).length,0);assert.equal(visibleStreams("Following",[],"Miami").length,0);
 const followed=visiblePosts("Following",["ana"],"","Orlando");assert.ok(followed.length>0&&followed.every(x=>x.creatorId==="ana"));
 const followedRooms=visibleStreams("Following",["ana"],"Orlando");assert.ok(followedRooms.length>0&&followedRooms.every(x=>x.hostId==="ana"));
 for(const city of ["","Todas","Desconocida"]){assert.equal(visiblePosts("Local",["ana"],"",city).length,0);assert.equal(visibleStreams("Local",["ana"],city).length,0);}
 const local=visiblePosts("Local",[],"","miami");assert.ok(local.length>0&&local.every(p=>p.city==="Miami"));
 const rooms=visibleStreams("Local",[],"miami");assert.ok(rooms.length>0&&rooms.every(r=>r.city==="Miami"));
 assert.equal(visiblePosts("Para ti",[]).length,FEED_POSTS.length);assert.equal(visibleStreams("Para ti",[],"Todas").length,LIVE_STREAMS.length);
 assert.match(emptyVideoFeedMessage("Local","Todas","Flashes"),/ciudad seleccionada/);
 assert.match(emptyVideoFeedMessage("Following","Miami","transmisiones"),/cuentas que sigues/);
});
test("Local demo search handles accents, usernames, cities and multiple terms without dropping professions",()=>{
 assert.ok(mediaQueryMatches("marcos studio305",["Marcos Díaz","marcos.studio305"]));
 assert.ok(mediaQueryMatches("barbero Miami",["Barber","Miami"]));
 assert.ok(!mediaQueryMatches("barbero Miami",["Designer","Miami"]));
 assert.ok(visiblePosts("Para ti",[],"Sofia Torres").length>0);
 const rooms=visibleStreams("Para ti",[],"Todas","barbero Miami");assert.ok(rooms.length>0&&rooms.every(x=>x.hostId==="marcos"));
 assert.equal(visibleStreams("Para ti",[],"Todas","imposible").length,0);
});

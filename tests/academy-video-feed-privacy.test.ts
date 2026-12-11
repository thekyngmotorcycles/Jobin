import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createVideoSectionPreference,videoSectionForPath,videoSectionRoute} from "../src/lib/video-section-preference.ts";
const read=(path:string)=>readFileSync(path,"utf8");
test("Academy is an internal Videos destination, not a sixth bottom navigation item",()=>{
 const tabs=read("src/app/(tabs)/_layout.tsx"),bar=read("src/components/FeedTopBar.tsx");
 assert.ok(tabs.includes('<Tabs.Screen name="academy" options={{href:null,lazy:true}}/>'));
 assert.match(tabs,/pathname==="\/academy"\|\|pathname.endsWith\("\/academy"\)\?"videos"/);
 assert.ok(bar.includes('academy:"Abrir JAcademy"'));
 assert.equal(videoSectionForPath("/academy"),"academy");
 assert.equal(videoSectionForPath("/(tabs)/academy"),"academy");
 assert.equal(videoSectionRoute("academy"),"/(tabs)/academy");
});
test("Academy section preference is scoped and Live remains the initial fallback",async()=>{
 const memory=new Map<string,string>();
 const pref=createVideoSectionPreference({getItem:async k=>memory.get(k)??null,setItem:async(k,v)=>{memory.set(k,v);}},async()=>{});
 const a={owner:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",session:"a"},b={owner:"bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",session:"b"};
 assert.equal(await pref.read(a),"streams");
 await pref.write(a,"academy");
 assert.equal(await pref.read(a),"academy");
 assert.equal(await pref.read(b),"streams");
});
test("Panel opens the single Academy library only after workspace authorization and no training engine is simulated",()=>{
 const screen=read("src/app/(tabs)/academy.tsx"),panel=read("src/app/panel-module.tsx");
 assert.ok(panel.indexOf('if(item.id==="courses")')>panel.indexOf("if(!item||!workspace.scope)"));
 assert.ok(panel.includes('params:{view:"courses"}'));
 assert.ok(screen.includes("ProfileTypographyScope"));
 assert.ok(screen.includes("ProfileSegmentedSelector"));
 assert.ok(screen.includes("if(!focused||!session)"));
 assert.ok(screen.includes("Catálogo en preparación"));
 assert.ok(screen.includes('params:{mode:"academy"}'));assert.doesNotMatch(read("src/components/FeedTopBar.tsx"),/disabled=\{academy\}/);
 assert.doesNotMatch(screen,/fetch\(|supabase|VideoView|createPlayer|setInterval|AsyncStorage|payment/);
});

test("Academy preference rejects a revoked session before reading or writing media navigation data",async()=>{
 const a={owner:"aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",session:"a"};
 let active="a",reads=0,writes=0;
 const pref=createVideoSectionPreference({getItem:async()=>{reads++;return "academy";},setItem:async()=>{writes++;}},async scope=>{
  if(scope.session!==active)throw Error("La sesión cambió.");
 });
 active="b";
 await assert.rejects(pref.read(a),/sesión cambió/);
 await assert.rejects(pref.write(a,"academy"),/sesión cambió/);
 assert.equal(reads,0);assert.equal(writes,0);
 active="a";
 assert.equal(await pref.read(a),"academy");
 await pref.write(a,"academy");
 assert.equal(reads,1);assert.equal(writes,1);
});
test("Academy feed shortcut navigates without starting media or exposing private library records",()=>{
 const bar=read("src/components/FeedTopBar.tsx"),screen=read("src/app/(tabs)/academy.tsx");
 assert.ok(bar.includes('if(section==="academy")router.navigate("/(tabs)/academy")'));
 assert.ok(screen.indexOf("if(!focused||!session)")<screen.indexOf("<AcademyScreen key={session}"));
 assert.doesNotMatch(screen,/loadWorkspace|loadMyMedia|loadOwnedPosts|requireSupabase|useProfessionalData|VideoView|useVideoPlayer/);
});

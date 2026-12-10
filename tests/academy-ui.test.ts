import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {createVideoSectionPreference,videoSectionForPath,videoSectionRoute} from "../src/lib/video-section-preference.ts";
const read=(path:string)=>readFileSync(path,"utf8");
test("Academy is an internal Videos destination, not a sixth bottom navigation item",()=>{
 const tabs=read("src/app/(tabs)/_layout.tsx"),bar=read("src/components/FeedTopBar.tsx");
 assert.ok(tabs.includes('<Tabs.Screen name="academy" options={{href:null,lazy:true}}/>'));
 assert.match(tabs,/pathname==="\/academy"\|\|pathname.endsWith\("\/academy"\)\?"videos"/);
 assert.ok(bar.includes('label="Abrir JAcademy"'));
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
 assert.ok(screen.includes("accessibilityState={{disabled:true}}"));
 assert.doesNotMatch(screen,/fetch\(|supabase|VideoView|createPlayer|setInterval|AsyncStorage|payment/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {livePreflight,liveVisibility} from "../src/lib/live-preflight.ts";
const scope={owner:"A",session:"A1"};
const good={safety:{providersReady:true,mediaBlocked:false,accountBlocked:false,permanent:false},options:{professions:[{code:"hvac"}],employers:[{id:"good",approved:true,representative:true},{id:"pending",approved:false,representative:true},{id:"no-permission",approved:true,representative:false}]},safetyScope:scope,optionsScope:scope,loading:false,error:false,title:" Reparación ",profession:"hvac",activity:"work",consent:true};
test("Live setup fails closed when providers, safety status or session cannot be verified",()=>{
 assert.equal(livePreflight(good).ready,true);
 for(const input of [{...good,safety:null},{...good,options:null},{...good,loading:true},{...good,error:true},{...good,safety:{...good.safety,providersReady:false}},{...good,safety:{...good.safety,mediaBlocked:true}},{...good,safety:{...good.safety,accountBlocked:true}},{...good,safety:{...good.safety,permanent:true}},{...good,optionsScope:{owner:"B",session:"B1"}},{...good,optionsScope:{owner:"A",session:"A2"}},{...good,safetyScope:null}])assert.equal(livePreflight(input).ready,false);
});
test("Live preflight rejects invalid title, unlisted profession, unapproved employer and missing consent",()=>{
 for(const input of [{...good,title:" "},{...good,title:"x".repeat(161)},{...good,profession:"unknown"},{...good,activity:"unknown"},{...good,consent:false},{...good,employer:"pending"},{...good,employer:"no-permission"},{...good,employer:"unknown"}])assert.equal(livePreflight(input).ready,false);
 assert.equal(livePreflight({...good,employer:"good"}).ready,true);
 assert.equal(liveVisibility("interview","public"),"private");
 assert.equal(liveVisibility("work","public"),"public");
});
test("Unified Live setup keeps one request, verified scope and private studio",()=>{
 const page=readFileSync("src/app/live.tsx","utf8");
 const fields=readFileSync("src/components/WorkRulesFields.tsx","utf8");
 const media=readFileSync("src/components/MyWorkMedia.tsx","utf8");
 assert.match(page,/useProfessionalData\(loadWorkOptions,false,true\)/);
 assert.match(page,/safetyScope:safety.scope,optionsScope:options.scope/);
 assert.match(page,/if\(!readiness.ready\|\|action.busy\)return/);
 assert.match(page,/disabled=\{!readiness.ready\}/);
 assert.equal(page.match(/safetyMutation\("jobin_request_work_live",payload,origin\)/g)?.length,1);
 assert.match(page,/visibility:selectedVisibility,consent/);
 assert.match(page,/await check\(\)/);
 assert.match(page,/disabled=\{!e.approved\|\|!e.representative\}/);
 assert.match(fields,/disabled=\{live&&\(!e.approved\|\|!e.representative\)\}/);
 assert.match(page,/<WorkRulesText live\/>/);
 assert.match(page,/useState\(false\)/);
 assert.match(page,/view:"studio",from:"prepare"/);
 assert.match(page,/<MyWorkMedia kind="live" studio\/>/);
 assert.match(media,/await loadStudioLink\(m.id,scope\);await check\(\);await Linking.openURL\(url\)/);
 assert.match(media,/safetyMutation\("jobin_end_work_live",\{media:m.id\},scope\)/);
 assert.match(media,/useScopedProfessionalAction\(resource.reload,resource.scope\)/);
 assert.doesNotMatch(page,/CameraView|startRecording|publishTrack/);
});
test("Compact preview is gated by the same verified scopes and has no second transmit action",()=>{
 const page=readFileSync("src/app/live.tsx","utf8");
 const camera=readFileSync("src/components/LiveDevicePreview.tsx","utf8");
 assert.match(page,/const matched=sameScope\(safety.scope,options.scope\)/);
 assert.match(page,/const deviceScope=verified&&!blocked\?scope:null/);
 assert.match(page,/scope=\{deviceScope\} presentation="compact" obscured=\{sheet!==null\}/);
 assert.equal(camera.match(/if\(!scope\|\|!focused\|\|!foreground\|\|obscured\|\|pending.current\|\|Platform.OS==="web"\)return;/g)?.length,2);
 assert.match(camera,/await assertMessageScope\(origin\)/);
 assert.match(camera,/!compact&&<><Button title="Transmitir" disabled/);
});

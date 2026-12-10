import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {canShowLivePreview,emitterPreviewHeight} from "../src/lib/live-preview.ts";
const scope={owner:"a",session:"s"};
const input={focused:true,foreground:true,requested:true,cameraGranted:true,verified:scope,current:scope};
test("viewfinder requires intentional permission and verified active identity",()=>{
 assert.equal(canShowLivePreview(input),true);
 for(const key of ["focused","foreground","requested","cameraGranted"] as const)assert.equal(canShowLivePreview({...input,[key]:false}),false);
 assert.equal(canShowLivePreview({...input,verified:null}),false);
 assert.equal(canShowLivePreview({...input,current:null}),false);
 assert.equal(canShowLivePreview({...input,current:{owner:"b",session:"s"}}),false);
 assert.equal(canShowLivePreview({...input,current:{owner:"a",session:"other"}}),false);
 assert.equal(canShowLivePreview({...input,verified:{owner:"",session:""},current:{owner:"",session:""}}),false);
});

test("studio and preparation are separate routes within the existing Live screen",()=>{
 const source=readFileSync("src/app/live.tsx","utf8");
 const preparation=source.slice(source.indexOf("function LivePreparation"),source.indexOf("function LiveStudio"));
 const studio=source.slice(source.indexOf("function LiveStudio"),source.indexOf("export default function Live"));
 assert.match(preparation,/<LiveDevicePreview\b/);
 assert.match(preparation,/jobin_request_work_live/);
 assert.match(preparation,/view:"studio",from:"prepare"/);
 assert.doesNotMatch(preparation,/<MyWorkMedia\b/);
 assert.match(studio,/<MyWorkMedia kind="live" studio\/>/);
 assert.match(studio,/router\.replace\("\/live"\)/);
 assert.doesNotMatch(studio,/<LiveDevicePreview\b|safetyMutation|useWorkDraft|useProfessionalData/);
 assert.match(source,/studio\?<LiveStudio[^>]*\/>:<LivePreparation\/>/);
});

test("hybrid emitter uses the existing local permission and lifecycle gate with bounded responsive viewfinder",()=>{
 for(const [width,height] of [[320,600],[360,780],[390,844],[440,900],[844,390],[1440,900]]){
  const h=emitterPreviewHeight(width,height);assert.ok(h>=160&&h<=520);assert.ok(h<=Math.max(160,height*0.52+1));
 }
 const page=readFileSync("src/app/live.tsx","utf8");
 const emitter=page.slice(page.indexOf("function LiveEmitter"),page.indexOf("function LivePreparation"));
 assert.match(emitter,/useProfessionalData\(loadSafety,false,true\)/);
 assert.match(emitter,/presentation="emitter"/);
 assert.doesNotMatch(emitter,/jobin_request_work_live|useWorkDraft|MyWorkMedia|CameraView/);
 assert.match(page,/view:"emitter",from:"studio"/);
 const preview=readFileSync("src/components/LiveDevicePreview.tsx","utf8");
 assert.match(preview,/if\(!scope\|\|!focused\|\|!foreground\|\|pending.current/);
 assert.match(preview,/canShowLivePreview\(\{focused,foreground,requested,cameraGranted:granted,verified,current:scope\}\)/);
 assert.match(preview,/\{expanded&&<View/);
 assert.match(preview,/title="Transmitir" disabled/);
 assert.doesNotMatch(preview,/recordAsync|startRecording|publishTrack/);
});

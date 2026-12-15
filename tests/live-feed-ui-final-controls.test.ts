import {strict as assert} from "node:assert";
import {readFileSync} from "node:fs";
import test from "node:test";

const room=readFileSync("src/app/stream/[id].tsx","utf8");
const preparation=readFileSync("src/app/live.tsx","utf8");

test("an unavailable Live room explains the state and always offers a catalog exit",()=>{
 assert.match(room,/if\(!videoDemoEnabled\|\|!room\)return/);
 assert.match(room,/accessibilityRole="header"[^>]*>Esta sala no está disponible/);
 assert.match(room,/title="Volver a Transmisiones" onPress=\{\(\)=>router.replace\("\/streams"\)\}/);
});

test("the Live demo labels simulated actions and preparation radios expose their checked state",()=>{
 assert.match(room,/DEMONSTRACIÓN · VIDEO GRABADO/);
 assert.match(room,/Ver ejemplo de solicitud/);
 assert.match(room,/No se usa dinero ni créditos/);
 assert.match(preparation,/accessibilityRole="radio" aria-checked=\{selected\} accessibilityState=\{\{checked:selected,disabled\}\}/);
});

test("collapsed Video formats and hidden Flash header controls leave keyboard and screen-reader navigation",()=>{
 const controls=readFileSync("src/components/FeedTopBar.tsx","utf8");
 assert.match(controls,/aria-hidden=\{!available\} tabIndex=\{available\?0:-1\}/);
 assert.match(controls,/aria-hidden=\{hidden\}/);
 assert.equal(controls.match(/tabIndex=\{hidden\?-1:0\}/g)?.length,2);
});

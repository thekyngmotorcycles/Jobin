import {strict as assert} from "node:assert";
import {readFileSync} from "node:fs";
import test from "node:test";

const screen=readFileSync("src/app/message-requests.tsx","utf8");

test("message request actions open portable confirmations instead of native alerts",()=>{
 assert.doesNotMatch(screen,/Alert\.alert/);
 for(const action of ["dismiss","block","report"])assert.ok(screen.includes('onPress={()=>openAction("'+action+'",request)}'));
 assert.match(screen,/JobeenNoticeDialog visible tone="danger"/);
 assert.match(screen,/BottomSheet visible title="Reportar mensaje"/);
 assert.match(screen,/onCancel=\{\(\)=>setPendingAction\(null\)\}/);
});

test("confirmations use the exact request and captured scope, and a report requires an allowed reason",()=>{
 assert.match(screen,/setPendingAction\(\{kind,request,scope\}\)/);
 assert.match(screen,/if\(!action\|\|scopeRef.current!==action.scope\|\|busy\)return;/);
 assert.match(screen,/else if\(reason\)void report\(action.request,reason,action.scope\)/);
 assert.match(screen,/scopeRef.current!==scope\|\|request.recipientId!==scope.owner/);
 assert.match(screen,/await decideMessageRequest\(request.id,"reported",scope\)/);
});

test("message privacy exposes checked values on web without altering its persistence contract",()=>{
 assert.match(screen,/aria-checked=\{privacy.requestsFrom===option.id\}/);
 assert.match(screen,/aria-checked=\{privacy.filterSpam\}/);
});

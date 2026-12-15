import {strict as assert} from "node:assert";
import {readFileSync} from "node:fs";
import test from "node:test";

const module=readFileSync("src/app/panel-module.tsx","utf8");

test("content management asks before deleting the exact owned publication",()=>{
 assert.doesNotMatch(module,/Alert\.alert/);
 assert.match(module,/post\.id===deletePostId&&post\.authorId===owner/);
 assert.match(module,/JobeenNoticeDialog visible tone="danger"/);
 assert.match(module,/onConfirm=\{confirmDelete\} onCancel=\{\(\)=>setDeletePostId\(null\)\}/);
 assert.match(module,/await check\(\);\s*if\(scope\.owner!==owner\|\|scope\.session!==session\)throw Error\("La sesión cambió\."\);\s*await deleteHomePost\(id,scope\)/);
});
test("unknown or unauthorized Panel modules offer an exit without altering access",()=>{
 assert.match(module,/const item=allowedPanelModule\(workspace\.data,workspace\.scope,id\)/);
 assert.match(module,/if\(!item\|\|!workspace\.scope\)[^\n]+actionLabel="Volver al Panel" onAction=\{\(\)=>router.replace\("\/panel"\)\}/);
});

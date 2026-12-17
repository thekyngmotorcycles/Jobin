import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(route:string)=>readFileSync("src/app/"+route+".tsx","utf8");

test("Content routes reuse existing page and field controls without widening the post scope",()=>{
 const detail=source("post/[id]");
 assert.match(detail,/loadHomePosts\(user,undefined,id,undefined,0,scope\)/);
 assert.match(detail,/<PageState kind="empty"/);
 const composer=source("post/create");
 assert.match(composer,/style=\{\[s\.formInput,/);
 assert.match(composer,/<Button title="Publicar" busy=\{busy\} busyLabel="Publicando\.\.\." disabled=\{!author\|\|!eligible\|\|!consent\}/);
 assert.match(composer,/<JobinFileProgress done=\{photoProgress\.done\} total=\{photoProgress\.total\}/);
});

test("Story format reuses the shared choice chips; selection and confirmation are separate from submission",()=>{
 const editor=source("story/create");
 assert.match(editor,/<PageFrame kind="form"/);
 assert.match(editor,/<Chips values=\{modes\} value=\{kind\}/);
 assert.match(editor,/onChange=\{mode=>\{setKind\(mode\);setError\(""\);\}\}/);
 assert.match(editor,/setPublishScope\(scope\)/);
 assert.match(editor,/onConfirm=\{\(\)=>\{setPublishScope\(null\);void submit\(publishScope\);\}\}/);
 const viewer=source("story/[id]");
 assert.match(viewer,/<Button secondary title="Anterior" label="Historia anterior" disabled=\{index===0\|\|busy\}/);
 assert.match(viewer,/<JobeenNoticeDialog visible title="Eliminar historia"/);
});

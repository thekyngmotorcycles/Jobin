import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {editorPreviewHeight,FLASH_EDITOR_TOOLS} from "../src/lib/flash-editor.ts";
test("editor keeps a bounded viewfinder and the same four controls across phone widths",()=>{
 assert.deepEqual(FLASH_EDITOR_TOOLS.map(tool=>tool.id),["trim","text","audio","cover"]);
 for(const [width,height] of [[320,560],[360,780],[390,844],[440,900],[844,390],[1440,900]]){
  const value=editorPreviewHeight(width,height);
  assert.ok(value>=160&&value<=460);
  assert.ok(value<=Math.max(160,height*.46+1));
 }
 assert.ok(Number.isFinite(editorPreviewHeight(NaN,Infinity)));
});
test("Flash reuses its session-scoped drafts and shared editor, without publication",()=>{
 const flash=readFileSync("src/components/FlashComposer.tsx","utf8");
 assert.match(flash,/<MediaEditorSurface mode="flash" uri=\{uri\}/);
 assert.match(flash,/privateMetadataStorage.read\("flash-draft",scope\)/);
 assert.match(flash,/privateMetadataStorage.write\("flash-draft",scope,JSON.stringify/);
 assert.match(flash,/await assertMessageScope\(scope\)/);
 assert.match(flash,/usePreventRemove\(!exitAllowed/);
 assert.match(flash,/title="Publicar" disabled/);
 assert.match(flash,/setStep\("details"\)/);
 assert.doesNotMatch(flash,/createWorkVideoUpload|safetyMutation|publishFlash/);
 const panel=readFileSync("src/app/panel-module.tsx","utf8");
 assert.match(panel,/allowedPanelModule\(workspace.data,workspace.scope,id\)/);
 assert.match(panel,/item.id==="highlights"\?\(live!==undefined\?<LiveHighlightsSource live=\{live\} scope=\{scope\}\/>:<HighlightsEditorEntry key=\{scope.owner\+":"\+scope.session\}/);
 assert.match(panel,/open&&<MediaEditorSurface mode="highlight"\/>/);
 assert.doesNotMatch(panel,/privateMetadataStorage.read\("flash-draft"/);
});
test("only local Flash source mounts one preview while focused and foreground, with actual seek and no fabricated frames",()=>{
 const editor=readFileSync("src/components/MediaEditorSurface.tsx","utf8");
 assert.match(editor,/mode==="flash"&&!!uri&&enabled/);
 assert.match(editor,/sourceReady&&focused&&foreground&&tool===null/);
 assert.match(editor,/canPreview\?<EditorPlayback/);
 assert.match(editor,/useVideoPlayer\(\{uri,useCaching:false\}\)/);
 assert.match(editor,/<FlashProgress player=\{player\}/);
 assert.match(editor,/status.remove\(\);app.remove\(\)/);
 assert.match(editor,/disabled=\{!sourceReady\|\|!onNext\}/);
 assert.match(editor,/FLASH_EDITOR_TOOLS.map/);
 assert.doesNotMatch(editor,/generateThumbnails|recordAsync|upload|transcode|loadMyMedia|LIVE_STREAMS/);
});

test("Editor retains a visible timeline independently of the feed's on-demand progress",()=>{
 const editor=readFileSync("src/components/MediaEditorSurface.tsx","utf8");
 const controls=readFileSync("src/components/VideoPlaybackControls.tsx","utf8");
 const feed=readFileSync("src/components/FeedVideo.tsx","utf8");
 assert.match(editor,/clipId="editor-preview" active paused=\{false\} alwaysVisible/);
 assert.match(controls,/shown=paused\|\|revealed\|\|alwaysVisible/);
 assert.match(controls,/if\(alwaysVisible\)return/);
 assert.match(feed,/paused=\{paused\}/);
 assert.doesNotMatch(feed,/alwaysVisible/);
});

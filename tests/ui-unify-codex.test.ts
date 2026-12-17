import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const source=(file:string)=>readFileSync("src/"+file+".tsx","utf8");

test("UI-UNIFY · context selectors share Profile controls without replacing data filters",()=>{
 for(const [file,id] of [
  ["app/panel-module","panel-content-kind"],
  ["app/message-requests","message-request-folders"],
  ["app/notifications","notifications-tabs"],
  ["components/ProfileFollowCounts","profile-network-tabs"],
  ["app/map-presence","map-presence-kind"],
 ]){
  const page=source(file);
  assert.ok(page.includes("<ProfileSegmentedSelector")&&page.includes('testID="'+id+'"'),file);
 }
 const panel=source("app/panel-module");
 assert.ok(panel.includes("<Chips values={PANEL_PERIODS}"));
 assert.ok(panel.includes('kind==="posts"?<PostManager')&&panel.includes('managementScope={{owner,session}}'));
 assert.ok(source("app/notifications").includes("<FlatList"));
});

test("UI-UNIFY · keep demo disclosures, account boundaries and explicit consent",()=>{
 for(const file of ["services","communities"]){
  const page=source("app/"+file);
  assert.match(page,/<PageFrame/);
  assert.match(page,/>DEMO<\/Text>/);
  assert.ok(page.includes("Datos de ejemplo"));
 }
 const links=source("app/employer-links");
 assert.ok(links.includes("<JobeenNoticeDialog")&&links.includes("onCancel={()=>setConfirmation(null)}"));
 assert.ok(links.includes("scopeRef.current!==origin")&&links.includes("perform(scope,()=>requestEmployer("));
 for(const name of ["map-presence","message-requests"])assert.ok(source("app/"+name).includes("<ProfilePreferenceSwitch"));
 for(const name of ["professional","jcard-business-edit"])assert.ok(source("app/"+name).includes('accessibilityRole="checkbox"'));
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {suggestedLiveProfession,preferredLiveActivities,suggestedLiveActivity,compactLivePreviewHeight} from "../src/lib/live-form-layout.ts";
test("select only an authorized single profession or a primary profession confirmed in workspace",()=>{
 const one=[{code:"hvac"}],two=[...one,{code:"dj"}];
 assert.equal(suggestedLiveProfession(one),"hvac");
 assert.equal(suggestedLiveProfession(two),"");
 assert.equal(suggestedLiveProfession(two,[{profession_code:"dj",primary_profession:true}]),"dj");
 assert.equal(suggestedLiveProfession(two,[{profession_code:"other",primary_profession:true}]),"");
 assert.equal(suggestedLiveProfession([]),"");
});
test("prioritize server-recognized activities without claiming a new authorization",()=>{
 assert.deepEqual(preferredLiveActivities("hvac"),["work","interview"]);
 assert.equal(suggestedLiveActivity("dj"),"artist_performance");
 assert.equal(suggestedLiveActivity("vigilador"),"security_outside");
 assert.deepEqual(preferredLiveActivities("actor"),["academy","film_set","interview"]);
 assert.equal(suggestedLiveActivity("actor"),"");
 assert.equal(suggestedLiveActivity(""),"");
});
test("compact preview adapts to the Jelly-sized screen and larger phones",()=>{
 for(const [w,h] of [[320,560],[360,780],[390,844],[440,900],[844,390],[1440,900]]){
  const value=compactLivePreviewHeight(w,h);
  assert.ok(value>=128&&value<=340);
  assert.ok(value<=Math.max(128,h*.34+1));
 }
 assert.ok(Number.isFinite(compactLivePreviewHeight(NaN,Infinity)));
});
test("one compact screen has selectors, accessible consent and real scoped options",()=>{
 const source=readFileSync("src/app/live.tsx","utf8");
 assert.match(source,/scope.owner\+":"\+scope.session:"unverified"/);
 assert.match(source,/useProfessionalData\(loadWorkspace,false,true,multiple\)/);
 assert.match(source,/sameScope\(scope,workspace.scope\)/);
 assert.match(source,/useState<Sheet\|null>\(null\)/);
 assert.match(source,/sheet!==null&&<BottomSheet/);
 assert.match(source,/accessibilityRole="checkbox"/);
 assert.match(source,/title="Ver reglas completas"/);
 assert.match(source,/liveVisibility\(activity,visibility\)/);
 assert.match(source,/disabled=\{activity==="interview"\}/);
 assert.match(source,/setChosenProfession\(p.code\);setChosenActivity\(null\)/);
 assert.match(source,/moreActivities&&WORK_ACTIVITIES.filter/);
 assert.match(source,/title=\{readiness.ready\?"Solicitar transmisión":"Transmitir"\}/);
 assert.match(source,/title="Leer borrador de Términos"/);
 assert.doesNotMatch(source,/<WorkRulesFields|<Chips|loadMyMedia\(/);
});

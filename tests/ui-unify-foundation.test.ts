import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const src=(path:string)=>readFileSync(path,"utf8");
test("Common headings use Royal Hive semantic sizes rather than legacy serif titles",()=>{
 const ui=src("src/components/ui.tsx");
 for(const [name,role] of [["h1","display"],["h2","headline"]]){
  const style=ui.split("\n").find(line=>line.trim().startsWith(name+":"));
  assert.ok(style);
  assert.ok(style.includes("JOBEEN_TYPE."+role));
  assert.ok(style.includes("JOBEEN_LINE_HEIGHT."+role));
  assert.doesNotMatch(style,/Georgia|serif|fontStyle|fontFamily/);
 }
 assert.match(ui,/kind==="loading"&&<JobinLoadingIndicator size=\{28\}/);
});
test("Stack-owned security pages share PageFrame and preserve meaningful disclosures",()=>{
 for(const page of ["terms","safety","verify-phone","verify-identity"]){
  const ui=src("src/app/"+page+".tsx");
  assert.match(ui,/<PageFrame kind="(?:list|management|form)"/);
  assert.doesNotMatch(ui,/<Screen\b|<SafeAreaView\b|<ScrollView\b/);
 }
 assert.match(src("src/app/terms.tsx"),/BORRADOR PENDIENTE DE REVISIÓN LEGAL/);
 assert.match(src("src/app/safety.tsx"),/jobin_appeal_safety/);
 const identity=src("src/app/verify-identity.tsx");
 assert.match(identity,/accessibilityRole="checkbox" accessibilityState=\{\{checked:consent\}\} aria-checked=\{consent\}/);
 assert.match(identity,/if\(!consent\)/);
 assert.match(identity,/await assertMessageScope\(scope\)/);
});
test("JAssist reuses the exact shared switch and profile options drawer without activating services",()=>{
 const ui=src("src/components/JAssistPanel.tsx");
 assert.match(ui,/<ProfilePreferenceSwitch accessibilityLabel=\{label\} disabled=\{disabled\} value=\{value\} onValueChange=\{onChange\}/);
 assert.match(ui,/<ProfileOptionsDrawer visible=\{menu\}/);
 assert.doesNotMatch(ui,/<Switch\b|trackColor=|<JobeenActionDialog\b|requireSupabase|AsyncStorage/);
 assert.match(ui,/Vista previa privada/);
});

test("Shared segmented control reserves rounding room without shrinking its typography or touch area",()=>{
 const selector=src("src/components/ProfileSegmentedSelector.tsx");
 assert.match(selector,/fontWeight:metrics.activeWeight,opacity:0,paddingHorizontal:2/);
 assert.match(selector,/minWidth:JOBEEN_CONTROL.touchTarget,flexGrow:1,flexShrink:0/);
 assert.match(selector,/fontSize:typography.type.segmented/);
});

import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const source=(file:string)=>readFileSync(file,"utf8");

test("shared bottom sheet paints the backdrop under its corners without changing the dismissal target",()=>{
 const sheet=source("src/components/social-ui.tsx").split("export function BottomSheet")[1];
 assert.match(sheet,/<KeyboardAvoidingView style=\{\{flex:1,justifyContent:"flex-end",backgroundColor:modal.scrim\}\}/);
 assert.match(sheet,/<Pressable accessibilityRole="button" accessibilityLabel="Close panel" onPress=\{onClose\} style=\{\{flex:1\}\}/);
 assert.match(sheet,/borderTopLeftRadius:modal.radius.sheet,borderTopRightRadius:modal.radius.sheet,overflow:"hidden"/);
});

test("independent sheets already paint behind the surface, not only above it",()=>{
 for(const file of ["src/app/jshop/location.tsx","src/app/jshop/sale-location.tsx"]){
  assert.match(source(file),/flex:1,backgroundColor:modal.scrim,justifyContent:"flex-end"/,file);
 }
 for(const file of ["src/app/message-requests.tsx","src/app/professional.tsx","src/components/JCardShareSheet.tsx","src/components/PostComposerSheets.tsx"]){
  const html=source(file);
  assert.match(html,/position:"absolute",(?=[^}]*top:0)(?=[^}]*bottom:0)(?=[^}]*left:0)(?=[^}]*right:0)[^}]*backgroundColor:modal.scrim/,file);
 }
});

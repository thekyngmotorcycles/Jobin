import assert from "node:assert/strict";
import test from "node:test";
import {appearanceEditorOptions,appearanceFamilyBackground} from "../src/lib/jcard-appearance-editor.ts";
import {JCARD_BACKGROUND_GROUPS} from "../src/theme/jcard-premium-backgrounds.ts";

test("Appearance orders families and shows only the current family's catalog colors",()=>{
 assert.deepEqual(JCARD_BACKGROUND_GROUPS.map(group=>group.label),["Papel","Plástico duro","Metal"]);
 for(const group of JCARD_BACKGROUND_GROUPS){
  for(const item of group.items){
   const options=appearanceEditorOptions(item.id,"personal");
   assert.equal(options.family,group.id);
   assert.equal(options.color,item.id);
   assert.deepEqual(options.colors.map(option=>option.id),group.items.map(variant=>variant.id));
   assert.deepEqual(options.finishes.map(finish=>finish.background),[item.id]);
  }
 }
 assert.equal(appearanceFamilyBackground("metal","paper-dark"),"metal-brushed-silver");
 assert.equal(appearanceFamilyBackground("paper","paper-dark"),"paper-dark");
});

test("Saved-only backgrounds retain their IDs and each face resolves its current typography",()=>{
 const copper=appearanceEditorOptions("metal-brushed-copper","personal");
 assert.deepEqual(copper.typography,[{id:"current",label:"Tipografía actual"}]);
 assert.notEqual(copper.typography,appearanceEditorOptions("metal-brushed-copper","business").typography);
 const legacy=appearanceEditorOptions("metal-gunmetal-edge","business");
 assert.equal(legacy.family,"metal");
 assert.equal(legacy.color,"metal-gunmetal-edge");
 assert.equal(legacy.finishes[0].background,"metal-gunmetal-edge");
 assert.equal(appearanceFamilyBackground("metal","metal-gunmetal-edge"),"metal-gunmetal-edge");
});

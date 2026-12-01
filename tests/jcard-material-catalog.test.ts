import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {materialFinish,materialGrain} from "../src/theme/jcard-material-finish.ts";
const read=(path:string)=>readFileSync(path,"utf8");
const ids=["paper-sand","paper-slate","plastic-frost-clear","plastic-gloss-white","plastic-smoke-black","plastic-satin-blue","plastic-brushed-polymer","metal-brushed-silver","metal-graphite","metal-titanium-gold","metal-black-satin","metal-gunmetal-edge"];
test("Fifteen selectable material choices, legacy rendering retained, matching SQL allowlist",()=>{
 const catalog=read("src/theme/jcard-premium-backgrounds.ts");
 const groups=catalog.slice(catalog.indexOf("export const JCARD_BACKGROUND_GROUPS="),catalog.indexOf("export function isPremiumBackground"));
 assert.match(groups,/label:"Papel",access:"Gratis"/);
 assert.match(groups,/label:"Plástico duro",access:"Plan intermedio"/);
 assert.match(groups,/label:"Metal",access:"Plan superior"/);
 assert.doesNotMatch(groups,/JCARD_CLASSIC_BACKGROUNDS|JCARD_PREMIUM_BACKGROUNDS|JCARD_FINISH_BACKGROUNDS/);
 for(const [array,count] of [["JCARD_PAPER_BACKGROUNDS",4],["JCARD_PLASTIC_BACKGROUNDS",5],["JCARD_METAL_BACKGROUNDS",5]] as const){
  const block=catalog.split("export const "+array+"=[")[1].split("] as const")[0];
  assert.equal((block.match(/id:/g)||[]).length,count);
 }
 const sql=read("supabase/security-review/jcard-material-backgrounds.sql");
 const previous=read("supabase/security-review/jcard-paper-backgrounds.sql");
 for(const id of ids){assert.ok(catalog.includes('id:"'+id+'"'));assert.ok(sql.includes("'"+id+"'"));}
 for(const id of previous.match(/'[^']+'/g)??[])assert.ok(sql.includes(id));
 assert.doesNotMatch(sql,/disable row level|grant |delete from|update public/i);
});
test("Static material surfaces have bounded deterministic grain, no unknown patterns",()=>{
 for(const pattern of ["plastic-frost","plastic-gloss","plastic-satin","plastic-brushed","metal-brushed","metal-satin","metal-edge"])assert.ok(materialFinish(pattern));
 assert.equal(materialFinish("constructor"),null);
 assert.equal(materialFinish("original"),null);
 for(const [w,h] of [[320,220],[120,80],[520,440]]){
  const a=materialGrain(w,h);assert.equal(a,materialGrain(w,h));assert.ok((a.match(/M /g)||[]).length<=96);assert.doesNotMatch(a,/NaN|Infinity/);
 }
 assert.equal(materialGrain(0,100),"");
 const texture=read("src/components/JCardPremiumTexture.tsx");
 assert.match(texture,/grainOpacity=\{0.13\}/);
 assert.match(texture,/JCardMaterialSurface pattern=\{t.pattern\}/);
 assert.doesNotMatch(read("src/components/JCardMaterialSurface.tsx"),/Accelerometer|useSharedValue|withTiming/);
});

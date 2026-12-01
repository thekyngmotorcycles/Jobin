import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {metalReflection,metalGrain,metalColors} from "../src/theme/jcard-metal.ts";
const read=(path:string)=>readFileSync(path,"utf8");
test("Metal finish is static with broad corner light, no dark central stripe",()=>{
 assert.deepEqual(metalReflection(320,400),{start:{x:0,y:0},end:{x:320,y:400}});
 assert.equal(metalGrain(320,900).match(/M /g)?.length,96);
 for(const light of [true,false])assert.ok(metalColors(light).reflection.every(color=>color.startsWith("rgba(255,255,255,")));
 const surface=read("src/components/JCardStaticSurface.tsx");
 for(const path of ["src/components/JCardMetalSurface.native.tsx","src/components/JCardMetalSurface.tsx"])assert.match(read(path),/JCardStaticSurface/);
 assert.doesNotMatch(surface,/Accelerometer|expo-sensors|useSharedValue|withTiming/);
 assert.equal((read("src/components/JobinCard.tsx").match(/appearance==="original"&&artSize\.width>0&&<JCardMetalSurface/g)||[]).length,2);
 assert.match(read("src/components/JCardPremiumTexture.tsx"),/t\.pattern==="solid".*NativeGradient/);
});
test("Gallery uses exact profile renderer, 5 free choices and decorative locks",()=>{
 const sample=read("src/components/JCardPremiumSample.tsx"),gallery=read("src/app/jcard-backgrounds.tsx"),catalog=read("src/theme/jcard-premium-backgrounds.ts"),card=read("src/components/JobinCard.tsx");
 assert.match(sample,/<JobinCard.*awardsInAbout profileInset=\{16\}.*previewOnly previewAppearance=\{id\}/);
 assert.doesNotMatch(sample,/QRCode|Nombre de ejemplo/);
 assert.match(card,/appearance=\{previewAppearance\?\?appearance\}/);
 assert.match(catalog,/JCARD_FREE_IDS=\["original","paper-light","paper-dark","paper-sand","paper-slate"\]/);
 assert.match(gallery,/JCARD_BACKGROUND_GROUPS\.map/);
 assert.match(gallery,/name="lock-closed-outline"/);
 assert.doesNotMatch(gallery,/setGroup|scrollTo|disabled=\{[^}]*isPremiumBackground/);
 assert.match(gallery,/saveJCardAppearance\(scope.owner,selected,side,scope\)/);
});

test("Paper materials reuse the approved local source and never change Royal Hive",()=>{
 const catalog=read("src/theme/jcard-premium-backgrounds.ts"),texture=read("src/components/JCardPremiumTexture.tsx"),sql=read("supabase/security-review/jcard-paper-backgrounds.sql");
 assert.match(catalog,/items:\[JCARD_NO_BACKGROUND,\.\.\.JCARD_PAPER_BACKGROUNDS\]/);
 const groups=catalog.slice(catalog.indexOf("export const JCARD_BACKGROUND_GROUPS="),catalog.indexOf("export function isPremiumBackground"));
 assert.doesNotMatch(groups,/JCARD_CLASSIC_BACKGROUNDS|JCARD_PREMIUM_BACKGROUNDS|JCARD_FINISH_BACKGROUNDS/);
 assert.match(groups,/label:"Papel",access:"Gratis"/);
 assert.match(catalog,/getPremiumBackground\(id:string\)\{return \[\.\.\.JCARD_CLASSIC_BACKGROUNDS,\.\.\.JCARD_PREMIUM_BACKGROUNDS,\.\.\.JCARD_FINISH_BACKGROUNDS,\.\.\.JCARD_PAPER_BACKGROUNDS,JCARD_NO_BACKGROUND,\.\.\.JCARD_PLASTIC_BACKGROUNDS,\.\.\.JCARD_METAL_BACKGROUNDS\]/);
 assert.match(texture,/if\(id==="original"\)return null/);
 assert.match(texture,/if\(id==="paper-light"\|\|id==="paper-dark"\)return <PaperSurface/);
 assert.match(texture,/transition=\{0\}/);
 assert.match(texture,/PAPER_TILE_WIDTH=128/);
 assert.match(texture,/PAPER_TILE_HEIGHT=96/);
 assert.match(texture,/scaleX:col%2\?-1:1/);
 assert.match(texture,/scaleY:row%2\?-1:1/);
 assert.match(texture,/width:PAPER_TILE_WIDTH,height:PAPER_TILE_HEIGHT/);
 assert.doesNotMatch(texture,/expo-sensors|Accelerometer/);
 for(const name of ["paper-light","paper-dark"]){
  const bytes=readFileSync("assets/jcard/"+name+".webp");
  assert.equal(bytes.subarray(0,4).toString(),"RIFF");
  assert.equal(bytes.subarray(8,12).toString(),"WEBP");
  assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
  assert.ok(bytes.length<10000);
  // VP8 lossy WebP dimensions: keep original grain at a fixed tile scale.
  assert.equal(bytes.readUInt16LE(26)&0x3fff,320);
  assert.equal(bytes.readUInt16LE(28)&0x3fff,240);
  assert.ok(sql.includes("'"+name+"'"));
 }
});

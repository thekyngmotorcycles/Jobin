// Uses the CanvasKit bundled with the existing React Native Skia dependency.
// Run from the repository root after changing optics. The app ships the resulting pixels.
import CanvasKitInit from "canvaskit-wasm";
import {execFileSync} from "node:child_process";
import {fileURLToPath} from "node:url";
import {mkdirSync,mkdtempSync,readFileSync,rmSync,writeFileSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {conductors,makeCutMap,makePbrRenderer} from "./jcard-pbr-optics.mjs";
import {materialSurfaceVersion, jcardMaterialFinishes} from "../src/theme/jcard-material-finish.ts";

const skia=await CanvasKitInit();
const optics=skia.RuntimeEffect.Make(`
uniform float2 size;
uniform float3 pigment;
uniform float3 ink;
uniform float kind;
uniform float sheen;
uniform float rough;
uniform float grain;
uniform float anisotropy;
uniform float seed;

// Rotate the sample grid and vary fiber length so there is no array of ruled lines.
float hash(float2 p) {
 p=fract(p*float2(.1031,.11369)+seed*.0631);
 p+=dot(p,p.yx+19.19);
 return fract((p.x+p.y)*p.x);
}
float noise(float2 p) {
 float2 i=floor(p), w=fract(p);
 w=w*w*(3.-2.*w);
 return mix(mix(hash(i),hash(i+float2(1.,0.)),w.x),
            mix(hash(i+float2(0.,1.)),hash(i+1.),w.x),w.y);
}
float bell(float x) { return exp(-x*x); }
half4 main(float2 point) {
 float2 uv=point/size;
 float2 p=uv*float2(510.,340.);
 float2 fibre=float2(p.x+p.y*.17,p.y-p.x*.036);
 float micro=noise(p*1.38)-.5;
 float slivers=noise(fibre*float2(.048,1.67))-.5;
 float pores=smoothstep(.62,.98,noise(p*.91));
 float broad=noise(p*.063)-.5;
 float value=.045-uv.y*.09-uv.x*.025;
 if(kind<.5) {
  float filaments=noise(fibre*float2(.23,1.19));
  float whiskers=smoothstep(.60,.92,filaments);
  float weave=(sin((p.x+p.y*.06)*2.45)*sin((p.y-p.x*.04)*2.41));
  value+=grain*(.52*micro+.39*broad-.34*pores-.37*whiskers+.32*weave*anisotropy);
 } else if(kind<1.5) {
  float reflected=uv.y+uv.x*.21;
  // Softbox reflection broadens as the surface gets rougher.
  float spread=.065+rough*.27;
  float light=bell((reflected-.24)/spread);
  float bounce=bell((uv.y-.90)/.17);
  float falloff=smoothstep(.18,.21,reflected)*(1.-smoothstep(.25,.32,reflected));
  value+=sheen*(.39*light+.17*bounce+.22*(1.-rough)*falloff);
  value+=grain*(micro*.33+broad*.37-pores*.15+slivers*.49*anisotropy);
 } else if(kind<2.5) {
  // Lengthwise cuts of different lengths, with a soft transverse specular band.
  // Keep each fine band irregular; no repeating transverse weave or low-frequency noise.
  float ribbon=uv.x+uv.y*.11;
  float lobe=bell((ribbon-.46)/(.13+rough*.28));
  float bounce=bell((ribbon-.91)/(.07+rough*.21));
  float cut=noise(float2(p.x*.033,p.y*3.4)+float2(p.y*.009,19.0))-.5;
  float scratch=noise(float2(p.x*.112,p.y*4.8)+35.)-.5;
  float polished=bell((ribbon-.47)/(.04+rough*.10));
  value+=sheen*(.59*lobe+.31*bounce+.18*(1.-rough)*polished-.24);
  value+=grain*(.13*micro+(cut*.60+scratch*.28)*anisotropy);
 }
 float3 color=pigment+(value>=0.? (1.-pigment)*value:pigment*value);
 // Protect small light labels from bright specular peaks on dark materials.
 // For dark labels, protect the lower end of the attainable luminance instead.
 if(dot(ink,float3(.213,.715,.072))>.5) {
  color=min(color,pigment+float3(max(.018,.46-max(pigment.r,max(pigment.g,pigment.b)))));
 } else {
  color=max(color,pigment*.79);
 }
 return half4(clamp(color,0.,1.),1.);
}`, error=>{throw Error(error);});
if(!optics)throw Error("Skia could not compile the JCard material shader");

const outputDir=new URL("../assets/jcard/materials/",import.meta.url);
mkdirSync(outputDir,{recursive:true});
const rgb=hex=>[1,3,5].map(start=>parseInt(hex.slice(start,start+2),16)/255);
const sizes={preview:[288,192],full:[864,576]};
const sourcesFile=new URL("../src/theme/jcard-material-assets.ts",import.meta.url);
const existing=readFileSync(sourcesFile,"utf8").split("\n");
const selected=process.argv.find(arg=>arg.startsWith("--only="))?.slice("--only=".length);
const engraving=process.argv.find(arg=>arg.startsWith("--engraving="))?.slice("--engraving=".length);
if(selected&&!Object.hasOwn(conductors,selected))throw Error("Unknown conductor "+selected);
const metals=Object.keys(jcardMaterialFinishes).filter(id=>Object.hasOwn(conductors,id)&&(!selected||id===selected));
const metalsOnly=Boolean(selected)||process.argv.includes("--metals-only");
const surfacesOnly=process.argv.includes("--surfaces-only");
const engravingsOnly=process.argv.includes("--engravings-only");
const liveMasksOnly=process.argv.includes("--live-masks");
if(surfacesOnly&&engravingsOnly)throw Error("Select at most one asset family");
const renderer=makePbrRenderer(skia);

function legacyPng(id,material,width,height){
 const surface=skia.MakeSurface(width,height);
 if(!surface)throw Error("Skia could not allocate a staging surface");
 const kind=["paper","plastic","metal"].indexOf(material.family);
 const shader=optics.makeShader([width,height,...rgb(material.base),...rgb(material.ink),kind,
  material.sheen,material.roughness,material.grain,material.direction,material.seed]);
 const paint=new skia.Paint();
 try{
  paint.setShader(shader);
  surface.getCanvas().drawPaint(paint);
  surface.flush();
  const image=surface.makeImageSnapshot();
  try{
   const png=image.encodeToBytes(skia.ImageFormat.PNG);
   if(!png)throw Error("Skia could not encode "+id);
   return png;
  }finally{image.delete();}
 }finally{paint.delete();shader.delete();surface.delete();}
}

function webp(png,quality,output,resize=[]){
 return execFileSync("convert",["png:-",...resize,"-strip","-define","webp:method=6",
  "-quality",String(quality),output],{input:png});
}

function renderSurfaces(){
 const sources=["// Generated by scripts/render-jcard-materials.mjs.",
  'import type {JCardRenderedMaterial} from "./jcard-material-finish";',"export const materialSources={"];
 for(const [id,material] of Object.entries(jcardMaterialFinishes)){
  if(metalsOnly&&!metals.includes(id)){
   const binding=existing.find(line=>line.startsWith(' "'+id+'":'));
   if(!binding)throw Error("Existing material binding not found: "+id);
   sources.push(binding);
   continue;
  }
  // Oversample with the same normal field, then filter the reflected light for the preview.
  const conductor=conductors[id];
  const detail=conductor?renderer.render(conductor,...sizes.full):null;
  const binding={};
  for(const [resolution,[width,height]] of Object.entries(sizes)){
   const bytes=detail??legacyPng(id,material,width,height);
   const name=`v${materialSurfaceVersion(id)}-${id}-${resolution}.webp`;
   const resize=detail&&resolution==="preview"?["-filter","Lanczos","-resize",`${width}x${height}!`]:[];
   webp(bytes,94,fileURLToPath(new URL(name,outputDir)),resize);
   binding[resolution]=`require("../../assets/jcard/materials/${name}")`;
   if(resolution==="preview"){
    const miniature=webp(bytes,80,"webp:-",["-resize","8x6!"]);
    binding.placeholder=JSON.stringify("data:image/webp;base64,"+miniature.toString("base64"));
   }
  }
  sources.push(` "${id}":{preview:${binding.preview},full:${binding.full},placeholder:${binding.placeholder}},`);
 }
 sources.push("} as const satisfies Record<JCardRenderedMaterial,{preview:number;full:number;placeholder:string}>;");
 writeFileSync(sourcesFile,sources.join("\n")+"\n");

}

function writeEngravingBindings(metals,groups){
 const source=["// Generated by scripts/render-jcard-materials.mjs.",
  'import type {JCardEngraving} from "./jcard-engraving";',
  'export const engravingSources: Record<string, Record<Exclude<JCardEngraving,"none">, {personal:number;business:number}>> = {'];
 const ids=new Set(Object.keys(groups).map(key=>key.split("-")[0]));
 for(const metal of metals){
  source.push(` "${metal}":{`);
  for(const engraving of ids){
   const faces=["personal","business"].map(side=>
    `${side}:require("../../assets/jcard/engravings/${metal}-${groups[engraving+"-"+side]}.webp")`);
   source.push(`  "${engraving}":{${faces.join(",")}},`);
  }
  source.push(" },");
 }
 source.push("};");
 const target=new URL("../src/theme/jcard-engraving-assets.ts",import.meta.url);
 writeFileSync(target,source.join("\n")+"\n");
}

function renderPerforation(id,key,map,width,height,directory){
 const base=skia.MakeImageFromEncoded(readFileSync(new URL(`v${materialSurfaceVersion(id)}-${id}-full.webp`,outputDir)));
 if(!base)throw Error("Missing conductor surface for "+id);
 try{
  const prefix=`${id}-${key}-p2`;
  const surface=renderer.render(conductors[id],width,height,map,"e1",base);
  const backing=renderer.render(conductors[id],width,height,map,"backing",undefined,rgb(jcardMaterialFinishes[id].line));
  webp(surface,94,fileURLToPath(new URL(prefix+"-full.webp",directory)));
  webp(surface,93,fileURLToPath(new URL(prefix+"-preview.webp",directory)),["-filter","Triangle","-resize","288x181!"]);
  webp(backing,90,fileURLToPath(new URL(prefix+"-backing.webp",directory)),["-filter","Triangle","-resize","432x272!"]);
 }finally{base.delete();}
}

function writePerforationBindings(metals,groups){
 const source=["// Generated by scripts/render-jcard-materials.mjs.",
  'import type {JCardEngravingSide} from "./jcard-engraving";',
  'type PerforationSources={preview:number;full:number;backing:number};',
  'const sources: Partial<Record<string, Record<JCardEngravingSide,PerforationSources>>> = {'];
 for(const id of metals){
  source.push(` "${id}":{`);
  for(const side of ["personal","business"]){
   const prefix=`${id}-${groups["e1-"+side]}-p2`;
   const variants=["preview","full","backing"].map(tier=>`${tier}:require("../../assets/jcard/engravings/${prefix}-${tier}.webp")`);
   source.push(`  "${side}":{${variants.join(",")}},`);
  }
  source.push(" },");
 }
 source.push("};",
  'export function perforationSources(id:string,engraving:string|undefined,side:JCardEngravingSide){',
  ' return engraving==="e1"&&Object.hasOwn(sources,id)?sources[id]?.[side]:undefined;',
  '}');
 writeFileSync(new URL("../src/theme/jcard-perforation-assets.ts",import.meta.url),source.join("\n")+"\n");
}

function renderEngravings(){
 const work=mkdtempSync(join(tmpdir(),"jobin-pbr-"));
 try{
  const rasterizer=fileURLToPath(new URL("./render-jcard-engravings.py",import.meta.url));
  execFileSync("python3",[rasterizer,work,...(engraving?["--engraving",engraving]:[])],{stdio:"inherit"});
  const {groups,width,height,viewBox,hiveCells}=JSON.parse(readFileSync(join(work,"masks.json"),"utf8"));
  const directory=new URL("../assets/jcard/engravings/",import.meta.url);
  for(const key of new Set(Object.values(groups))){
   const technique=key.split("-")[0];
   if(liveMasksOnly&&!["b1","g","e1"].includes(technique))continue;
   const map=makeCutMap(skia,readFileSync(join(work,key+"-coverage.png")),
    readFileSync(join(work,key+"-details.png")),width,height,technique,{viewBox,cells:hiveCells[key]});
   try{
    if(liveMasksOnly){
     const target=new URL("../assets/jcard/optics/",import.meta.url);
     mkdirSync(target,{recursive:true});
     writeFileSync(new URL(key+".png",target),map.image.encodeToBytes(skia.ImageFormat.PNG));
     continue;
    }
    for(const id of metals){
     if(technique==="e1")renderPerforation(id,key,map,width,height,directory);
     // Retain the original binding as the legacy surface overlay. E1 cards
     // explicitly use the versioned through-cut surface and matching backing.
     if(technique==="e1")continue;
     const pixels=renderer.render(conductors[id],width,height,map,technique);
     webp(pixels,94,fileURLToPath(new URL(`${id}-${key}.webp`,directory)),
      ["-filter",technique==="b1"||technique==="g"?"Lanczos2":"Triangle","-resize","432x272!"]);
    }
   }finally{map.image.delete();}
  }
  if(!liveMasksOnly&&!selected&&groups["e1-personal"])writePerforationBindings(metals,groups);
  if(!liveMasksOnly&&!selected&&!engraving)writeEngravingBindings(metals,groups);
 }finally{rmSync(work,{recursive:true,force:true});}
}
try{
 if(!engravingsOnly&&!liveMasksOnly)renderSurfaces();
 if(!surfacesOnly)renderEngravings();
}finally{
 renderer.delete();
 optics.delete();
}

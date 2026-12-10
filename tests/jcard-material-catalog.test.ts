import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
import {JCARD_BACKGROUND_GROUPS,getPremiumBackground,isPremiumBackground} from "../src/theme/jcard-premium-backgrounds.ts";
import {isRenderedMaterial,jcardMaterialFinishes,materialSurfaceVersion,materialInk,PAPER_LIGHT_FOIL,type JCardRenderedMaterial} from "../src/theme/jcard-material-finish.ts";
import {createMaterialCache,createMaterialDecodeQueue,materialDetailKey,materialPresentation,MATERIAL_DETAIL_SIZE,MATERIAL_PREVIEW_SIZE} from "../src/lib/jcard-material-cache.ts";

const path=(name:string)=>readFileSync(name,"utf8");
test("Six selectable metals and saved-only styles remain distinct",()=>{
 const groups=JCARD_BACKGROUND_GROUPS;
 assert.deepEqual(groups.map(group=>group.items.length),[5,5,6]);
 assert.deepEqual(groups[0].items.map(item=>item.id),["original","paper-light","paper-dark","paper-linen","paper-kraft"]);
 for(const id of ["paper-sand","paper-slate","classic-navy","finish-black-titanium","metal-gunmetal-edge"]){
  assert.ok(getPremiumBackground(id));
  assert.ok(groups.every(group=>group.items.every(item=>item.id!==id)));
 }
 assert.ok(groups[0].items.every(item=>!isPremiumBackground(item.id)));
 assert.ok(groups.slice(1).every(group=>group.items.every(item=>isPremiumBackground(item.id))));
 const sql=path("supabase/security-review/jcard-metal-refinement.sql");
 const previous=path("supabase/security-review/jcard-material-engine.sql");
 for(const id of previous.match(/'[^']+'/g)??[])assert.ok(sql.includes(id));
 for(const {items} of groups)for(const {id} of items)assert.ok(sql.includes("'"+id+"'"));
 assert.doesNotMatch(sql,/disable row level|grant |delete from|update public/i);
});

test("New materials ship two complete WebP sizes and a matching inline fallback",()=>{
 const sources=path("src/theme/jcard-material-assets.ts");
 assert.equal(materialSurfaceVersion("metal-gunmetal-edge"),2);
 for(const {id} of JCARD_BACKGROUND_GROUPS[2].items){
  assert.equal(materialSurfaceVersion(id as JCardRenderedMaterial),6);
 }
 for(const id of ["metal-brushed-copper","metal-rose-gold"] as const){
  assert.equal(materialInk(id,"identity"),undefined);
 }
 let total=0;
 for(const id of Object.keys(jcardMaterialFinishes)){
  const definition=sources.split('\n').find(row=>row.trimStart().startsWith('"'+id+'":'));
  assert.ok(definition?.includes("data:image/webp;base64,"));
  for(const [tier,[width,height]] of Object.entries({preview:MATERIAL_PREVIEW_SIZE,full:MATERIAL_DETAIL_SIZE})){
   const filename=`v${materialSurfaceVersion(id as JCardRenderedMaterial)}-${id}-${tier}.webp`;
   assert.ok(definition?.includes(filename));
   const bytes=readFileSync("assets/jcard/materials/"+filename);
   assert.equal(bytes.subarray(0,4).toString(),"RIFF");
   assert.equal(bytes.readUInt32LE(4)+8,bytes.length);
   assert.equal(bytes.subarray(8,16).toString(),"WEBPVP8 ");
   assert.equal(bytes.readUInt16LE(26)&0x3fff,width);
   assert.equal(bytes.readUInt16LE(28)&0x3fff,height);
   total+=bytes.length;
  }
 }
 assert.ok(total<1024*1024,"the complete catalog stays under 1 MiB of new assets");
 assert.equal(isRenderedMaterial("constructor"),false);
 assert.equal(isRenderedMaterial("original"),false);
 const paperFoil=materialInk("paper-linen","primary"),pressed=materialInk("paper-linen","secondary");
 const plastic=materialInk("plastic-frost-clear","secondary"),etched=materialInk("metal-graphite","icon");
 assert.equal(paperFoil?.depth,.8);assert.equal(paperFoil?.raised,true);
 assert.equal(pressed?.depth,.7);assert.equal(pressed?.raised,false);
 assert.equal(plastic?.depth,1);assert.equal(plastic?.raised,true);
 assert.equal(etched?.depth,.9);assert.equal(etched?.raised,false);
 assert.notEqual(materialInk("paper-linen","primary")?.top,materialInk("paper-kraft","primary")?.top);
 assert.notEqual(materialInk("metal-brushed-silver","icon")?.top,etched?.top);
 assert.match(path("src/components/JCardPremiumTexture.tsx"),/grainOpacity=\{0.13\}/);
 assert.doesNotMatch(path("src/components/JCardMaterialSurface.tsx"),/Canvas|Accelerometer|useSharedValue|withTiming/);
});

test("Materials share resolution buckets and the decoded LRU accounts for bytes",()=>{
 assert.equal(materialPresentation(300,95,false,3),"preview","Wallet always uses thumbnails");
 assert.equal(materialPresentation(100,80,true,2),"preview");
 assert.equal(materialPresentation(288,230,true,1),"full");
 assert.notEqual(materialDetailKey("paper-linen",1),materialDetailKey("paper-linen",2));
 const cache=createMaterialCache<string>(10);
 cache.retain("linen","A",4);cache.retain("kraft","B",4);
 assert.equal(cache.read("linen"),"A");
 cache.retain("metal","C",4);
 assert.equal(cache.read("kraft"),undefined);
 assert.equal(cache.bytes,8);
 cache.retain("linen","original",3);
 cache.retain("too large","D",12);
 assert.equal(cache.read("linen"),"original");
 assert.equal(cache.read("too large"),undefined);
 assert.equal(cache.bytes,7);
 cache.clear();
 assert.equal(cache.bytes,0);
 assert.equal(cache.read("metal"),undefined);
});

test("Obsolete jobs skip decoding, active consumers share one result, and canceled views stay silent",async()=>{
 const queued:(()=>void)[]=[],decoded:string[]=[],published:string[]=[];
 const queue=createMaterialDecodeQueue<string>(run=>queued.push(run));
 const subscribe=(id:string,receiver:string)=>queue.request(id,async()=>{decoded.push(id);return id;},id=>published.push(receiver+":"+id));
 const cancelFirst=subscribe("linen","previous");
 const cancelSecond=subscribe("metal","hidden");
 subscribe("metal","active");
 subscribe("metal","second active");
 cancelFirst();cancelSecond();
 while(queued.length){
  queued.shift()!();
  await new Promise<void>(resolve=>setImmediate(resolve));
 }
 assert.deepEqual(decoded,["metal"]);
 assert.deepEqual(published,["active:metal","second active:metal"]);
});

test("All exported surfaces preserve 4.5:1 contrast with their information ink",async()=>{
 const {default:initialize}=await import("canvaskit-wasm");
 const skia=await initialize();
 const channel=Array.from({length:256},(_,i)=>i<=10?i/255/12.92:Math.pow((i/255+.055)/1.055,2.4));
 const luminance=(r:number,g:number,b:number)=>.2126*channel[r]+.7152*channel[g]+.0722*channel[b];
 for(const [id,material] of Object.entries(jcardMaterialFinishes)){
  const ink=Buffer.from(material.ink.slice(1),"hex");
  const inkLuminance=luminance(ink[0],ink[1],ink[2]);
  for(const tier of ["preview","full"]){
   const image=skia.MakeImageFromEncoded(readFileSync(`assets/jcard/materials/v${materialSurfaceVersion(id as JCardRenderedMaterial)}-${id}-${tier}.webp`));
   assert.ok(image);
   try{
    const pixels=image.readPixels(0,0,{width:image.width(),height:image.height(),alphaType:skia.AlphaType.Opaque,
     colorType:skia.ColorType.RGBA_8888,colorSpace:skia.ColorSpace.SRGB});
    assert.ok(pixels instanceof Uint8Array);
    const histogram=new Uint32Array(256);
    let minimum=Infinity;
    for(let n=0;n<pixels.length;n+=4){
     const l=luminance(pixels[n],pixels[n+1],pixels[n+2]);
     histogram[Math.min(255,Math.floor(l*256))]++;
     minimum=Math.min(minimum,(Math.max(l,inkLuminance)+.05)/(Math.min(l,inkLuminance)+.05));
    }
    assert.ok(minimum>=4.5,`${id} ${tier} contrast ${minimum.toFixed(3)}:1`);
    if(materialSurfaceVersion(id as JCardRenderedMaterial)===6){
     let count=0;
     const cumulative=histogram.map(value=>count+=value);
     const percentile=(fraction:number)=>cumulative.findIndex(value=>value>=pixels.length/4*fraction)/256;
     assert.ok(percentile(.9)>=percentile(.1)*1.35,`${id} ${tier} retains a visible specular range`);
     assert.ok(percentile(.99)<.91,`${id} ${tier} retains the highlight shoulder`);
    }
   }finally{image.delete();}
  }
 }
});

test("Paper Light name-only foil has a distinct polished lip and keeps readable pigment",()=>{
 const ink=materialInk("paper-light","identity");
 assert.equal(ink?.raised,true);
 assert.equal(ink?.depth,PAPER_LIGHT_FOIL.depth);
 assert.equal(ink?.top,PAPER_LIGHT_FOIL.top);
 assert.equal(ink?.bottom,PAPER_LIGHT_FOIL.bottom);
 for(const role of ["primary","secondary","icon","mark"] as const)assert.equal(materialInk("paper-light",role)?.raised,false);
 for(const id of ["original","paper-dark","paper-linen","paper-kraft",...Object.keys(jcardMaterialFinishes)]){
  assert.deepEqual(materialInk(id,"identity"),materialInk(id,"primary"),id);
 }
 const luminance=(hex:string)=>[1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255)
  .map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4)
  .reduce((v,x,i)=>v+x*[.2126,.7152,.0722][i],0);
 const bg=getPremiumBackground("paper-light");
 assert.ok(bg);
 const ratio=(luminance(bg.base)+.05)/(luminance(PAPER_LIGHT_FOIL.face)+.05);
 assert.ok(ratio>=4.5,"nominal face contrast on the approved cream pigment");
 assert.ok(PAPER_LIGHT_FOIL.upperOffset<0&&PAPER_LIGHT_FOIL.lowerOffset>PAPER_LIGHT_FOIL.sideOffset);
 assert.match(path("src/components/JCardProfileIdentity.tsx"),/inkRole="identity"/);
 assert.match(path("src/components/SavedJCardsGallery.tsx"),/compact=\{!expanded\} inkRole="identity"/);
 assert.match(path("src/components/JCardMaterialDetails.tsx"),/id==="paper-light"&&role==="identity"/);
});

test("Approved reliefs cover ten geometries, both faces and six metals with one isolated cached overlay for each unique face and pigment",async()=>{
 const {createHash}=await import("node:crypto");
 const {JCARD_ENGRAVINGS,normalizeJCardEngraving}=await import("../src/theme/jcard-engraving.ts");
 const contour=readFileSync("assets/jcard/engravings/catalog.svg");
 assert.equal(createHash("sha256").update(contour).digest("hex"),"8ed4baf56f919faa873c5108898f1f22b758af96b5d1f50d00915bed2d98664c");
 assert.doesNotMatch(contour.toString(),/<text|<image|<script/);
 assert.deepEqual(JCARD_ENGRAVINGS.map(option=>option.id),["none","a2","b1","c1","d3","e1","f","g","h1","i","j1"]);
 assert.equal(normalizeJCardEngraving("unknown"),"none");
 const bindings=path("src/theme/jcard-engraving-assets.ts");
 const imported=[...bindings.matchAll(/require\("\.\.\/\.\.\/(assets\/jcard\/engravings\/[^"]+\.webp)"\)/g)].map(match=>match[1]);
 assert.equal(imported.length,120);
 assert.equal(new Set(imported).size,102,"equivalent face masks share the same decoded overlay");
 const byMetal=JCARD_BACKGROUND_GROUPS[2].items.map(item=>imported.filter(asset=>asset.includes("/"+item.id+"-")).length);
 assert.deepEqual(byMetal,[20,20,20,20,20,20]);
 let total=0;
 for(const file of new Set(imported)){
  const bytes=readFileSync(file);
  assert.equal(bytes.subarray(0,4).toString(),"RIFF");
  assert.equal(bytes.subarray(8,16).toString(),"WEBPVP8X");
  assert.ok(bytes[20]&16,"relief has an alpha channel");
  assert.equal(bytes.readUIntLE(24,3)+1,432);
  assert.equal(bytes.readUIntLE(27,3)+1,272);
  total+=bytes.length;
 }
 assert.ok(total<600*1024,"overlays stay below 600 KiB");
 assert.ok(!bindings.includes("metal-gunmetal-edge"));
});

test("Hive Dimension has a solid recessed floor and leaves its clear zone transparent",async()=>{
 const {default:initialize}=await import("canvaskit-wasm");
 const skia=await initialize();
 for(const {id} of JCARD_BACKGROUND_GROUPS[2].items){
  const image=skia.MakeImageFromEncoded(readFileSync(`assets/jcard/engravings/${id}-g-personal.webp`));
  assert.ok(image,id);
  try{
   const alpha=(x:number,y:number)=>image.readPixels(x,y,{width:1,height:1,alphaType:skia.AlphaType.Unpremul,
    colorType:skia.ColorType.RGBA_8888,colorSpace:skia.ColorSpace.SRGB})?.[3]??-1;
   assert.ok(alpha(400,108)>=240,`${id} has a defined floor in the lower cell`);
   assert.equal(alpha(216,136),0,`${id} preserves the clear center`);
  }finally{image.delete();}
 }
});

test("Offline conductor shader turns an exact mask into a recessed surface with no exterior paint",async()=>{
 const {default:initialize}=await import("canvaskit-wasm");
 const {conductors,makeCutMap,makePbrRenderer}=await import(new URL("../scripts/jcard-pbr-optics.mjs",import.meta.url).href);
 const skia=await initialize(),width=48,height=32;
 const info={width,height,colorType:skia.ColorType.RGBA_8888,
  alphaType:skia.AlphaType.Unpremul,colorSpace:skia.ColorSpace.SRGB};
 const pixels=new Uint8Array(width*height*4);
 for(let y=6;y<26;y++)for(let x=8;x<40;x++)pixels.set([100,100,100,255],(y*width+x)*4);
 const mask=skia.MakeImage(info,pixels,width*4);
 assert.ok(mask);
 const png=mask.encodeToBytes(skia.ImageFormat.PNG);
 mask.delete();
 assert.ok(png);
 const cut=makeCutMap(skia,png,png,width,height);
 const renderer=makePbrRenderer(skia);
 try{
  const probe=(x:number,y:number)=>{
   const sample:unknown=cut.image.readPixels(x,y,{...info,width:1,height:1});
   assert.ok(sample instanceof Uint8Array);
   return sample;
  };
  assert.equal(probe(0,0)[0],0);
  assert.equal(probe(16,16)[0],255);
  assert.ok(probe(16,16)[1]>probe(8,16)[1],"the interior is below the lip");
  assert.ok(probe(10,16)[2]>probe(16,16)[2],"the wall has a distinct roughness profile");
  const copper=conductors["metal-brushed-copper"];
  const result=skia.MakeImageFromEncoded(renderer.render(copper,width,height,cut));
  assert.ok(result);
  try{
   const alpha=(x:number,y:number)=>result.readPixels(x,y,{...info,width:1,height:1})?.[3];
   assert.equal(alpha(0,0),0);
   assert.equal(alpha(24,16),255);
  }finally{result.delete();}
 }finally{renderer.delete();cut.image.delete();}
});

test("Pilot perforations open both the conductor and the backing at the approved SVG coordinates",async()=>{
 const {default:initialize}=await import("canvaskit-wasm");
 const skia=await initialize();
 const catalog=path("assets/jcard/engravings/catalog.svg");
 for(const side of ["personal","business"]){
  const group=catalog.split('id="e1-'+side+'"')[1].split("</g>")[0];
  const centers=[...group.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)"/g)];
  assert.ok(centers.length>=30);
  for(const {id} of JCARD_BACKGROUND_GROUPS[2].items)for(const [tier,width,height] of [
   ["full",864,544],["preview",288,181],["backing",432,272],
  ] as const){
   const file=`assets/jcard/engravings/${id}-e1-${side}-p2-${tier}.webp`;
   const image=skia.MakeImageFromEncoded(readFileSync(file));
   assert.ok(image,file);
   try{
    assert.equal(image.width(),width);
    assert.equal(image.height(),height);
    const pixels=image.readPixels(0,0,{width,height,alphaType:skia.AlphaType.Unpremul,colorType:skia.ColorType.RGBA_8888,colorSpace:skia.ColorSpace.SRGB});
    assert.ok(pixels instanceof Uint8Array);
    const alpha=(x:number,y:number)=>pixels[(y*width+x)*4+3];
    for(const [,cx,cy] of centers){
     const x=Math.floor((Number(cx)-8)*width/324),y=Math.floor((Number(cy)-6)*height/204.3);
     const minimum=Math.min(alpha(x,y),alpha(x-1,y),alpha(x,y+1),alpha(x-1,y+1));
     assert.ok(minimum<=(tier==="preview"?68:8),`${file} at ${cx},${cy}: ${minimum}`);
    }
    assert.equal(alpha(width>>1,height>>1),255,`${file} keeps the center solid`);
   }finally{image.delete();}
  }
 }
});

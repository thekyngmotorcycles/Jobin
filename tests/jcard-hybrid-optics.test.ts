import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import initialize from "canvaskit-wasm";
import {conductors,jcardLiveSkSL} from "../src/theme/jcard-pbr-shader.ts";
import {jcardOpticalVisible,jcardOpticalYaw} from "../src/lib/jcard-optical-motion.ts";
import {hasAcceleratedWebGL} from "../src/lib/jcard-skia-platform.web.ts";

test("Optical updates stop at rest and the reverse follows the same camera axis",()=>{
 assert.equal(jcardOpticalYaw(0),0);
 assert.equal(jcardOpticalYaw(.2),0);
 assert.equal(jcardOpticalYaw(179.5),0);
 assert.equal(jcardOpticalYaw(180),0);
 assert.equal(jcardOpticalYaw(36),jcardOpticalYaw(216));
 assert.ok(jcardOpticalYaw(42)>0&&jcardOpticalYaw(138)<0);
});

test("Only the visible face renders and its suspension follows the profile parallax",()=>{
 assert.ok(jcardOpticalVisible(35,"personal",60,310,true));
 assert.ok(!jcardOpticalVisible(35,"business",60,310,true));
 assert.ok(jcardOpticalVisible(120,"business",60,310,true));
 assert.ok(!jcardOpticalVisible(90,"personal",0,310,true));
 assert.ok(!jcardOpticalVisible(120,"business",0,310,false));
 assert.ok(jcardOpticalVisible(35,"personal",570,310,true));
 assert.ok(!jcardOpticalVisible(35,"personal",650,310,true));
});

test("The browser leaves software or missing WebGL on the WebP path",()=>{
 const context=(renderer:string)=>({
  getExtension:()=>({UNMASKED_RENDERER_WEBGL:0x9246}),
  getParameter:()=>renderer,
 }) as unknown as WebGL2RenderingContext;
 assert.equal(hasAcceleratedWebGL(null),false);
 assert.equal(hasAcceleratedWebGL(context("ANGLE (Google, Vulkan SwiftShader Device)")),false);
 assert.equal(hasAcceleratedWebGL(context("llvmpipe (LLVM 19.1.1)")),false);
 assert.ok(hasAcceleratedWebGL(context("ANGLE (Qualcomm, Adreno 650)")));
});

test("Shared live PBR shader renders three distinct cuts and keeps the E1 through bore",async()=>{
 const skia=await initialize();
 const effect=skia.RuntimeEffect.Make(jcardLiveSkSL,message=>assert.fail(message));
 assert.ok(effect);
 const material=conductors["metal-brushed-silver"];
 const width=864,height=544;
 const base=skia.Shader.MakeColor(skia.Color(185,185,181),skia.ColorSpace.SRGB);
 const surface=skia.MakeSurface(104,112);
 assert.ok(surface);
 const paint=new skia.Paint();
 try{
  for(const [key,technique,x,y] of [
   ["b1-personal",2,10,44],["g-personal",3,742,157],["e1-personal",4,10,31],
  ] as const){
   const mask=skia.MakeImageFromEncoded(readFileSync(`assets/jcard/optics/${key}.png`));
   assert.ok(mask,key);
   assert.deepEqual([mask.width(),mask.height()],[width,height]);
   const cut=mask.makeShaderOptions(skia.TileMode.Clamp,skia.TileMode.Clamp,skia.FilterMode.Nearest,skia.MipmapMode.None);
   try{
    const frames:Uint8Array[]=[];
    for(const yaw of [0,.52]){
     const constants=[width,height,...material.eta,...material.extinction,...material.roughness,
      material.exposure,material.angle,material.seed,technique,0,0,0,yaw];
     const shader=effect.makeShaderWithChildren(constants,[cut,base]);
     paint.setShader(shader);
     const canvas=surface.getCanvas();
     canvas.clear(skia.TRANSPARENT);
     canvas.save();
     canvas.translate(-x,-y);
     canvas.drawRect(skia.XYWHRect(x,y,104,112),paint);
     canvas.restore();
     surface.flush();
     const image=surface.makeImageSnapshot();
     const rgba=image.readPixels(0,0,{width:104,height:112,colorType:skia.ColorType.RGBA_8888,
      alphaType:skia.AlphaType.Unpremul,colorSpace:skia.ColorSpace.SRGB});
     assert.ok(rgba instanceof Uint8Array);
     frames.push(rgba);
     image.delete();
     shader.delete();
    }
    assert.notDeepEqual(frames[0],frames[1],key+" reacts to the yaw");
    const pixelAlpha=(column:number,row:number)=>frames[0][(row*104+column)*4+3];
    assert.equal(pixelAlpha(3,3),255,key+" keeps untouched metal opaque");
    if(technique===4)assert.ok(pixelAlpha(22,14)<8,"the approved circular aperture is transparent");
    else assert.ok(frames[0].filter((value,index)=>index%4===3&&value<255).length===0);
   }finally{cut.delete();mask.delete();}
  }
 }finally{paint.delete();surface.delete();base.delete();effect.delete();}
});

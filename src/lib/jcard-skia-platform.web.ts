let available:boolean|undefined;

export function hasAcceleratedWebGL(gl:WebGL2RenderingContext|null){
 if(!gl)return false;
 const info=gl.getExtension("WEBGL_debug_renderer_info");
 const renderer=info?String(gl.getParameter(info.UNMASKED_RENDERER_WEBGL)):"";
 return !/swiftshader|llvmpipe|softpipe|software renderer|microsoft basic render/i.test(renderer);
}

export function canUseJCardSkia(){
 if(typeof document==="undefined")return false;
 if(available!==undefined)return available;
 try{
  const gl=document.createElement("canvas").getContext("webgl2");
  available=hasAcceleratedWebGL(gl);
  gl?.getExtension("WEBGL_lose_context")?.loseContext();
 }catch{
  available=false;
 }
 return available;
}

export async function loadJCardSkia(){
 const {LoadSkiaWeb}=await import("@shopify/react-native-skia/lib/module/web/LoadSkiaWeb");
 await LoadSkiaWeb({locateFile:()=>"/jcard-optics/skia-2.2.12.wasm"});
}

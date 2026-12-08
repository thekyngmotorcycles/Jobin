import {Image,type ImageRef} from "expo-image";
import {AppState,Platform} from "react-native";
import {materialSurfaceVersion,type JCardRenderedMaterial} from "../theme/jcard-material-finish";
import {createMaterialCache,createMaterialDecodeQueue,materialDetailKey} from "./jcard-material-cache";
import type {SkImage} from "@shopify/react-native-skia";

export function scheduleMaterialIdle(run:()=>void){
 if(typeof requestIdleCallback==="function"){
  const id=requestIdleCallback(run);
  return ()=>cancelIdleCallback(id);
 }
 const id=setTimeout(run,32);
 return ()=>clearTimeout(id);
}

type DecodedMaterial=ImageRef|SkImage;
const cache=createMaterialCache<DecodedMaterial>(10*1024*1024);
const queue=createMaterialDecodeQueue<DecodedMaterial>(scheduleMaterialIdle);
let memoryRevision=0;
if(Platform.OS!=="web"){
 AppState.addEventListener("memoryWarning",()=>{
  memoryRevision++;
  cache.clear();
 });
}

function textureKey(id:JCardRenderedMaterial,variant:string){
 return materialDetailKey(id+variant,materialSurfaceVersion(id));
}
export function readMaterialTexture(id:JCardRenderedMaterial,variant:string){
 return cache.read(textureKey(id,variant)) as ImageRef|undefined;
}
export function prepareMaterialTexture(id:JCardRenderedMaterial,variant:string,source:number,onReady:(image:ImageRef)=>void){
 return prepareTexture(textureKey(id,variant),()=>Image.loadAsync(source),image=>image.width*image.height*4,onReady);
}

export function readOpticalTexture(key:string){
 return cache.read("skia:"+key) as SkImage|undefined;
}

export function prepareOpticalTexture(key:string,decode:()=>Promise<SkImage>,onReady:(image:SkImage)=>void){
 return prepareTexture("skia:"+key,decode,image=>image.width()*image.height()*4,onReady);
}

function prepareTexture<T extends DecodedMaterial>(key:string,decode:()=>Promise<T>,bytes:(image:T)=>number,onReady:(image:T)=>void){
 return queue.request(key,async()=>{
  const old=cache.read(key);
  if(old)return old;
  if(AppState.currentState==="background")throw Error("Material request expired");
  const revision=memoryRevision;
  const image=await decode();
  if(queue.hasConsumers(key)&&revision===memoryRevision)cache.retain(key,image,bytes(image));
  return image;
 },image=>onReady(image as T));
}

import {Image,type ImageRef} from "expo-image";
import {AppState,Platform} from "react-native";
import {materialSurfaceVersion,type JCardRenderedMaterial} from "../theme/jcard-material-finish";
import {materialSources} from "../theme/jcard-material-assets";
import {createMaterialCache,createMaterialDecodeQueue,materialDetailKey} from "./jcard-material-cache";

export function scheduleMaterialIdle(run:()=>void){
 if(typeof requestIdleCallback==="function"){
  const id=requestIdleCallback(run);
  return ()=>cancelIdleCallback(id);
 }
 const id=setTimeout(run,32);
 return ()=>clearTimeout(id);
}

const cache=createMaterialCache<ImageRef>(10*1024*1024);
const queue=createMaterialDecodeQueue<ImageRef>(scheduleMaterialIdle);
let memoryRevision=0;
if(Platform.OS!=="web"){
 AppState.addEventListener("memoryWarning",()=>{
  memoryRevision++;
  cache.clear();
 });
}

export function readMaterialTexture(id:JCardRenderedMaterial){
 return cache.read(materialDetailKey(id,materialSurfaceVersion(id)));
}
export function prepareMaterialTexture(id:JCardRenderedMaterial,onReady:(image:ImageRef)=>void){
 const key=materialDetailKey(id,materialSurfaceVersion(id));
 return queue.request(key,async()=>{
  const old=cache.read(key);
  if(old)return old;
  if(AppState.currentState==="background")throw Error("Material request expired");
  const revision=memoryRevision;
  const image=await Image.loadAsync(materialSources[id].full);
  if(queue.hasConsumers(key)&&revision===memoryRevision)cache.retain(key,image,image.width*image.height*4);
  return image;
 },onReady);
}

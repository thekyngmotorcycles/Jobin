import {Platform,TurboModuleRegistry,type TurboModule} from "react-native";

let available:boolean|undefined;
export function canUseJCardSkia(){
 if(Platform.OS!=="android")return false;
 if(available!==undefined)return available;
 try{
  available=typeof TurboModuleRegistry.get<TurboModule&{install:()=>boolean}>("RNSkiaModule")?.install==="function";
 }catch{
  available=false;
 }
 return available;
}

export async function loadJCardSkia(){
 if(!canUseJCardSkia())throw Error("The installed Android build does not expose Skia");
}

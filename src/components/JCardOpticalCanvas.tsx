import {useEffect,useState,type ReactNode} from "react";
import {Asset} from "expo-asset";
import {Platform} from "react-native";
import {Canvas,FilterMode,Group,ImageShader,MipmapMode,Rect,Shader,Skia,type SkImage,type SkRuntimeEffect} from "@shopify/react-native-skia";
import {useDerivedValue,type SharedValue} from "react-native-reanimated";
import {prepareOpticalTexture,readOpticalTexture} from "../lib/jcard-material-images";
import {jcardOpticalYaw} from "../lib/jcard-optical-motion";
import {conductors,jcardLiveSkSL} from "../theme/jcard-pbr-shader";
import {JCARD_OPTICAL_HEIGHT,JCARD_OPTICAL_WIDTH} from "../theme/jcard-optical-masks";
import type {JCardRenderedMaterial} from "../theme/jcard-material-finish";

let compiled:SkRuntimeEffect|undefined;
function getEffect(){
 if(compiled)return compiled;
 const effect=Skia.RuntimeEffect.Make(jcardLiveSkSL);
 if(!effect)throw Error("Skia could not compile the JCard material");
 if(Platform.OS==="android"){
  const probe=Skia.Surface.MakeOffscreen(1,1);
  if(!probe)throw Error("Skia could not allocate an Android surface");
  probe.dispose();
 }
 compiled=effect;
 return effect;
}

function useOpticalTexture(source:number){
 const asset=Asset.fromModule(source);
 // Metro emits asset descriptors on web and numeric handles on Android.
 const key=asset.hash??asset.uri;
 const [decoded,setDecoded]=useState<SkImage|undefined>(()=>readOpticalTexture(key));
 useEffect(()=>{
  if(decoded)return;
  return prepareOpticalTexture(key,async()=>{
   await asset.downloadAsync();
   const data=await Skia.Data.fromURI(asset.localUri??asset.uri);
   try{
    const image=Skia.Image.MakeImageFromEncoded(data);
    if(!image)throw Error("Skia could not decode a JCard texture");
    return image;
   }finally{data.dispose();}
  },setDecoded);
 },[asset,decoded,key]);
 return decoded;
}

const extent={x:0,y:0,width:JCARD_OPTICAL_WIDTH,height:JCARD_OPTICAL_HEIGHT};
const size=[JCARD_OPTICAL_WIDTH,JCARD_OPTICAL_HEIGHT];
const sampling={filter:FilterMode.Linear,mipmap:MipmapMode.None};
const maskSampling={filter:FilterMode.Nearest,mipmap:MipmapMode.None};
const edgeColor=[0,0,0];

export default function JCardOpticalCanvas({id,base,mask,technique,width,height,angle,fallback}:{
 id:JCardRenderedMaterial;base:number;mask:number;technique:number;width:number;height:number;
 angle:SharedValue<number>;fallback:ReactNode;
}){
 const effect=getEffect();
 const baseImage=useOpticalTexture(base);
 const maskImage=useOpticalTexture(mask);
 const metal=conductors[id as keyof typeof conductors];
 if(!metal)throw Error("Missing JCard conductor parameters");
 const {eta,extinction,roughness,exposure,angle:grainAngle,seed}=metal;
 const yaw=useDerivedValue(()=>jcardOpticalYaw(angle.value));
 const uniforms=useDerivedValue(()=>({size,eta,extinction,roughness,exposure,angle:grainAngle,seed,engraved:technique,edgeColor,yaw:yaw.value}));
 if(!baseImage||!maskImage)return fallback;
 return <Canvas testID="jcard-skia-optics" colorSpace="srgb" pointerEvents="none" accessible={false} style={{width,height}}>
  <Group transform={[{scaleX:width/JCARD_OPTICAL_WIDTH},{scaleY:height/JCARD_OPTICAL_HEIGHT}]}>
   <Rect {...extent}>
    <Shader source={effect} uniforms={uniforms}>
     <ImageShader image={maskImage} rect={extent} fit="fill" tx="clamp" ty="clamp" sampling={maskSampling}/>
     <ImageShader image={baseImage} rect={extent} fit="fill" tx="clamp" ty="clamp" sampling={sampling}/>
    </Shader>
   </Rect>
  </Group>
 </Canvas>;
}

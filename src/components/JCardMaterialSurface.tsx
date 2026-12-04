import {memo,useEffect,useState} from "react";
import {PixelRatio,Platform,StyleSheet,View} from "react-native";
import {Image,type ImageRef,type ImageProps} from "expo-image";
import {jcardMaterialFinishes,type JCardRenderedMaterial} from "../theme/jcard-material-finish";
import {engravingSources} from "../theme/jcard-engraving-assets";
import type {JCardEngraving,JCardEngravingSide} from "../theme/jcard-engraving";
import {materialSources} from "../theme/jcard-material-assets";
import {materialPresentation} from "../lib/jcard-material-cache";
import {prepareMaterialTexture,readMaterialTexture,scheduleMaterialIdle} from "../lib/jcard-material-images";

const warmWebMaterials=new Set<JCardRenderedMaterial>();

function Surface({id,width,height,detail=false,active=true,priority="normal",engraving="none",side="personal"}:{id:JCardRenderedMaterial;width:number;height:number;detail?:boolean;active?:boolean;priority?:ImageProps["priority"];engraving?:JCardEngraving;side?:JCardEngravingSide}){
 const {base}=jcardMaterialFinishes[id];
 const sources=materialSources[id];
 const overlay=engraving==="none"?undefined:engravingSources[id]?.[engraving]?.[side];
 const [decoded,setDecoded]=useState<ImageRef>();
 const [webDetail,setWebDetail]=useState(()=>Platform.OS==="web"&&warmWebMaterials.has(id));
 const [detailDisplayed,setDetailDisplayed]=useState(false);
 const full=materialPresentation(width,height,detail,PixelRatio.get())==="full";
 const nativeTexture=full&&Platform.OS!=="web"?(decoded??readMaterialTexture(id)):undefined;
 useEffect(()=>{
  if(!full||!active||nativeTexture||webDetail)return;
  if(Platform.OS!=="web")return prepareMaterialTexture(id,setDecoded);
  // The browser reuses the same immutable URL. No JS-held blob or extra copy.
  return scheduleMaterialIdle(()=>setWebDetail(true));
 },[id,full,active,nativeTexture,webDetail]);
 const fullSource=nativeTexture??(full&&webDetail?sources.full:undefined);
 return <View testID={"jcard-material-"+id} pointerEvents="none" accessible={false} style={{width,height,backgroundColor:base,overflow:"hidden"}}>
  {(!fullSource||!detailDisplayed)&&<Image source={sources.preview} placeholder={sources.placeholder} placeholderContentFit="fill" priority={priority} contentFit="fill" cachePolicy="memory-disk" transition={0} accessible={false} style={StyleSheet.absoluteFill}/>}
  {fullSource&&<Image source={fullSource} contentFit="fill" cachePolicy="memory-disk" transition={0}
   onDisplay={()=>{if(Platform.OS==="web")warmWebMaterials.add(id);setDetailDisplayed(true);}} onError={()=>setDetailDisplayed(false)} accessible={false} style={StyleSheet.absoluteFill}/>}
  {overlay&&<Image key={overlay} testID={"jcard-engraving-"+engraving} source={overlay} contentFit="contain" cachePolicy="memory-disk"
   priority={priority} transition={0} accessible={false} style={StyleSheet.absoluteFill}/>}
 </View>;
}
export const JCardMaterialSurface=memo(Surface);

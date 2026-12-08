import {memo,useContext,useEffect,useState} from "react";
import {PixelRatio,Platform,StyleSheet,View} from "react-native";
import {Image,type ImageRef,type ImageProps} from "expo-image";
import {JCARD_PERFORATION_CLEAR,jcardMaterialFinishes,type JCardRenderedMaterial} from "../theme/jcard-material-finish";
import {engravingSources} from "../theme/jcard-engraving-assets";
import type {JCardEngraving,JCardEngravingSide} from "../theme/jcard-engraving";
import {materialSources} from "../theme/jcard-material-assets";
import {perforationSources} from "../theme/jcard-perforation-assets";
import {materialPresentation} from "../lib/jcard-material-cache";
import {prepareMaterialTexture,readMaterialTexture,scheduleMaterialIdle} from "../lib/jcard-material-images";
import {JCardOpticalAngle,type JCardOpticalViewport} from "../lib/jcard-optical-motion";
import {canUseJCardSkia} from "../lib/jcard-skia-platform";
import {opticalMask} from "../theme/jcard-optical-masks";
import {JCardOpticalSurface} from "./JCardOpticalSurface";

const warmWebMaterials=new Set<number>();

type SurfaceProps={id:JCardRenderedMaterial;width:number;height:number;detail?:boolean;active?:boolean;priority?:ImageProps["priority"];engraving?:JCardEngraving;side?:JCardEngravingSide;opticalViewport?:JCardOpticalViewport};
function Surface({id,width,height,detail=false,active=true,priority="normal",engraving="none",side="personal"}:SurfaceProps){
 const {base}=jcardMaterialFinishes[id];
 const sources=materialSources[id];
 const perforation=perforationSources(id,engraving,side);
 const variant=perforation?":e1-p2-"+side:"";
 const detailAsset=perforation?.full??sources.full;
 const previewAsset=perforation?.preview??sources.preview;
 const overlay=engraving==="none"||perforation?undefined:engravingSources[id]?.[engraving]?.[side];
 const [decoded,setDecoded]=useState<ImageRef>();
 const [webDetail,setWebDetail]=useState(()=>Platform.OS==="web"&&warmWebMaterials.has(detailAsset));
 const [detailDisplayed,setDetailDisplayed]=useState(false);
 const [detailFailed,setDetailFailed]=useState(false);
 const full=materialPresentation(width,height,detail,PixelRatio.get())==="full";
 const nativeTexture=full&&Platform.OS!=="web"?(decoded??readMaterialTexture(id,variant)):undefined;
 useEffect(()=>{
  if(!full||!active||nativeTexture||webDetail||detailFailed)return;
  if(Platform.OS!=="web")return prepareMaterialTexture(id,variant,detailAsset,setDecoded);
  // The browser reuses the same immutable URL. No JS-held blob or extra copy.
  return scheduleMaterialIdle(()=>setWebDetail(true));
 },[id,variant,detailAsset,full,active,nativeTexture,webDetail,detailFailed]);
 const fullSource=nativeTexture??(full&&webDetail?detailAsset:undefined);
 if(perforation){
  // Alpha from the preview and detail must not be composited twice along a bore.
  const detailSource=detailFailed?undefined:fullSource;
  return <View testID={"jcard-material-"+id} pointerEvents="none" accessible={false}
    style={{width,height,backgroundColor:JCARD_PERFORATION_CLEAR,overflow:"hidden"}}>
    <Image source={detailSource??previewAsset} testID="jcard-engraving-e1" contentFit="fill" cachePolicy="memory-disk"
      priority={priority} transition={0} accessible={false} style={StyleSheet.absoluteFill}
      onDisplay={()=>{if(detailSource&&Platform.OS==="web")warmWebMaterials.add(detailAsset);}}
      onError={()=>{if(detailSource)setDetailFailed(true);}}/>
  </View>;
 }
 return <View testID={"jcard-material-"+id} pointerEvents="none" accessible={false} style={{width,height,backgroundColor:base,overflow:"hidden"}}>
  {(!fullSource||!detailDisplayed)&&<Image source={previewAsset} placeholder={sources.placeholder} placeholderContentFit="fill" priority={priority} contentFit="fill" cachePolicy="memory-disk" transition={0} accessible={false} style={StyleSheet.absoluteFill}/>}
  {fullSource&&<Image source={fullSource} contentFit="fill" cachePolicy="memory-disk" transition={0}
   onDisplay={()=>{if(Platform.OS==="web")warmWebMaterials.add(detailAsset);setDetailDisplayed(true);}} onError={()=>setDetailDisplayed(false)} accessible={false} style={StyleSheet.absoluteFill}/>}
  {overlay&&<Image key={overlay} testID={"jcard-engraving-"+engraving} source={overlay} contentFit="contain" cachePolicy="memory-disk"
   priority={priority} transition={0} accessible={false} style={StyleSheet.absoluteFill}/>}
 </View>;
}
export const JCardMaterialSurface=memo(function MaterialSurface(props:SurfaceProps){
 const {id,engraving,side="personal",opticalViewport,width,height}=props;
 const angle=useContext(JCardOpticalAngle);
 const variant=perforationSources(id,engraving,side)?.full;
 const mask=opticalViewport&&angle?opticalMask(id,engraving,side):undefined;
 const fallback=<Surface key={variant??id} {...props}/>;
 if(!opticalViewport||!angle||!mask||!canUseJCardSkia())return fallback;
 return <JCardOpticalSurface key={id+":"+engraving+":"+side} id={id} width={width} height={height}
  base={materialSources[id].full} mask={mask.asset} technique={mask.technique} side={side}
  viewport={opticalViewport} angle={angle} fallback={fallback}/>;
});

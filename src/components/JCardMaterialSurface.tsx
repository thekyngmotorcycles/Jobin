import {createContext,memo,useContext,useEffect,useState} from "react";
import {Asset} from "expo-asset";
import {PixelRatio,Platform,StyleSheet,View} from "react-native";
import {Image,type ImageRef,type ImageProps} from "expo-image";
import {JCARD_PERFORATION_CLEAR,jcardMaterialFinishes,type JCardRenderedMaterial} from "../theme/jcard-material-finish";
import {engravingSources} from "../theme/jcard-engraving-assets";
import type {JCardEngraving,JCardEngravingSide} from "../theme/jcard-engraving";
import {materialSources} from "../theme/jcard-material-assets";
import {perforationSources} from "../theme/jcard-perforation-assets";
import {materialPresentation} from "../lib/jcard-material-cache";
import {prepareMaterialTexture,readMaterialTexture,scheduleMaterialIdle} from "../lib/jcard-material-images";

const warmWebMaterials=new Set<number>();

// Temporary, local-only diagnostics for the full-size Appearance preview.
export type MaterialLoadObservation={
 id:string;engraving:string;side:JCardEngravingSide;layer:"overlay"|"perforation"|"base";
 asset:string;hash:string;size:string;cache:string;route:string;urlMatch:string;
};
export const MaterialDiagnosticsContext=createContext<((observation:MaterialLoadObservation)=>void)|null>(null);

type SurfaceProps={id:JCardRenderedMaterial;width:number;height:number;detail?:boolean;active?:boolean;priority?:ImageProps["priority"];engraving?:JCardEngraving;side?:JCardEngravingSide};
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
 const observe=useContext(MaterialDiagnosticsContext);
 const report=(assetId:number,layer:MaterialLoadObservation["layer"],route:string):ImageProps["onLoad"]=>{
  if(!observe||!detail||!active||Platform.OS!=="android")return undefined;
  return event=>{
   const asset=Asset.fromModule(assetId);
   const url=event.source.url;
   const urlMatch=!url?"no informado":url===asset.uri||url===asset.localUri?"coincide con URI resuelta":"URI distinta o referencia decodificada";
   observe({id,engraving,side,layer,asset:asset.name,hash:asset.hash??"no informado",
    size:`${event.source.width} × ${event.source.height} px`,cache:event.cacheType??"no informado",route,urlMatch});
  };
 };
 if(perforation){
  // Alpha from the preview and detail must not be composited twice along a bore.
  const detailSource=detailFailed?undefined:fullSource;
  return <View testID={"jcard-material-"+id} pointerEvents="none" accessible={false}
    style={{width,height,backgroundColor:JCARD_PERFORATION_CLEAR,overflow:"hidden"}}>
    <Image source={detailSource??previewAsset} testID="jcard-engraving-e1" contentFit="fill" cachePolicy="memory-disk"
      priority={priority} transition={0} accessible={false} style={StyleSheet.absoluteFill}
      onLoad={report(detailSource?detailAsset:previewAsset,"perforation",detailSource?(nativeTexture?"ImageRef decodificada":"detalle"):"vista previa")}
      onDisplay={()=>{if(detailSource&&Platform.OS==="web")warmWebMaterials.add(detailAsset);}}
      onError={()=>{if(detailSource)setDetailFailed(true);}}/>
  </View>;
 }
 return <View testID={"jcard-material-"+id} pointerEvents="none" accessible={false} style={{width,height,backgroundColor:base,overflow:"hidden"}}>
  {(!fullSource||!detailDisplayed)&&<Image source={previewAsset} placeholder={sources.placeholder} placeholderContentFit="fill" priority={priority} contentFit="fill" cachePolicy="memory-disk" transition={0} accessible={false} style={StyleSheet.absoluteFill}/>}
  {fullSource&&<Image source={fullSource} contentFit="fill" cachePolicy="memory-disk" transition={0}
   onDisplay={()=>{if(Platform.OS==="web")warmWebMaterials.add(detailAsset);setDetailDisplayed(true);}} onError={()=>setDetailDisplayed(false)} accessible={false} style={StyleSheet.absoluteFill}/>}
  {overlay&&<Image key={overlay} testID={"jcard-engraving-"+engraving} source={overlay} contentFit="contain" cachePolicy="memory-disk"
   onLoad={report(overlay,"overlay","recurso WebP")}
   priority={priority} transition={0} accessible={false} style={StyleSheet.absoluteFill}/>}
 </View>;
}
export const JCardMaterialSurface=memo(function MaterialSurface(props:SurfaceProps){
 const {id,engraving,side="personal"}=props;
 const variant=perforationSources(id,engraving,side)?.full;
 return <Surface key={variant??id} {...props}/>;
});

import type {JCardOpticalViewport} from "../lib/jcard-optical-motion";
import type {JCardEngraving,JCardEngravingSide} from "../theme/jcard-engraving";
import {isRenderedMaterial} from "../theme/jcard-material-finish";
import {JCardMaterialSurface} from "./JCardMaterialSurface";
import {JCardAdditionalFinishes} from "./JCardAdditionalFinishes";
import {JCardFinishArtwork} from "./JCardFinishArtwork";
import {memo,useMemo,useId} from "react";
import {Image as WebImage,Platform,StyleSheet,View} from "react-native";
import {Image as ExpoImage,type ImageProps} from "expo-image";
import {LinearGradient as NativeGradient} from "expo-linear-gradient";
import Svg,{Defs,LinearGradient,Stop,Rect,Path} from "react-native-svg";
import {getPremiumBackground,JCARD_PREMIUM_QR_COLORS,JCARD_CLASSIC_RELIEF,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
// Local immutable artwork: derived from the owner's supplied paper reference; no network.
const PAPER_TEXTURES={
 "paper-light":require("../../assets/jcard/paper-light.webp"),
 "paper-dark":require("../../assets/jcard/paper-dark.webp"),
} as const;
// Keep physical grain scale independent of the card's size. Mirrored edges
// match exactly so that tiles meet without visible discontinuities.
const PAPER_TILE_WIDTH=128;
const PAPER_TILE_HEIGHT=96;
function PaperSurface({id,width,height,base,grainOpacity=1}:{id:keyof typeof PAPER_TEXTURES;width:number;height:number;base:string;grainOpacity?:number}){
 const source=PAPER_TEXTURES[id];
 const columns=Math.ceil(width/PAPER_TILE_WIDTH),rows=Math.ceil(height/PAPER_TILE_HEIGHT);
 return <View pointerEvents="none" style={{width,height,backgroundColor:base,overflow:"hidden"}}>
  {Array.from({length:rows*columns},(_,i)=>{
   const col=i%columns,row=Math.floor(i/columns);
   const style={position:"absolute" as const,left:col*PAPER_TILE_WIDTH,top:row*PAPER_TILE_HEIGHT,width:PAPER_TILE_WIDTH,height:PAPER_TILE_HEIGHT,opacity:grainOpacity,transform:[{scaleX:col%2?-1:1},{scaleY:row%2?-1:1}]};
   return Platform.OS==="web"?<WebImage key={i} source={source} resizeMode="cover" style={style} accessible={false}/>:<ExpoImage key={i} source={source} contentFit="cover" style={style} transition={0} cachePolicy="memory-disk" accessible={false}/>;
  })}
 </View>;
}
/** Visual preview only. Does not grant membership or change the saved JCard. */
function PremiumTexture({id,width=160,height=210,detail=false,active=true,priority,engraving,side,opticalViewport}:{id:JCardPremiumBackgroundId;width?:number;height?:number;detail?:boolean;active?:boolean;priority?:ImageProps["priority"];engraving?:JCardEngraving;side?:JCardEngravingSide;opticalViewport?:JCardOpticalViewport}){
 const t=getPremiumBackground(id);
 const uid=useId().replace(/[^a-zA-Z0-9]/g,"");
 const paths=useMemo(()=>!t||isRenderedMaterial(id)||t.pattern==="paper"||t.pattern==="solid"||t.pattern.startsWith("finish-")?[]:Array.from({length:13},(_,i)=>{
  const n=i*12;
  switch(t?.pattern){
   case "ripple":return `M ${-60+n} 220 Q ${90+n} 115 ${-35+n} -20`;
   case "silk":return `M ${-80+n} 230 C ${110+n} 165 ${-70+n} 70 ${105+n} -20`;
   case "arc":return `M ${-90+n} 200 A ${130+n} ${130+n} 0 0 1 180 -25`;
   case "wave":return `M -20 ${n*1.8} Q 65 ${n*1.8-65} 180 ${n*1.8}`;
   case "contour":return `M ${-35+n} 230 C ${190+n} 125 ${-110+n} 80 ${140+n} -20`;
   case "fan":return `M 15 220 Q ${-65+n*2} 75 ${n*2} -20`;
   case "satin":return `M ${-80+n} 230 C ${100+n} 155 ${-10+n} 70 ${160+n} -20`;
   case "mist":return `M -30 ${n*1.7} C 40 ${n*1.7-20} 110 ${n*1.7+20} 190 ${n*1.7-15}`;
   case "dune":return `M -30 ${n*1.8} Q 75 ${n*1.8-65} 190 ${n*1.8+10}`;
  }
 }),[id,t]);
 if(!t)return null;
 if(t.pattern.startsWith("finish-")&&id!=="finish-nocturne"&&id!=="finish-neon-carbon"&&id!=="finish-pearl-paper")return <JCardAdditionalFinishes id={id} width={width} height={height}/>;
 if(t.pattern.startsWith("finish-"))return <JCardFinishArtwork id={id} width={width} height={height}/>;
 if(id==="original")return null;
 if(id==="paper-light"||id==="paper-dark")return <PaperSurface id={id} width={width} height={height} base={t.base}/>;
 if(id==="paper-sand"||id==="paper-slate")return <PaperSurface id="paper-light" width={width} height={height} base={t.base} grainOpacity={0.13}/>;
 if(isRenderedMaterial(id))return <JCardMaterialSurface key={id} id={id} width={width} height={height} detail={detail} active={active} priority={priority} engraving={engraving} side={side} opticalViewport={opticalViewport}/>;
 // Preserve the selected pigment. Native gradient respects alpha, unlike the SVG
 // stop-color alpha path that appeared as an opaque white overlay on Android.
 if(t.pattern==="solid")return <View pointerEvents="none" style={{width,height,backgroundColor:t.base,overflow:"hidden"}}><NativeGradient colors={t.ink===JCARD_PREMIUM_QR_COLORS.paper?JCARD_CLASSIC_RELIEF.dark:JCARD_CLASSIC_RELIEF.light} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/></View>;
 const grad="premium-"+uid;
 return <Svg width={width} height={height} viewBox="0 0 160 210" accessible={false}>
  <Defs><LinearGradient id={grad} x1="0" y1="0" x2="1" y2="1"><Stop offset="0" stopColor={t.base}/><Stop offset=".58" stopColor={t.base}/><Stop offset="1" stopColor={t.line} stopOpacity={t.shadow}/></LinearGradient></Defs>
  <Rect width="160" height="210" rx="12" fill={t.base}/>
  <Rect width="160" height="210" rx="12" fill={`url(#${grad})`}/>
  {paths.map((d,i)=><Path key={i} d={d} stroke={t.line} strokeOpacity={.16+(i%4)*.055} strokeWidth={i%4===0?1.5:.75} fill="none"/>)}
  <Rect x="5" y="5" width="150" height="200" rx="9" stroke={t.line} strokeOpacity=".8" strokeWidth="1.2" fill="none"/>
  <Rect x="9" y="9" width="142" height="192" rx="7" stroke={t.line} strokeOpacity=".5" strokeWidth=".65" fill="none"/>
 </Svg>;
}

export const JCardPremiumTexture=memo(PremiumTexture);


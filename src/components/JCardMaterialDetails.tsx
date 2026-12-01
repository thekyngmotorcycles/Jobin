import {createContext,useContext} from "react";
import {StyleSheet,Text,View,type TextProps,type TextStyle} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {cardMaterial,isRenderedMaterial,JCARD_MATERIAL_METRICS,materialOpticalEdges} from "../theme/jcard-material-finish";
import {JCardMaterialSurface} from "./JCardMaterialSurface";
import {JCardPremiumTexture} from "./JCardPremiumTexture";

export const JCardTextFinish=createContext<TextStyle|undefined>(undefined);
export function JCardMaterialText({style,...props}:TextProps){
 const finish=useContext(JCardTextFinish);
 return <Text {...props} style={[style,finish]}/>;
}

export function JCardFaceBevel({id}:{id:string}){
 const {highlight,shade}=materialOpticalEdges(id);
 return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject,{
  borderRadius:JCARD_MATERIAL_METRICS.radius,borderWidth:JCARD_MATERIAL_METRICS.bevel,
  borderTopColor:highlight,borderLeftColor:highlight,borderRightColor:shade,borderBottomColor:shade,
 }]}/>;
}

/** Both layers occupy the existing portrait box, including the overhang. */
export function JCardPortraitSupport({id,width,height,radius,bevel=false}:{id:string;width:number;height:number;radius:number;bevel?:boolean}){
 if(!cardMaterial(id))return null;
 const {highlight,shade,backing}=materialOpticalEdges(id);
 const {portraitBevel,portraitDepth}=JCARD_MATERIAL_METRICS;
 if(bevel)return <View pointerEvents="none" accessible={false} style={{
  position:"absolute",top:0,right:0,width,height,borderRadius:radius,borderWidth:portraitBevel,
  borderTopColor:shade,borderLeftColor:shade,borderBottomColor:highlight,borderRightColor:highlight,
  boxShadow:`inset 0px ${portraitDepth}px ${portraitDepth*2}px ${shade}`,
 }}/>;
 return <View pointerEvents="none" accessible={false} style={{position:"absolute",top:0,right:0,width,height,borderRadius:radius,overflow:"hidden",backgroundColor:backing}}>
  {isRenderedMaterial(id)?<JCardMaterialSurface id={id} width={width} height={height}/>:
   id==="paper-light"||id==="paper-dark"?<JCardPremiumTexture id={id} width={width} height={height}/>:<LinearGradient colors={[highlight,shade]} style={StyleSheet.absoluteFill}/>}
 </View>;
}

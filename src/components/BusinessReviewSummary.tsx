import {JCardMaterialMark,JCardMaterialText} from "./JCardMaterialDetails";
import {Ionicons} from "@expo/vector-icons";
import {View} from "react-native";
import {businessReviewDisplay} from "../lib/jcard-review-display";
import {jcardCommon,type jcardBusinessProfileMetrics} from "../theme/jcard";

/** The five stars, score and review count stay in one row. */
export function BusinessReviewSummary({rating,reviewCount,ink,muted,centered=false,profileMetrics,starInk=jcardCommon.businessGold}:{rating:number|null;reviewCount:number;ink:string;muted:string;centered?:boolean;starInk?:string;profileMetrics?:ReturnType<typeof jcardBusinessProfileMetrics>}){
 const review=businessReviewDisplay(rating,reviewCount);
 return <View accessible accessibilityLabel={review.accessibilityLabel} style={{alignSelf:centered?"center":"flex-start",maxWidth:"100%",flexDirection:"row",alignItems:"center",gap:centered?3:5,minWidth:0}}>
  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{flexDirection:"row",gap:1,flexShrink:0}}>
   {review.stars.map((star,index)=><JCardMaterialMark key={index} color={star==="empty"?muted:starInk}>{color=><Ionicons name={star==="full"?"star":star==="half"?"star-half":"star-outline"} size={profileMetrics?.reviewIcon??(centered?12:13)} color={color}/>}</JCardMaterialMark>)}
  </View>
  <JCardMaterialText numberOfLines={1} maxFontSizeMultiplier={centered?2:undefined} style={{fontSize:profileMetrics?.reviewSize??11,fontWeight:"700",color:ink,flexShrink:0,...(centered&&{lineHeight:profileMetrics?.reviewLine??13,includeFontPadding:false})}}>{review.score}</JCardMaterialText>
  <JCardMaterialText numberOfLines={1} ellipsizeMode="tail" maxFontSizeMultiplier={centered?2:undefined} style={{fontSize:profileMetrics?.reviewSize??10,color:muted,flexShrink:1,...(centered&&{lineHeight:profileMetrics?.reviewLine??13,includeFontPadding:false})}}>({review.countLabel})</JCardMaterialText>
 </View>;
}

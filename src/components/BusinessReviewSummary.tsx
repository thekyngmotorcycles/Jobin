import {JCardMaterialMark,JCardMaterialText} from "./JCardMaterialDetails";
import {Ionicons} from "@expo/vector-icons";
import {View} from "react-native";
import {businessReviewDisplay} from "../lib/jcard-review-display";
import {jcardCommon} from "../theme/jcard";

/** The five stars, score and review count stay in one row. */
export function BusinessReviewSummary({rating,reviewCount,ink,muted,centered=false}:{rating:number|null;reviewCount:number;ink:string;muted:string;centered?:boolean}){
 const review=businessReviewDisplay(rating,reviewCount);
 return <View accessible accessibilityLabel={review.accessibilityLabel} style={{alignSelf:centered?"center":"flex-start",maxWidth:"100%",flexDirection:"row",alignItems:"center",gap:centered?3:5,minWidth:0}}>
  <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={{flexDirection:"row",gap:1,flexShrink:0}}>
   {review.stars.map((star,index)=><JCardMaterialMark key={index} color={star==="empty"?muted:jcardCommon.businessGold}>{color=><Ionicons name={star==="full"?"star":star==="half"?"star-half":"star-outline"} size={centered?12:13} color={color}/>}</JCardMaterialMark>)}
  </View>
  <JCardMaterialText numberOfLines={1} maxFontSizeMultiplier={centered?2:undefined} style={{fontSize:11,fontWeight:"700",color:ink,flexShrink:0,...(centered&&{lineHeight:13,includeFontPadding:false})}}>{review.score}</JCardMaterialText>
  <JCardMaterialText numberOfLines={1} ellipsizeMode="tail" maxFontSizeMultiplier={centered?2:undefined} style={{fontSize:10,color:muted,flexShrink:1,...(centered&&{lineHeight:13,includeFontPadding:false})}}>({review.countLabel})</JCardMaterialText>
 </View>;
}

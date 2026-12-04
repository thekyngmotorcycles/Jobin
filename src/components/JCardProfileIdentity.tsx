import {JCardMaterialText} from "./JCardMaterialDetails";
import {type ReactNode} from "react";
import {View,useWindowDimensions} from "react-native";
import {jcardProfileIdentitySpace,type JCardProfilePortraitMetrics} from "../theme/jcard";
import {fitJCardProfileName,JCARD_NAME_BADGE_WIDTH,jcardNameBadgeSpace} from "../lib/jcard-profile-name";
type Props={portrait:JCardProfilePortraitMetrics;side:"personal"|"business";name:string;subtitle:string;ink:string;muted:string;badge:ReactNode;verification:string;subtitleIcon?:ReactNode};
/** Static identity: one line, no identity dialog, full accessible name. */
export function JCardProfileIdentity({portrait,side,name,subtitle,ink,muted,badge,verification,subtitleIcon}:Props){
 const {fontScale}=useWindowDimensions();
 const space=jcardProfileIdentitySpace(portrait,fontScale,side);
 const badgeSpace=jcardNameBadgeSpace(portrait.cardWidth);
 const badgeWidth=JCARD_NAME_BADGE_WIDTH*portrait.cardWidth/370;
 const fit=fitJCardProfileName(name,space.width,portrait.cardWidth,Math.min(fontScale,2),side);
 return <View style={{paddingLeft:space.paddingLeft,paddingRight:space.paddingRight,
    paddingTop:space.paddingTop,paddingBottom:space.paddingBottom,minHeight:space.minHeight,flexShrink:0,justifyContent:"center"}}>
   <View accessible testID="jcard-profile-name" accessibilityLabel={name+", "+verification} style={{height:space.nameHeight,flexDirection:"row",justifyContent:"center",alignItems:"center"}}>
      {/* Reserve the same width on both sides so only the name defines the center. */}
      <View pointerEvents="none" style={{width:badgeSpace,flexShrink:0}}/>
      <JCardMaterialText testID="jcard-profile-name-text" inkRole="identity" numberOfLines={1} ellipsizeMode="tail" adjustsFontSizeToFit={fit.fontSize>fit.min} minimumFontScale={fit.min/fit.fontSize} maxFontSizeMultiplier={2}
       style={{flexShrink:1,minWidth:0,fontSize:fit.fontSize,lineHeight:space.lineHeight,includeFontPadding:false,fontWeight:"600",color:ink,textAlign:"center"}}>{fit.lines[0]}</JCardMaterialText>
      <View pointerEvents="none" style={{width:badgeSpace,flexShrink:0,alignItems:"flex-end",justifyContent:"center"}}><View style={{width:badgeWidth,alignItems:"center"}}>{badge}</View></View>
   </View>
   <View testID="jcard-profile-subtitle" style={{height:space.subtitleHeight,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:4*portrait.cardWidth/370}}>
    {subtitleIcon}
    <JCardMaterialText accessibilityLabel={subtitle} numberOfLines={1} ellipsizeMode="tail" maxFontSizeMultiplier={2} style={{flexShrink:1,minWidth:0,fontSize:space.subtitleSize,lineHeight:space.subtitleLine,includeFontPadding:false,color:muted,textAlign:"center"}}>{subtitle}</JCardMaterialText>
   </View>
  </View>;
}

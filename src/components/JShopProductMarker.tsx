import {Pressable,Text} from "react-native";
import type {JShopRadiusMiles} from "../lib/jshop-geo";
import type {MapPoint} from "../lib/jshop-location-core";
import type {JShopMapSize,JShopProductPin} from "../lib/jshop-product-map";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {JOBEEN_TYPE} from "../theme/typography";

export type JShopLocationMapProps={
 center:MapPoint;zoom:number;radiusMiles:JShopRadiusMiles;showRadius?:boolean;fluid?:boolean;minimal?:boolean;
 onCenter:(position:MapPoint)=>void;onZoom:(zoom:number)=>void;onViewport?:(size:JShopMapSize)=>void;
 productPins?:JShopProductPin[];onPressProductPin?:(pin:JShopProductPin)=>void;
};

export function JShopProductMarker({pin,onPress}:{pin:JShopProductPin;onPress:()=>void}){
 const {theme}=useTheme(),t=jobeenTokens(theme);
 const label=pin.items.length===1?pin.items[0].title+", "+pin.label:pin.label;
 return <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
  style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center"}}>
  <Text numberOfLines={1} style={{maxWidth:94,overflow:"hidden",paddingHorizontal:7,paddingVertical:4,borderRadius:12,
   borderWidth:1,borderColor:t.outline,color:t.ink,backgroundColor:t.surface,fontSize:JOBEEN_TYPE.caption,fontWeight:"600"}}>
   {pin.label}
  </Text>
 </Pressable>;
}

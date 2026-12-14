import {Pressable,View,useWindowDimensions} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Ionicons} from "@expo/vector-icons";
import {JobinTabIcon} from "./JobinTabIcon";
import {NavigationFade} from "./NavigationFade";
import {bottomNavigationGeometry} from "../theme/navigation-fade";
import {useTheme} from "../state/ThemeProvider";
import {useJobinNotices} from "../state/NoticeProvider";
export const bottomItems=[
 {id:"index",label:"Casa",path:"/(tabs)"},
 {id:"shop",label:"JShop",path:"/(tabs)/shop"},
 {id:"videos",label:"Videos",path:"/(tabs)/videos"},
 {id:"inbox",label:"Mensajes",path:"/(tabs)/inbox"},
 {id:"profile",label:"Perfil",path:"/(tabs)/profile"},
] as const;
export type BottomItem=typeof bottomItems[number];
/** Identical painted capsule and touch geometry on tabs and stack screens. */
export function SharedBottomNavigation({active,onSelect}:{active:BottomItem["id"]|null;onSelect:(item:BottomItem)=>void}){
 const {colors}=useTheme(),inset=useSafeAreaInsets(),{width}=useWindowDimensions(),{unreadInbox}=useJobinNotices();
 const geometry=bottomNavigationGeometry(inset.bottom);
 return <View accessibilityLabel="Navegación inferior" style={{width:"100%",height:geometry.height}}>
  <NavigationFade/>
  <View style={{flex:1,flexDirection:"row",paddingHorizontal:geometry.sideMargin,paddingTop:geometry.paddingTop,paddingBottom:geometry.paddingBottom}}>
   {bottomItems.map(item=><Pressable key={item.id} testID={"tab-"+item.id} accessibilityRole="tab" accessibilityLabel={item.label}
    accessibilityState={{selected:active===item.id}} onPress={()=>onSelect(item)} style={{flex:1,minHeight:48,alignItems:"center",justifyContent:"center"}}>
    <View style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}>
     <JobinTabIcon name={item.id} focused={active===item.id} size={item.id==="videos"?(width<375?28:30)*1.15:(width<375?23:25)} color={colors.ink}/>
     {item.id==="inbox"&&unreadInbox>0&&<View style={{position:"absolute",top:-3,right:-4}}><Ionicons name="heart" size={12} color={colors.reaction}/></View>}
    </View>
   </Pressable>)}
  </View>
 </View>;
}

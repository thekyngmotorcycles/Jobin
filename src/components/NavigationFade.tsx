import {memo,useId} from "react";
import {StyleSheet,View} from "react-native";
import Svg,{Defs,LinearGradient,Rect,Stop} from "react-native-svg";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useTheme} from "../state/ThemeProvider";
import {bottomNavigationGeometry,HOME_NAVIGATION_SATIN,NAVIGATION_SATIN_STOPS,BOTTOM_NAVIGATION_SATIN_STOPS} from "../theme/navigation-fade";
import {opacity} from "../theme/color";

/** Decorative only; neither a native blur nor a touch interceptor. */
export function SatinNavigationSurface({horizontal=0,top=0,bottom=0,radius=999,testID,bottomBar=false}:{horizontal?:number;top?:number;bottom?:number;radius?:number;testID?:string;bottomBar?:boolean}={}){
 const {colors,theme}=useTheme();
 const id="satin"+useId().replace(/[^a-z0-9]/gi,"");
 return <View pointerEvents="none" accessible={false} testID={testID} style={{position:"absolute",left:horizontal,right:horizontal,top,bottom,borderRadius:radius,
  backgroundColor:bottomBar?colors.transparent:opacity(colors.paper,.12),shadowColor:colors.ink,shadowOpacity:bottomBar?0:theme==="light"?.12:.17,shadowRadius:5,shadowOffset:{width:0,height:2}}}>
  <View style={[StyleSheet.absoluteFill,{borderRadius:radius,overflow:"hidden"}]}>
   <Svg width="100%" height="100%" style={StyleSheet.absoluteFill} accessible={false}>
    <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
     {(bottomBar?BOTTOM_NAVIGATION_SATIN_STOPS:NAVIGATION_SATIN_STOPS).map(({offset,opacity})=><Stop key={offset} offset={offset} stopColor={colors.paper} stopOpacity={opacity}/>)}
    </LinearGradient></Defs><Rect width="100%" height="100%" fill={"url(#"+id+")"}/>
   </Svg>
   <View style={[StyleSheet.absoluteFill,{borderRadius:radius,borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line}]}/>
  </View>
 </View>;
}
/** Compact painted controls keep the surrounding 48 dp hit target. */
export function CompactNavigationSurface({group=false,home=false}:{group?:boolean;home?:boolean}={}){
 if(home){const {inset,radius}=HOME_NAVIGATION_SATIN;return <SatinNavigationSurface horizontal={group?0:inset} top={inset} bottom={inset} radius={radius}/>;}
 return <SatinNavigationSurface horizontal={group?0:7} top={7} bottom={7} radius={17}/>;
}
function Fade(){
 const inset=useSafeAreaInsets(),g=bottomNavigationGeometry(inset.bottom);
 return <SatinNavigationSurface horizontal={g.paintSideMargin} top={g.paintTop} bottom={g.bottom} radius={g.radius} testID="navigation-fade" bottomBar/>;
}
export const NavigationFade=memo(Fade);

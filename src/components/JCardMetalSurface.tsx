import {memo,useId,useMemo} from "react";
import {StyleSheet,View} from "react-native";
import Svg,{Defs,LinearGradient,Stop,Path,Rect} from "react-native-svg";
import {metalColors,metalGrain,metalReflection,METAL_REFLECTION_STOPS,METAL_EDGE_STOPS,type JCardMetalProps} from "../theme/jcard-metal";

/** Browser uses the same surface geometry without native Skia/WASM or motion permission. */
export const JCardMetalSurface=memo(function JCardMetalSurface({width,height,radius,light}:JCardMetalProps){
 const id=useId().replace(/[^a-zA-Z0-9]/g,"");
 const colors=metalColors(light);
 const {start,end}=metalReflection(width,height);
 const grain=useMemo(()=>metalGrain(width,height),[width,height]);
 if(width<2||height<2)return null;
 return <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
  <Svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} accessible={false}>
   <Defs>
    <LinearGradient id={id+"shine"} gradientUnits="userSpaceOnUse" x1={start.x} y1={start.y} x2={end.x} y2={end.y}>
     {colors.reflection.map((color,i)=><Stop key={i} offset={METAL_REFLECTION_STOPS[i]} stopColor={color}/>)}
    </LinearGradient>
    <LinearGradient id={id+"edge"} gradientUnits="userSpaceOnUse" x1={0} y1={0} x2={width} y2={height}>
     {colors.edge.map((color,i)=><Stop key={i} offset={METAL_EDGE_STOPS[i]} stopColor={color}/>)}
    </LinearGradient>
   </Defs>
   <Path d={grain} fill="none" stroke={colors.grain} strokeWidth={.55}/>
   <Rect width={width} height={height} fill={`url(#${id}shine)`}/>
   <Rect x={1} y={1} width={width-2} height={height-2} rx={Math.max(0,radius-1)} fill="none" stroke={`url(#${id}edge)`} strokeWidth={1.2}/>
  </Svg>
 </View>;
});

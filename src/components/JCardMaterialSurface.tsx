import {memo,useMemo} from "react";
import {StyleSheet,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import Svg,{Path,Rect} from "react-native-svg";
import {materialFinish,materialGrain,JCARD_MATERIAL_GLOSS_COLORS} from "../theme/jcard-material-finish";

function Surface({pattern,base,line,width,height}:{pattern:string;base:string;line:string;width:number;height:number}){
 const finish=materialFinish(pattern);
 const grain=useMemo(()=>materialGrain(width,height),[width,height]);
 if(!finish||width<=0||height<=0)return null;
 return <View pointerEvents="none" accessible={false} style={{width,height,backgroundColor:base,overflow:"hidden"}}>
  <LinearGradient colors={finish.stops} locations={finish.locations} start={{x:0,y:0}} end={{x:1,y:1}} style={StyleSheet.absoluteFill}/>
  {finish.gloss>0&&<LinearGradient colors={JCARD_MATERIAL_GLOSS_COLORS} start={{x:0,y:0}} end={{x:.8,y:1}} style={{position:"absolute",top:0,left:0,right:0,height:height*.28,opacity:finish.gloss}}/>}
  <Svg width={width} height={height} style={StyleSheet.absoluteFill} accessible={false}>
   {finish.grain>0&&<Path d={grain} stroke={line} strokeOpacity={finish.grain} strokeWidth={.65} fill="none"/>}
   <Rect x={1} y={1} width={Math.max(0,width-2)} height={Math.max(0,height-2)} rx={Math.min(12,width*.06)} stroke={line} strokeOpacity={finish.edge} strokeWidth={1} fill="none"/>
  </Svg>
 </View>;
}
export const JCardMaterialSurface=memo(Surface);

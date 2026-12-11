import { useState } from "react";
import { ImageBackground,Pressable,Text,View,useWindowDimensions } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import type { LiveStream } from "../lib/streams";
import { formatCount } from "../lib/feed";
import { useTheme } from "../state/ThemeProvider";
import {LinearGradient} from "expo-linear-gradient";
import {ROYAL_HIVE_PALETTE} from "../theme/palettes";
import {opacity} from "../theme/color";
import {royalHiveTypography} from "../theme/typography";
export function StreamCard({room,tall=false}:{room:LiveStream;tall?:boolean}){
 const {colors,theme}=useTheme();const {width,fontScale}=useWindowDimensions();const {type,lineHeight}=royalHiveTypography(width,true);const media=ROYAL_HIVE_PALETTE[theme].media;
 return <Pressable accessibilityRole="button" accessibilityLabel={"Vista previa de ejemplo: "+room.title+" · "+room.host} onPress={()=>router.push({pathname:"/stream/[id]",params:{id:room.id}})}
 style={({pressed})=>({aspectRatio:tall?0.69:0.92,minHeight:Math.ceil(3*lineHeight.body*Math.max(1,fontScale)+2*lineHeight.secondary*Math.max(1,fontScale)+70),borderRadius:16,overflow:"hidden",backgroundColor:media,opacity:pressed?0.8:1})}>
 <ImageBackground source={{uri:room.thumbnail}} style={{flex:1}} resizeMode="cover">
 
 <View style={{position:"absolute",top:8,left:8,right:8,flexDirection:"row",flexWrap:"wrap",justifyContent:"space-between",gap:4}}>
 <View style={{flexDirection:"row",gap:4,alignItems:"center",backgroundColor:colors.mediaNotice,paddingVertical:4,paddingHorizontal:6,borderRadius:10}}><Ionicons name="eye-outline" color={colors.mediaText} size={12}/><Text style={{color:colors.mediaText,fontSize:10,fontWeight:"700"}}>{formatCount(room.viewers)}</Text></View>
 <Text style={{fontSize:type.micro,fontWeight:"600",color:colors.mediaText,backgroundColor:colors.mediaSoftSurface,paddingVertical:4,paddingHorizontal:5,borderRadius:8}}>DEMO</Text>
 </View>
 <View style={{position:"absolute",bottom:0,left:0,right:0}}>
 <LinearGradient pointerEvents="none" colors={[opacity(media,0),opacity(media,.94),media]} locations={[0,.42,1]} style={{position:"absolute",top:-28,bottom:0,left:0,right:0}}/>
 <View style={{padding:9,gap:3}}>
  <Text numberOfLines={3} style={{color:colors.mediaText,fontSize:type.body,fontWeight:"600",lineHeight:lineHeight.body}}>{room.title}</Text>
  <Text numberOfLines={2} style={{color:colors.mediaText,fontSize:type.secondary,lineHeight:lineHeight.secondary}}>{room.host} · {room.city}</Text>
 </View></View></ImageBackground></Pressable>;
}
export function StreamGrid({rooms,gap=8}:{rooms:LiveStream[];gap?:number}){
 const [width,setWidth]=useState(350);const columns=width>=1000?4:width>=700?3:2;
 return <View onLayout={e=>setWidth(e.nativeEvent.layout.width)} style={{flexDirection:"row",gap}}>
 {Array.from({length:columns},(_,column)=><View key={column} style={{flex:1,minWidth:0,gap}}>
 {rooms.filter((_,i)=>i%columns===column).map((room,index)=><StreamCard key={room.id} room={room} tall={(column+index)%2===0}/>)}
 </View>)}
 </View>;
}

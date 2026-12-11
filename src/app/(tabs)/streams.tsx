import { useTabClearance } from "../../theme/navigation";
import { useState } from "react";
import { Pressable,ScrollView,Text,View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { router } from "expo-router";
import { StreamGrid } from "../../components/StreamGrid";
import { FeedTopBar,useVideoHeaderLayout } from "../../components/FeedTopBar";
import { useUi } from "../../components/ui";
import { browseStreams } from "../../lib/streams";
import {videoDemoEnabled} from "../../lib/video-demo-runtime";
import { type FeedTab } from "../../lib/feed";
import { useApp } from "../../state/AppProvider";
import {useTheme} from "../../state/ThemeProvider";
import {jobeenTokens} from "../../theme/jobeen";

export default function Live(){
 const {s,colors}=useUi();const {theme}=useTheme();const jt=jobeenTokens(theme);const inset=useSafeAreaInsets();const {contentBottom}=useTabClearance();const {city}=useApp();const nav=useVideoHeaderLayout();
 const [tab,setTab]=useState<FeedTab>("Local");
 const rooms=videoDemoEnabled?browseStreams(tab==="Local"?"Nearby":"Popular",city):[];
 return <View style={s.screen}>
  <ScrollView style={{marginTop:inset.top+4+nav.rowHeight,marginLeft:inset.left+nav.railWidth,marginRight:inset.right}} contentContainerStyle={{paddingTop:12,paddingBottom:contentBottom,gap:15}} showsVerticalScrollIndicator={false}>
   <View style={{paddingHorizontal:8,flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:8}}>
    <Text accessibilityRole="header" style={{color:colors.ink,fontSize:17,fontWeight:"800",flex:1}}>Transmisiones</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Iniciar una transmisión de tu trabajo" onPress={()=>router.push("/live")}
     style={({pressed})=>({minHeight:48,paddingHorizontal:12,flexDirection:"row",alignItems:"center",gap:7,borderRadius:15,
      backgroundColor:jt.cream,borderWidth:1,
      borderColor:jt.line,opacity:pressed?0.7:1})}>
     <Ionicons name="radio-outline" size={19} color={colors.ink}/>
     <Text style={{fontSize:13,fontWeight:"700",color:colors.ink}}>Transmitir</Text>
    </Pressable>
   </View>
   <View style={{paddingHorizontal:8,gap:14}}>
    {videoDemoEnabled&&rooms.length>0&&<Text style={s.muted}>Vistas de ejemplo · No son transmisiones reales.</Text>}
    <StreamGrid rooms={rooms}/>
    {rooms.length===0&&<Text style={s.muted}>{videoDemoEnabled?"No hay transmisiones de ejemplo disponibles.":"No hay transmisiones activas disponibles."}</Text>}
   </View>
  </ScrollView>
  <FeedTopBar section="streams" tab={tab} onTab={setTab} onSearch={()=>router.push({pathname:"/search",params:{mode:"live"}})}/>
 </View>;
}

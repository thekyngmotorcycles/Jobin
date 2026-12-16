import { useTabClearance } from "../../theme/navigation";
import { useState } from "react";
import { Pressable,ScrollView,Text,View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { StreamGrid } from "../../components/StreamGrid";
import { FeedTopBar,useVideoCatalogLayout,useVideoFormatDismiss } from "../../components/FeedTopBar";
import { PageState,useUi } from "../../components/ui";
import {visibleStreams} from "../../lib/streams";
import {emptyVideoFeedMessage} from "../../lib/video-search";
import {useSocial} from "../../state/SocialProvider";
import {videoDemoEnabled} from "../../lib/video-demo-runtime";
import { type FeedTab } from "../../lib/feed";
import { useApp } from "../../state/AppProvider";
import {useTheme} from "../../state/ThemeProvider";
import {jobeenTokens} from "../../theme/jobeen";
import {ProfileTypographyScope,useRoyalHiveTypography} from "../../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL} from "../../theme/control-metrics";

export default function Live(){return <ProfileTypographyScope><LiveCatalog/></ProfileTypographyScope>;}
function LiveCatalog(){
 const {s,colors}=useUi();const {theme}=useTheme();const jt=jobeenTokens(theme);const {contentBottom}=useTabClearance();const {city}=useApp();const {following}=useSocial();const layout=useVideoCatalogLayout();const dismiss=useVideoFormatDismiss();const {type,lineHeight}=useRoyalHiveTypography();
 const [tab,setTab]=useState<FeedTab>("Local");
 const rooms=videoDemoEnabled?visibleStreams(tab,following,city):[];
 return <View style={s.screen}>
  <View style={{flex:1}} onStartShouldSetResponderCapture={dismiss.onStartShouldSetResponderCapture} onTouchStart={dismiss.onTouchStart}>
  <ScrollView onScrollBeginDrag={dismiss.onScrollBeginDrag} style={layout.scrollStyle} contentContainerStyle={{paddingHorizontal:layout.padding,paddingTop:8,paddingBottom:contentBottom,gap:12,width:"100%",maxWidth:1080,alignSelf:"center"}} showsVerticalScrollIndicator={false}>
   <View style={{flexDirection:"row",flexWrap:"wrap",alignItems:"center",justifyContent:"space-between",gap:8}}>
    <Text accessibilityRole="header" style={{color:colors.ink,fontSize:type.pageTitle,lineHeight:lineHeight.pageTitle,fontWeight:"600",flexShrink:1}}>Transmisiones</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Iniciar una transmisión de tu trabajo" onPress={()=>router.push("/live")}
     style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:10,flexDirection:"row",alignItems:"center",gap:6,borderRadius:JOBEEN_CONTROL.buttonRadius,
      backgroundColor:jt.cream,borderWidth:1,
      borderColor:jt.line,opacity:pressed?0.7:1})}>
     <Ionicons name="radio-outline" size={JOBEEN_CONTROL.secondaryIcon} color={colors.ink}/>
     <Text style={{fontSize:type.action,lineHeight:lineHeight.action,fontWeight:"600",color:colors.ink}}>Transmitir</Text>
    </Pressable>
   </View>
   <View style={{gap:layout.gap}}>
    {videoDemoEnabled&&rooms.length>0&&<Text style={{color:colors.muted,fontSize:type.caption,lineHeight:lineHeight.caption}}>Vistas de ejemplo · No son transmisiones reales.</Text>}
    {rooms.length>0&&<StreamGrid rooms={rooms} gap={layout.gap}/>}
    {rooms.length===0&&<PageState kind="empty" message={emptyVideoFeedMessage(tab,city,"transmisiones")}/>}
   </View>
  </ScrollView>
  </View>
  <FeedTopBar section="streams" tab={tab} onTab={setTab} onSearch={()=>router.push({pathname:"/search",params:{mode:"live"}})}/>
 </View>;
}

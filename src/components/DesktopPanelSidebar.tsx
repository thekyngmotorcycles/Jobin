import {router} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {Pressable,ScrollView,Text,View} from "react-native";
import {panelSections,type panelAccess,type PanelModuleId} from "../lib/panel-workspace";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {JOBEEN_TYPE} from "../theme/typography";
import {JOBEEN_CONTROL} from "../theme/control-metrics";

export function openPanelModule(id:PanelModuleId){
 if(id==="company")router.push("/company");
 else if(id==="credentials")router.push("/credential-review");
 else if(id==="drafts")router.push({pathname:"/post/create",params:{view:"drafts"}});
 else router.push({pathname:"/panel-module",params:{module:id}});
}
/** Receives the already verified Panel access. No second workspace query. */
export function DesktopPanelSidebar({access,active}:{access:NonNullable<ReturnType<typeof panelAccess>>;active?:PanelModuleId}){
 const {theme}=useTheme();const t=jobeenTokens(theme);
 return <View style={{width:224,minWidth:224,borderRightWidth:1,borderColor:t.line,backgroundColor:t.surface}}>
  <ScrollView accessibilityLabel="Menú administrativo" contentContainerStyle={{padding:12,gap:14}}>
   <Pressable accessibilityRole="button" accessibilityState={{selected:active===undefined}} onPress={()=>router.navigate("/panel")} style={{minHeight:48,justifyContent:"center",paddingHorizontal:8,borderRadius:12,backgroundColor:active===undefined?t.cream:t.surface}}><Text style={{fontSize:JOBEEN_TYPE.sectionTitle,fontWeight:"700",color:t.ink}}>Panel</Text></Pressable>
   {panelSections(access).map(section=><View key={section.title} style={{gap:2}}>
    <Text accessibilityRole="header" style={{paddingHorizontal:8,color:t.ink2,fontSize:JOBEEN_TYPE.secondary,fontWeight:"600"}}>{section.title}</Text>
    {section.items.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title+(item.ready?"":", en preparación")} accessibilityState={{selected:active===item.id}} onPress={()=>{if(active!==item.id)openPanelModule(item.id);}} style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:8,minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:8,borderRadius:12,backgroundColor:active===item.id||pressed?t.cream:t.surface})}>
     <Ionicons name={item.icon as keyof typeof Ionicons.glyphMap} size={20} color={t.ink}/><Text style={{flex:1,color:t.ink,fontSize:JOBEEN_TYPE.body,fontWeight:active===item.id?"600":"400"}}>{item.title}</Text>
    </Pressable>)}
   </View>)}
  </ScrollView>
 </View>;
}

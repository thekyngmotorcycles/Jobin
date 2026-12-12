import {useEffect,useState,type ReactNode} from "react";
import {Platform,Pressable,Text,View,useWindowDimensions} from "react-native";
import {router,usePathname} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {JobinTabIcon} from "./JobinTabIcon";
import {JobinWordmark} from "./JobinWordmark";
import {bottomItems} from "./SharedBottomNavigation";
import {useVideoSectionNavigation} from "../state/VideoSectionNavigation";
import {useTheme} from "../state/ThemeProvider";
import {useJobinNotices} from "../state/NoticeProvider";
import {desktopDestination,desktopMode,type DesktopMode} from "../lib/desktop-layout";
import {jobeenTokens} from "../theme/jobeen";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {JOBEEN_TYPE} from "../theme/typography";

export function useDesktopMode(){const {width}=useWindowDimensions();return desktopMode(Platform.OS,width);}

/** Existing signed-in screens supply children. No backend or private data loading here. */
export function DesktopShell({children,enabled}:{children:ReactNode;enabled:boolean}){
 const mode=useDesktopMode();
 const {theme}=useTheme();const t=jobeenTokens(theme);
 const [expanded,setExpanded]=useState(false);
 useEffect(()=>{if(!enabled)setExpanded(false);},[enabled]);
 // One stable stack parent across routes and web breakpoints; no second navigator.
 return <View style={{flex:1,minWidth:0,flexDirection:enabled&&mode==="desktop"?"row":"column",backgroundColor:t.bg}}>
  {enabled&&mode!=="mobile"&&<DesktopGlobalNavigation mode={mode} expanded={expanded} onToggle={()=>setExpanded(v=>!v)}/>}
  <View style={{flex:1,minWidth:0}}>{children}</View>
 </View>;
}
/** Context only: keep the verified Panel sidebar beside its existing content. */
export function DesktopPanelFrame({children,sidebar}:{children:ReactNode;sidebar:ReactNode}){
 const mode=useDesktopMode();
 return <View style={{flex:1,minWidth:0,flexDirection:mode==="desktop"?"row":"column"}}>
  {mode==="desktop"&&sidebar}
  <View style={{flex:1,minWidth:0}}>{children}</View>
 </View>;
}
function DesktopGlobalNavigation({mode,expanded,onToggle}:{mode:Exclude<DesktopMode,"mobile">;expanded:boolean;onToggle:()=>void}){
 const {theme}=useTheme();const t=jobeenTokens(theme);const path=usePathname();const active=desktopDestination(path);
 const {openVideos}=useVideoSectionNavigation();const {unreadInbox}=useJobinNotices();
 const horizontal=mode==="intermediate";
 return <View accessibilityLabel="Navegación global" style={{flexDirection:horizontal?"row":"column",alignItems:horizontal?"center":"stretch",width:horizontal?"100%":expanded?184:72,padding:8,gap:4,backgroundColor:t.surface,borderRightWidth:horizontal?0:1,borderBottomWidth:horizontal?1:0,borderColor:t.line}}>
  {!horizontal&&<Pressable accessibilityRole="button" accessibilityLabel={expanded?"Contraer navegación":"Expandir navegación"} accessibilityState={{expanded}} onPress={onToggle} style={{minHeight:48,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:6}}>
   {expanded&&<JobinWordmark width={100}/>}<Ionicons name={expanded?"chevron-back-outline":"menu-outline"} size={24} color={t.ink}/>
  </Pressable>}
  {bottomItems.map(item=><Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label+(item.id==="inbox"&&unreadInbox>0?", mensajes nuevos":"")} accessibilityState={{selected:active===item.id}} onPress={()=>item.id==="videos"?openVideos():router.navigate(item.path)} style={({pressed})=>({flex:horizontal?1:undefined,minHeight:JOBEEN_CONTROL.touchTarget,minWidth:0,flexDirection:horizontal||expanded?"row":"column",alignItems:"center",justifyContent:horizontal||!expanded?"center":"flex-start",paddingHorizontal:horizontal||expanded?8:0,gap:8,borderRadius:JOBEEN_CONTROL.buttonRadius,backgroundColor:active===item.id||pressed?t.cream:t.surface})}>
   <View><JobinTabIcon name={item.id} focused={active===item.id} size={item.id==="videos"?28:24} color={t.ink}/>
    {item.id==="inbox"&&unreadInbox>0&&<Ionicons name="heart" size={12} color={t.feedLiked} style={{position:"absolute",right:-3,top:-3}}/>}
   </View>
   {(horizontal||expanded)&&<Text style={{color:t.ink,fontSize:JOBEEN_TYPE.body,flexShrink:1,fontWeight:active===item.id?"700":"500"}}>{item.label}</Text>}
  </Pressable>)}
 </View>;
}

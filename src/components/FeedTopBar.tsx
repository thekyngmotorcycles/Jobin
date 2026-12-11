import {useRef,useState} from "react";
import {router} from "expo-router";
import {Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {FEED_TABS,type FeedTab} from "../lib/feed";
import {WORK_FILTERS,type WorkFilter} from "./WorkCategoryFilters";
import {TopNavigationFade} from "./TopNavigationFade";
import {JobeenFlashIcon} from "./JobeenFlashIcon";
import {IconButton} from "./social-ui";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {JOBEEN_TYPE,JOBEEN_LINE_HEIGHT} from "../theme/typography";
import {jobeenModalTokens} from "../theme/modals";
import {jobeenTokens} from "../theme/jobeen";
import {Ionicons} from "@expo/vector-icons";

/** One shared, single-line top bar for Flashes and Lives. The selected tab owns the category menu. */
export function FeedTopBar({tab,onTab,onLeading,leading,onSearch,category,onCategory}:{
 tab:FeedTab;onTab:(tab:FeedTab)=>void;onLeading:()=>void;leading:"live"|"videos";
 onSearch:()=>void;category:WorkFilter;onCategory:(category:WorkFilter)=>void;
}){
 const {theme,colors}=useTheme();
 const jt=jobeenTokens(theme);const modal=jobeenModalTokens(theme);
 const insets=useSafeAreaInsets();
 const {width,height}=useWindowDimensions();
 const [opened,setOpened]=useState(false);
 const [anchor,setAnchor]=useState({top:insets.top+56,left:12});
 const activeRef=useRef<View>(null);
 const menuWidth=Math.max(0,Math.min(236,width-insets.left-insets.right-24));
 const menuTop=Math.max(insets.top+4,Math.min(anchor.top,height-insets.bottom-56));
 const menuLeft=Math.max(insets.left+12,Math.min(anchor.left,width-insets.right-menuWidth-12));
 const labelSize=width<350?12:13;
 const textColor=colors.navIcon;
 function openMenu(){
  if(opened){setOpened(false);return;}
  activeRef.current?.measureInWindow((x,y,w,h)=>{
   setAnchor({top:Math.max(insets.top+4,Math.min(y+h+6,height-insets.bottom-248)),
    left:Math.max(12,Math.min(x+w/2-menuWidth/2,width-menuWidth-12))});
   setOpened(true);
  });
 }
 return <View style={{height:56,justifyContent:"center",backgroundColor:colors.transparent}}>
  <TopNavigationFade/>
  <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:4,gap:5}}>
   <Pressable accessibilityRole="button" accessibilityLabel={leading==="live"?"Abrir Lives":"Volver a Flashes"} onPress={onLeading}
    style={({pressed})=>({width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,flexShrink:0,alignItems:"center",justifyContent:"center",
      backgroundColor:colors.transparent,borderRadius:24,
      opacity:pressed?0.73:1})}>
    {leading==="live"?<View style={{alignItems:"center",justifyContent:"center",gap:0}}>
      <Ionicons name="radio-outline" size={19} color={textColor}/>
      <Text numberOfLines={1} style={{fontSize:9,fontWeight:"800",color:textColor,lineHeight:12}}>LIVE</Text>
    </View>:<JobeenFlashIcon size={27}/>}
   </Pressable>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{flex:1,minWidth:0}} contentContainerStyle={{flexGrow:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"}}>
    {FEED_TABS.map(item=>{
     const selected=tab===item;
     return <Pressable key={item} ref={selected?activeRef:undefined} accessibilityRole="tab"
      accessibilityLabel={selected?item+", filtrar "+category:item} accessibilityState={{selected,expanded:selected&&opened}}
      onPress={()=>{if(selected)openMenu();else{setOpened(false);onTab(item);}}}
      style={({pressed})=>({height:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,flexShrink:0,justifyContent:"center",alignItems:"center",
       paddingHorizontal:width<350?2:5,borderRadius:11,backgroundColor:selected?(theme==="light"?jt.cream:colors.line):colors.transparent,
       borderBottomWidth:selected?2:0,borderBottomColor:theme==="light"?jt.yellow:textColor,opacity:pressed?0.75:1})}>
      <View style={{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:selected?1:0,flexShrink:1}}>
       <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8}
        style={{fontSize:labelSize,fontWeight:selected?"800":"500",color:selected?textColor:colors.muted,flexShrink:1}}>
        {item==="Following"?"Siguiendo":item}
       </Text>
       {selected&&<Ionicons name={opened?"chevron-up":"chevron-down"} size={11} color={textColor}/>}
      </View>
     </Pressable>;
    })}
   </ScrollView>
   <IconButton icon="school-outline" label="Abrir JAcademy" size={20} onPress={()=>router.navigate({pathname:"/(tabs)/academy",params:{view:"explore"}})}/>
   <IconButton icon="search-outline" label="Buscar" size={25} onPress={onSearch}/>
  </View>
  <Modal visible={opened} transparent animationType="fade" statusBarTranslucent onRequestClose={()=>setOpened(false)}>
   <View style={{flex:1}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Cerrar filtros" onPress={()=>setOpened(false)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
    <View accessibilityViewIsModal style={{position:"absolute",top:menuTop,left:menuLeft,width:menuWidth,maxHeight:Math.max(0,height-insets.bottom-8-menuTop),
     backgroundColor:modal.surface,borderWidth:1,borderColor:modal.border,
     borderRadius:modal.radius.popover,padding:6,shadowColor:jt.ink,shadowOpacity:0.16,shadowOffset:{width:0,height:5},
     shadowRadius:12,elevation:8}}>
     <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled">
     {WORK_FILTERS.map(filter=><Pressable key={filter} accessibilityRole="button" accessibilityState={{selected:category===filter}}
      accessibilityLabel={"Filtrar "+tab+" por "+filter}
      onPress={()=>{onCategory(filter);setOpened(false);}}
      style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:12,paddingVertical:8,borderRadius:JOBEEN_CONTROL.buttonRadius,flexDirection:"row",alignItems:"center",
       justifyContent:"space-between",backgroundColor:category===filter?jt.cream:pressed?jt.line:colors.transparent})}>
      <Text style={{flex:1,fontSize:JOBEEN_TYPE.body,lineHeight:JOBEEN_LINE_HEIGHT.body,fontWeight:category===filter?"700":"500",color:modal.text}}>{filter}</Text>
      {category===filter&&<Ionicons name="checkmark" color={jt.ink} size={17}/>}
     </Pressable>)}
     </ScrollView>
    </View>
   </View>
  </Modal>
 </View>;
}

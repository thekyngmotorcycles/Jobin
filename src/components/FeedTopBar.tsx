import {useEffect,useId,useRef,useState} from "react";
import {router} from "expo-router";
import {Modal,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import Svg,{Defs,LinearGradient,RadialGradient,Rect,Stop} from "react-native-svg";
import {FEED_TABS,type FeedTab} from "../lib/feed";
import {WORK_FILTERS,type WorkFilter} from "./WorkCategoryFilters";
import {JobeenFlashIcon} from "./JobeenFlashIcon";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {JOBEEN_TYPE,JOBEEN_LINE_HEIGHT} from "../theme/typography";
import {jobeenModalTokens} from "../theme/modals";
import {jobeenTokens} from "../theme/jobeen";
import {ROYAL_HIVE_PALETTE} from "../theme/palettes";
import {VIDEO_NAVIGATION,videoNavigationGeometry} from "../theme/video-navigation";
import {Ionicons} from "@expo/vector-icons";

type FeedProps={section:"streams"|"videos";tab:FeedTab;onTab:(tab:FeedTab)=>void;onSearch:()=>void;category:WorkFilter;onCategory:(category:WorkFilter)=>void};
type AcademyTab="explore"|"courses";
type AcademyProps={section:"academy";tab:AcademyTab;onTab:(tab:AcademyTab)=>void};
type Props=FeedProps|AcademyProps;
const destinations=["streams","videos","academy"] as const;
const labels={streams:"Abrir En vivo",videos:"Abrir Flashes",academy:"Abrir JAcademy"} as const;
export function useVideoHeaderLayout(){
 const {width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 return videoNavigationGeometry(width,fontScale,insets.left,insets.right);
}

/** Same fixed rail and horizontal selector for all three destinations. No touchable overlay over the video. */
export function FeedTopBar(props:Props){
 const {theme,colors}=useTheme(),jt=jobeenTokens(theme),modal=jobeenModalTokens(theme);
 const insets=useSafeAreaInsets(),{width,height}=useWindowDimensions(),g=useVideoHeaderLayout(),focused=useIsFocused();
 const [opened,setOpened]=useState(false),[anchor,setAnchor]=useState({top:insets.top+g.rowHeight,left:12});
 const activeRef=useRef<View>(null),scroll=useRef<ScrollView>(null);
 const id="videoNav"+useId().replace(/[^a-zA-Z0-9]/g,"");
 const immersive=props.section==="videos",academy=props.section==="academy";
 const textColor=immersive?colors.mediaText:colors.navIcon,muted=immersive?colors.mediaMuted:colors.muted;
 const media=ROYAL_HIVE_PALETTE[theme].media;
 const {touch,margin,gap,icon,indicator,chevron}=VIDEO_NAVIGATION;
 const menuWidth=Math.max(0,Math.min(236,width-insets.left-insets.right-24));
 const menuTop=Math.max(insets.top+4,Math.min(anchor.top,height-insets.bottom-56));
 const menuLeft=Math.max(insets.left+12,Math.min(anchor.left,width-insets.right-menuWidth-12));
 useEffect(()=>{if(!focused)setOpened(false);},[focused]);
 function openMenu(){
  if(academy||!focused)return;
  if(opened){setOpened(false);return;}
  activeRef.current?.measureInWindow((x,y,w,h)=>{
   setAnchor({top:Math.max(insets.top+4,Math.min(y+h+6,height-insets.bottom-248)),
    left:Math.max(12,Math.min(x+w/2-menuWidth/2,width-menuWidth-12))});
   setOpened(true);
  });
 }
 const tabs=props.section==="academy"?
  ([{id:"explore",label:"Explorar",select:()=>props.onTab("explore")},{id:"courses",label:"Mis cursos",select:()=>props.onTab("courses")}]):
  FEED_TABS.map(item=>({id:item,label:item==="Following"?"Siguiendo":item,select:()=>props.onTab(item)}));
 return <View pointerEvents="box-none" style={{position:"absolute",top:insets.top+margin,left:insets.left,right:insets.right,height:g.railHeight,zIndex:20}}>
  {immersive&&<View pointerEvents="none" accessible={false} style={{position:"absolute",top:-insets.top-margin,left:-insets.left,right:-insets.right,height:insets.top+margin+g.rowHeight+30}}>
   <Svg width="100%" height="100%" accessible={false}>
    <Defs><LinearGradient id={id} x1="0%" y1="0%" x2="0%" y2="100%">
     <Stop offset="0%" stopColor={media} stopOpacity={0.78}/>
     <Stop offset={String((insets.top+margin+g.rowHeight)/(insets.top+margin+g.rowHeight+30)*100)+"%"} stopColor={media} stopOpacity={0.78}/>
     <Stop offset="100%" stopColor={media} stopOpacity={0}/>
    </LinearGradient></Defs><Rect width="100%" height="100%" fill={"url(#"+id+")"}/>
   </Svg>
  </View>}
  <View pointerEvents="box-none" style={{height:g.rowHeight,flexDirection:"row",alignItems:"center",paddingHorizontal:margin,gap,backgroundColor:immersive?colors.transparent:colors.paper}}>
   <View pointerEvents="none" style={{width:touch,height:touch}}/>
   <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{flex:1,minWidth:0}} contentContainerStyle={{flexGrow:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"}}>
    {tabs.map(item=>{
     const selected=props.tab===item.id;
     return <Pressable key={item.id} ref={selected?activeRef:undefined} accessibilityRole="tab"
      accessibilityLabel={selected&&props.section!=="academy"?item.label+", filtrar "+props.category:item.label}
      accessibilityState={{selected,expanded:!academy&&selected&&opened}}
      onLayout={selected?e=>{const {x,width:w}=e.nativeEvent.layout;scroll.current?.scrollTo({x:Math.max(0,x+w/2-g.selectorWidth/2),animated:false});}:undefined}
      onPress={()=>{if(selected&&!academy)openMenu();else{setOpened(false);item.select();}}}
      style={({pressed})=>({height:g.rowHeight,minWidth:touch,flexShrink:0,justifyContent:"center",alignItems:"center",paddingHorizontal:4,opacity:pressed?0.75:1})}>
      <View style={{flexDirection:"row",alignItems:"center",gap:2}}>
       <Text numberOfLines={1} style={{fontSize:g.fontSize,lineHeight:g.lineHeight,fontWeight:selected?"600":"500",color:selected?textColor:muted}}>{item.label}</Text>
       {selected&&!academy&&<Ionicons name={opened?"chevron-up":"chevron-down"} size={chevron} color={textColor}/>}
      </View>
      {selected&&<View pointerEvents="none" style={{position:"absolute",bottom:8,width:24,height:indicator,borderRadius:1,backgroundColor:immersive?textColor:jt.accentText}}/>}
     </Pressable>;
    })}
   </ScrollView>
   <Pressable accessibilityRole="button" accessibilityLabel={academy?"Buscar cursos, en preparación":"Buscar"} accessibilityState={{disabled:academy}}
    disabled={academy} onPress={props.section==="academy"?undefined:props.onSearch} style={({pressed})=>({width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:academy?0.55:pressed?0.75:1})}>
    <Ionicons name="search-outline" size={icon} color={textColor}/>
   </Pressable>
  </View>
  {destinations.map((section,index)=>{
   const selected=props.section===section;
   return <Pressable key={section} accessibilityRole="button" accessibilityLabel={labels[section]} accessibilityState={{selected}}
    onPress={()=>{if(selected)return;setOpened(false);if(section==="academy")router.navigate("/(tabs)/academy");else if(section==="streams")router.navigate("/(tabs)/streams");else router.navigate("/(tabs)/videos");}}
    style={({pressed})=>({position:"absolute",left:margin,top:g.centers[index]-touch/2,width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:pressed?0.75:1})}>
    {immersive&&index>0&&<View pointerEvents="none" accessible={false} style={{position:"absolute",inset:-3}}>
     <Svg width="100%" height="100%" accessible={false}><Defs><RadialGradient id={id+index} cx="50%" cy="50%" rx="50%" ry="50%">
      <Stop offset="0%" stopColor={media} stopOpacity={0.78}/><Stop offset="48%" stopColor={media} stopOpacity={0.78}/><Stop offset="100%" stopColor={media} stopOpacity={0}/>
     </RadialGradient></Defs><Rect width="100%" height="100%" fill={"url(#"+id+index+")"}/></Svg>
    </View>}
    {section==="videos"?<JobeenFlashIcon size={icon} color={textColor} selected={selected} inverseColor={immersive?media:colors.paper}/>:<Ionicons name={section==="streams"?(selected?"radio":"radio-outline"):(selected?"school":"school-outline")} size={icon} color={textColor}/>}
   </Pressable>;
  })}
  {props.section!=="academy"&&<Modal visible={opened&&focused} transparent animationType="fade" statusBarTranslucent onRequestClose={()=>setOpened(false)}>
   <View style={{flex:1}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Cerrar filtros" onPress={()=>setOpened(false)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
    <View accessibilityViewIsModal style={{position:"absolute",top:menuTop,left:menuLeft,width:menuWidth,maxHeight:Math.max(0,height-insets.bottom-8-menuTop),backgroundColor:modal.surface,borderWidth:1,borderColor:modal.border,borderRadius:modal.radius.popover,padding:6,shadowColor:jt.ink,shadowOpacity:0.16,shadowOffset:{width:0,height:5},shadowRadius:12,elevation:8}}>
     <ScrollView style={{flexShrink:1}} keyboardShouldPersistTaps="handled">
      {WORK_FILTERS.map(filter=><Pressable key={filter} accessibilityRole="button" accessibilityState={{selected:props.category===filter}}
       accessibilityLabel={"Filtrar "+props.tab+" por "+filter} onPress={()=>{props.onCategory(filter);setOpened(false);}}
       style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:12,paddingVertical:8,borderRadius:JOBEEN_CONTROL.buttonRadius,flexDirection:"row",alignItems:"center",justifyContent:"space-between",backgroundColor:props.category===filter?jt.cream:pressed?jt.line:colors.transparent})}>
       <Text style={{flex:1,fontSize:JOBEEN_TYPE.body,lineHeight:JOBEEN_LINE_HEIGHT.body,fontWeight:props.category===filter?"700":"500",color:modal.text}}>{filter}</Text>
       {props.category===filter&&<Ionicons name="checkmark" color={jt.ink} size={17}/>}
      </Pressable>)}
     </ScrollView>
    </View>
   </View>
  </Modal>}
 </View>;
}

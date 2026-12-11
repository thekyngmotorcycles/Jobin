import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {router} from "expo-router";
import {Animated,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {useReducedMotion} from "react-native-reanimated";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {FEED_TABS,type FeedTab} from "../lib/feed";
import {videoFormatOrder,type VideoSection} from "../lib/video-section-preference";
import {JobeenFlashIcon} from "./JobeenFlashIcon";
import {useTheme} from "../state/ThemeProvider";
import {useVideoSectionNavigation} from "../state/VideoSectionNavigation";
import {ROYAL_HIVE_PALETTE} from "../theme/palettes";
import {VIDEO_NAVIGATION,videoNavigationGeometry,videoCatalogGeometry} from "../theme/video-navigation";
import {Ionicons} from "@expo/vector-icons";

type FeedProps={section:"streams"|"videos";tab:FeedTab;onTab:(tab:FeedTab)=>void;onSearch:()=>void;headerOffset?:Animated.AnimatedInterpolation<number>;headerHidden?:boolean;onRevealHeader?:()=>void;onReturnHome?:()=>void};
type AcademyTab="explore"|"courses";
type AcademyProps={section:"academy";tab:AcademyTab;onTab:(tab:AcademyTab)=>void};
type Props=(FeedProps|AcademyProps)&{onRailExpandedChange?:(expanded:boolean)=>void};
const labels={streams:"Abrir En vivo",videos:"Abrir Flashes",academy:"Abrir JAcademy"} as const;
export function useVideoHeaderLayout(){
 const {width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 return videoNavigationGeometry(width,fontScale,insets.left,insets.right);
}

/** Catalogues reclaim the full viewport whenever the format rail is collapsed. */
export function useVideoCatalogLayout(){
 const {width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const {formatsPinned}=useVideoSectionNavigation();
 const [railExpanded,setRailExpanded]=useState(false);
 const g=videoCatalogGeometry(width,fontScale,insets.left,insets.right,formatsPinned||railExpanded);
 return {scrollStyle:{marginTop:insets.top+g.top,marginLeft:g.left,marginRight:g.right},padding:g.padding,gap:g.gap,onRailExpandedChange:setRailExpanded};
}

/** One format switcher for all three destinations. Only Flashes moves its horizontal header. */
export function FeedTopBar(props:Props){
 const {theme,colors}=useTheme();
 const insets=useSafeAreaInsets(),g=useVideoHeaderLayout(),focused=useIsFocused(),reduceMotion=useReducedMotion();
 const {formatsPinned,setFormatsPinned}=useVideoSectionNavigation();
 const [opened,setOpened]=useState(false);
 const expansion=useRef(new Animated.Value(0)).current;
 const scroll=useRef<ScrollView>(null);
 const immersive=props.section==="videos",academy=props.section==="academy";
 const expanded=formatsPinned||opened;
 const onRailExpandedChange=props.onRailExpandedChange;
 useLayoutEffect(()=>{onRailExpandedChange?.(focused&&expanded);},[onRailExpandedChange,focused,expanded]);
 const hidden=immersive&&!!props.headerHidden;
 const offset=immersive?props.headerOffset:undefined;
 const move=offset&&!reduceMotion?offset.interpolate({inputRange:[0,g.rowHeight],outputRange:[0,-g.rowHeight],extrapolate:"clamp"}):(hidden?-g.rowHeight:0);
 const textColor=immersive?colors.mediaText:colors.navIcon,muted=immersive?colors.mediaTabMuted:colors.muted;
 const media=ROYAL_HIVE_PALETTE[theme].media;
 const {touch,margin,gap,icon}=VIDEO_NAVIGATION;
 const shadow=immersive?{textShadowColor:colors.mediaShadow,textShadowRadius:2,textShadowOffset:{width:0,height:1}}:undefined;
 useEffect(()=>{if(!focused)setOpened(false);},[focused]);
 useEffect(()=>{
  const motion=Animated.timing(expansion,{toValue:expanded?1:0,duration:reduceMotion?0:180,useNativeDriver:false});
  motion.start();return()=>motion.stop();
 },[expansion,expanded,reduceMotion]);
 const tabs=props.section==="academy"?
  ([{id:"explore",label:"Explorar",select:()=>props.onTab("explore")},{id:"courses",label:"Mis cursos",select:()=>props.onTab("courses")}]):
  FEED_TABS.map(item=>({id:item,label:item==="Following"?"Siguiendo":item,select:()=>props.onTab(item)}));
 const destinations=videoFormatOrder(props.section,formatsPinned);
 function choose(section:VideoSection){
  if(section===props.section){
   if(immersive)props.onRevealHeader?.();
   if(!formatsPinned)setOpened(value=>!value);
   return;
  }
  setOpened(false);
  if(section==="academy")router.navigate("/(tabs)/academy");
  else if(section==="streams")router.navigate("/(tabs)/streams");
  else router.navigate({pathname:"/(tabs)/videos",params:{post:""}});
 }
 return <View pointerEvents="box-none" style={{position:"absolute",top:insets.top+margin,left:insets.left,right:insets.right,height:g.railHeight+touch,zIndex:20}}>
  <View pointerEvents={hidden?"none":"box-none"} accessibilityElementsHidden={hidden} importantForAccessibility={hidden?"no-hide-descendants":"auto"} style={{height:g.rowHeight,overflow:"hidden"}}>
   <Animated.View pointerEvents="box-none" style={{height:g.rowHeight,flexDirection:"row",alignItems:"center",paddingHorizontal:margin,gap,backgroundColor:immersive?colors.transparent:colors.paper,transform:[{translateY:move}]}}>
    <View pointerEvents="none" style={{width:touch,height:touch}}/>
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} style={{flex:1,minWidth:0}} contentContainerStyle={{flexGrow:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"}}>
     {tabs.map(item=>{
      const selected=props.tab===item.id;
      return <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}}
       onLayout={selected?e=>{const {x,width:w}=e.nativeEvent.layout;scroll.current?.scrollTo({x:Math.max(0,x+w/2-g.selectorWidth/2),animated:false});}:undefined}
       onPress={item.select} style={({pressed})=>({height:g.rowHeight,minWidth:touch,flexShrink:0,justifyContent:"center",alignItems:"center",paddingHorizontal:4,opacity:pressed?0.75:1})}>
       <Text numberOfLines={1} style={[{fontSize:g.fontSize,lineHeight:g.lineHeight,fontWeight:"600",color:selected?textColor:muted},shadow]}>{item.label}</Text>
      </Pressable>;
     })}
    </ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel={academy?"Buscar cursos, en preparación":"Buscar"} accessibilityState={{disabled:academy}}
     disabled={academy} onPress={props.section==="academy"?undefined:props.onSearch} style={({pressed})=>({width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:academy?0.55:pressed?0.75:1})}>
     <Ionicons name="search-outline" size={icon} color={textColor} style={shadow}/>
    </Pressable>
   </Animated.View>
  </View>
  {immersive&&props.onReturnHome&&<Pressable accessibilityRole="button" accessibilityLabel="Volver a Casa" onPress={props.onReturnHome} style={{position:"absolute",left:g.railWidth,top:g.rowHeight,width:touch,height:touch,justifyContent:"center",alignItems:"center"}}><Ionicons name="arrow-back" size={icon} color={textColor} style={shadow}/></Pressable>}
  <Animated.View pointerEvents="box-none" style={{position:"absolute",left:margin,top:g.centers[0]-touch/2,width:touch,height:expansion.interpolate({inputRange:[0,1],outputRange:[touch,touch*4]}),overflow:"hidden"}}>
   {destinations.map((section,index)=>{
    const selected=props.section===section,available=index===0||expanded;
    return <Pressable key={section} pointerEvents={available?"auto":"none"} accessibilityElementsHidden={!available} importantForAccessibility={available?"auto":"no-hide-descendants"}
     accessibilityRole="button" accessibilityLabel={selected&&!formatsPinned?(expanded?"Recoger formatos":"Desplegar formatos: "+labels[section]):labels[section]} accessibilityState={{selected,expanded:selected?expanded:undefined}}
     onPress={()=>choose(section)} style={({pressed})=>({position:"absolute",left:0,top:touch*index,width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:pressed?0.75:1})}>
     {section==="videos"?<View pointerEvents="none">
      {immersive&&<View style={{position:"absolute",top:1,left:0,opacity:.65}}><JobeenFlashIcon size={icon} color={media} selected={selected} inverseColor={media}/></View>}
      <JobeenFlashIcon size={icon} color={textColor} selected={selected} inverseColor={immersive?media:colors.paper}/>
     </View>:<Ionicons name={section==="streams"?(selected?"radio":"radio-outline"):(selected?"school":"school-outline")} size={icon} color={textColor} style={shadow}/>}
     {selected&&!formatsPinned&&!opened&&<Ionicons name="chevron-down" size={10} color={textColor} style={[{position:"absolute",bottom:3},shadow]}/>}
    </Pressable>;
   })}
   <Pressable pointerEvents={expanded?"auto":"none"} accessibilityElementsHidden={!expanded} importantForAccessibility={expanded?"auto":"no-hide-descendants"} accessibilityRole="button" accessibilityLabel={formatsPinned?"Recoger y dejar de fijar formatos":"Mantener los tres formatos desplegados"} accessibilityState={{selected:formatsPinned}}
    onPress={()=>{if(formatsPinned)setOpened(false);setFormatsPinned(!formatsPinned);}} style={({pressed})=>({position:"absolute",left:0,top:touch*3,width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:pressed?.75:1})}>
    <Ionicons name={formatsPinned?"pin":"pin-outline"} size={16} color={textColor} style={shadow}/>
   </Pressable>
  </Animated.View>
 </View>;
}

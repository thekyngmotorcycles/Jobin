import {useCallback,useEffect,useRef} from "react";
import {router} from "expo-router";
import {Animated,Pressable,ScrollView,StyleSheet,Text,View,useWindowDimensions} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {useReducedMotion} from "react-native-reanimated";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {FEED_TABS,type FeedTab} from "../lib/feed";
import {videoFormatOrder,type VideoSection} from "../lib/video-section-preference";
import {JobeenFlashIcon} from "./JobeenFlashIcon";
import {useTheme} from "../state/ThemeProvider";
import {useVideoSectionNavigation} from "../state/VideoSectionNavigation";
import {VIDEO_NAVIGATION,videoNavigationGeometry,videoCatalogGeometry,VIDEO_FORMAT_BUBBLE} from "../theme/video-navigation";
import {Ionicons} from "@expo/vector-icons";
import {opacity} from "../theme/color";

type FeedProps={section:"streams"|"videos";tab:FeedTab;onTab:(tab:FeedTab)=>void;onSearch:()=>void;headerOffset?:Animated.AnimatedInterpolation<number>;headerHidden?:boolean;onRevealHeader?:()=>void;onReturnHome?:()=>void};
type AcademyTab="explore"|"courses";
type AcademyProps={section:"academy";tab:AcademyTab;onTab:(tab:AcademyTab)=>void;onSearch:()=>void};
type Props=FeedProps|AcademyProps;
const labels={streams:"Abrir En vivo",videos:"Abrir Flashes",academy:"Abrir JAcademy"} as const;
export function useVideoHeaderLayout(){
 const {width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 return videoNavigationGeometry(width,fontScale,insets.left,insets.right);
}

/** Catalogues keep identical geometry with the selector open or closed. */
export function useVideoCatalogLayout(){
 const {width,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const g=videoCatalogGeometry(width,fontScale,insets.left,insets.right);
 return {scrollStyle:{marginTop:insets.top+g.top,marginLeft:g.left,marginRight:g.right},padding:g.padding,gap:g.gap};
}
/** Observe outside touches without taking the responder away from the intended target.
 * The header and the page content are siblings, so bubble taps do not dismiss themselves. */
export function useVideoFormatDismiss(){
 const {closeFormats,formatMenuSection}=useVideoSectionNavigation();
 const dismiss=useCallback(()=>{if(formatMenuSection!==null)closeFormats();},[formatMenuSection,closeFormats]);
 const observe=useCallback(()=>{dismiss();return false;},[dismiss]);
 return {onStartShouldSetResponderCapture:observe,onTouchStart:dismiss,onScrollBeginDrag:dismiss};
}

/** One format switcher for all three destinations. Only Flashes moves its horizontal header. */
export function FeedTopBar(props:Props){
 const {colors}=useTheme();
 const insets=useSafeAreaInsets(),g=useVideoHeaderLayout(),focused=useIsFocused(),reduceMotion=useReducedMotion();
 const {formatMenuSection,toggleFormatMenu,closeFormats}=useVideoSectionNavigation();
 const dismiss=useVideoFormatDismiss();
 const expansion=useRef(new Animated.Value(0)).current;
 const scroll=useRef<ScrollView>(null);
 const immersive=props.section==="videos";
 const expanded=focused&&formatMenuSection===props.section;
 const hidden=immersive&&!!props.headerHidden;
 const offset=immersive?props.headerOffset:undefined;
 const move=offset&&!reduceMotion?offset.interpolate({inputRange:[0,g.rowHeight],outputRange:[0,-g.rowHeight],extrapolate:"clamp"}):(hidden?-g.rowHeight:0);
 const textColor=immersive?colors.mediaText:colors.navIcon,muted=immersive?colors.mediaTabMuted:colors.muted;
 const bubbleInk=colors.navIcon;
 const {touch,margin,gap,icon}=VIDEO_NAVIGATION;
 const shadow=immersive?{textShadowColor:colors.mediaShadow,textShadowRadius:2,textShadowOffset:{width:0,height:1}}:undefined;
 
 useEffect(()=>{
  const motion=Animated.timing(expansion,{toValue:expanded?1:0,duration:reduceMotion?0:VIDEO_FORMAT_BUBBLE.duration,useNativeDriver:false});
  motion.start();return()=>motion.stop();
 },[expansion,expanded,reduceMotion]);
 const tabs=props.section==="academy"?
  ([{id:"explore",label:"Explorar",select:()=>props.onTab("explore")},{id:"courses",label:"Mis cursos",select:()=>props.onTab("courses")}]):
  FEED_TABS.map(item=>({id:item,label:item==="Following"?"Siguiendo":item,select:()=>props.onTab(item)}));
 const destinations=videoFormatOrder(props.section);
 function choose(section:VideoSection){
  if(section===props.section){
   if(immersive)props.onRevealHeader?.();
   toggleFormatMenu(section);
   return;
  }
  closeFormats();
  if(section==="academy")router.navigate("/(tabs)/academy");
  else if(section==="streams")router.navigate("/(tabs)/streams");
  else router.navigate({pathname:"/(tabs)/videos",params:{post:""}});
 }
 return <View pointerEvents="box-none" style={{position:"absolute",top:insets.top+margin,left:insets.left,right:insets.right,height:g.railHeight+touch,zIndex:20}}>
  <View onStartShouldSetResponderCapture={dismiss.onStartShouldSetResponderCapture} onTouchStart={dismiss.onTouchStart} pointerEvents={hidden?"none":"box-none"} aria-hidden={hidden} accessibilityElementsHidden={hidden} importantForAccessibility={hidden?"no-hide-descendants":"auto"} style={{height:g.rowHeight,overflow:"hidden"}}>
   <Animated.View pointerEvents="box-none" style={{height:g.rowHeight,flexDirection:"row",alignItems:"center",paddingHorizontal:margin,gap,backgroundColor:immersive?colors.transparent:colors.paper,transform:[{translateY:move}]}}>
    <View pointerEvents="none" style={{width:touch,height:touch}}/>
    <ScrollView ref={scroll} horizontal showsHorizontalScrollIndicator={false} onScrollBeginDrag={dismiss.onScrollBeginDrag} style={{flex:1,minWidth:0}} contentContainerStyle={{flexGrow:1,flexDirection:"row",alignItems:"center",justifyContent:"space-around"}}>
     {tabs.map(item=>{
      const selected=props.tab===item.id;
      return <Pressable key={item.id} accessibilityRole="tab" accessibilityLabel={item.label} accessibilityState={{selected}} tabIndex={hidden?-1:0}
       onLayout={selected?e=>{const {x,width:w}=e.nativeEvent.layout;scroll.current?.scrollTo({x:Math.max(0,x+w/2-g.selectorWidth/2),animated:false});}:undefined}
       onPress={()=>{closeFormats();item.select();}} style={({pressed})=>({height:g.rowHeight,minWidth:touch,flexShrink:0,justifyContent:"center",alignItems:"center",paddingHorizontal:4,opacity:pressed?0.75:1})}>
       <Text numberOfLines={1} style={[{fontSize:g.fontSize,lineHeight:g.lineHeight,fontWeight:"600",color:selected?textColor:muted},shadow]}>{item.label}</Text>
      </Pressable>;
     })}
    </ScrollView>
    <Pressable accessibilityRole="button" accessibilityLabel="Buscar" tabIndex={hidden?-1:0}
     onPress={()=>{closeFormats();props.onSearch();}} style={({pressed})=>({width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:pressed?0.75:1})}>
     <Ionicons name="search-outline" size={icon} color={textColor} style={shadow}/>
    </Pressable>
   </Animated.View>
  </View>
  {immersive&&props.onReturnHome&&<Pressable accessibilityRole="button" accessibilityLabel="Volver a Casa" onPress={()=>{closeFormats();props.onReturnHome?.();}} style={{position:"absolute",left:g.railWidth,top:g.rowHeight,width:touch,height:touch,justifyContent:"center",alignItems:"center"}}><Ionicons name="arrow-back" size={icon} color={textColor} style={shadow}/></Pressable>}
  <Animated.View pointerEvents="box-none" style={{position:"absolute",left:margin,top:g.centers[0]-touch/2,width:touch,height:expansion.interpolate({inputRange:[0,1],outputRange:[VIDEO_FORMAT_BUBBLE.collapsedHeight,VIDEO_FORMAT_BUBBLE.expandedHeight]}),overflow:"hidden"}}>
   {/* Paint the full animated layout with a native background, not a percentage-sized SVG.
       The surface follows the parent height on every frame and never intercepts touches. */}
   <View pointerEvents="none" accessible={false} testID="video-format-bubble" style={{
    position:"absolute",left:VIDEO_FORMAT_BUBBLE.inset,right:VIDEO_FORMAT_BUBBLE.inset,
    top:VIDEO_FORMAT_BUBBLE.inset,bottom:VIDEO_FORMAT_BUBBLE.inset,
    borderRadius:VIDEO_FORMAT_BUBBLE.radius,backgroundColor:opacity(colors.paper,VIDEO_FORMAT_BUBBLE.opacity),
    borderWidth:StyleSheet.hairlineWidth,borderColor:colors.line
   }}/>
   {destinations.map((section,index)=>{
    const selected=props.section===section,available=index===0||expanded;
    return <Pressable key={section} pointerEvents={available?"auto":"none"} aria-hidden={!available} tabIndex={available?0:-1} accessibilityElementsHidden={!available} importantForAccessibility={available?"auto":"no-hide-descendants"}
     accessibilityRole="button" accessibilityLabel={selected?(expanded?"Recoger formatos":"Desplegar formatos: "+labels[section]):labels[section]} accessibilityState={{selected,expanded:selected?expanded:undefined}}
     onPress={()=>choose(section)} style={({pressed})=>({position:"absolute",left:0,top:touch*index,width:touch,height:touch,alignItems:"center",justifyContent:"center",opacity:pressed?0.75:1})}>
     {section==="videos"?<JobeenFlashIcon size={icon} color={bubbleInk} selected={selected} inverseColor={colors.paper}/>:<Ionicons name={section==="streams"?(selected?"radio":"radio-outline"):(selected?"school":"school-outline")} size={icon} color={bubbleInk}/>}
    </Pressable>;
   })}
  </Animated.View>
 </View>;
}

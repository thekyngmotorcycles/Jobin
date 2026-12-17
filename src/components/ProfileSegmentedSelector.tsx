import {useEffect,useLayoutEffect,useRef,useState} from "react";
import {Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import Animated,{useAnimatedStyle,useReducedMotion,useSharedValue,withTiming} from "react-native-reanimated";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL,PROFILE_SEGMENTED as metrics} from "../theme/control-metrics";
import {jobeenTokens} from "../theme/jobeen";
import {royalHiveTypography} from "../theme/typography";

type TabLayout={x:number;width:number};
type Props<T extends string>={
 options:readonly {id:T;label:string}[];
 value:T;
 onSelect:(value:T)=>void;
 label:string;
 testID:string;
};

export function ProfileSegmentedSelector<T extends string>({options,value,onSelect,label,testID}:Props<T>){
 const {theme}=useTheme(),colors=jobeenTokens(theme);
 const {width}=useWindowDimensions();
 const typography=royalHiveTypography(width,true);
 const reducedMotion=useReducedMotion();
 const scroller=useRef<ScrollView>(null);
 const [viewportWidth,setViewportWidth]=useState(0);
 const [layouts,setLayouts]=useState<Partial<Record<T,TabLayout>>>({});
 const ready=options.every(option=>(layouts[option.id]?.width??0)>0);
 const x=layouts[value]?.x??0,pillWidth=layouts[value]?.width??0;
 const pill=useSharedValue<TabLayout>({x:0,width:0});
 const placed=useRef(false);
 const pillMotion=useAnimatedStyle(()=>({width:pill.value.width,transform:[{translateX:pill.value.x}]}));
 const labelMotion=useAnimatedStyle(()=>({transform:[{translateX:-pill.value.x}]}));
 useLayoutEffect(()=>{
  if(!ready||!pillWidth)return;
  const target={x,width:pillWidth};
  pill.value=placed.current&&!reducedMotion?withTiming(target,{duration:metrics.duration}):target;
  placed.current=true;
 },[ready,x,pillWidth,pill,reducedMotion]);
 const right=Math.max(0,...options.map(option=>{
  const layout=layouts[option.id];
  return layout?layout.x+layout.width:0;
 }));
 const maxScroll=Math.max(0,right+metrics.innerGap-viewportWidth);
 const scrollTarget=ready&&viewportWidth>0&&maxScroll>0?Math.min(maxScroll,Math.max(0,x+pillWidth/2-viewportWidth/2)):null;
 useEffect(()=>{
  if(scrollTarget!==null)scroller.current?.scrollTo({x:scrollTarget,animated:!reducedMotion});
 },[scrollTarget,reducedMotion]);
 const labelStyle={fontSize:typography.type.segmented,lineHeight:typography.lineHeight.segmented,textAlign:"center" as const,includeFontPadding:false};
 const pillTop=metrics.trackInset+metrics.innerGap;
 const activeSurface={position:"absolute" as const,top:pillTop,height:metrics.pillHeight,left:0,borderRadius:metrics.pillRadius,backgroundColor:colors.ink};

 return <View testID={testID} accessibilityRole="tablist" accessibilityLabel={label} style={{height:metrics.touchHeight}}>
  <View testID={testID+"-track"} pointerEvents="none" accessible={false} style={{position:"absolute",left:0,right:0,
   top:metrics.trackInset,height:metrics.trackHeight,borderRadius:metrics.trackRadius,borderWidth:metrics.borderWidth,
   borderColor:colors.line,backgroundColor:colors.surface}}/>
  <ScrollView ref={scroller} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always"
   onLayout={event=>setViewportWidth(event.nativeEvent.layout.width)}
   contentContainerStyle={{flexGrow:1,alignItems:"stretch",paddingHorizontal:metrics.innerGap}}>
   {options.map(option=>{
    const selected=value===option.id,initialSelected=!ready&&selected;
    return <Pressable key={option.id} accessibilityRole="tab" accessibilityLabel={option.label}
     accessibilityState={{selected}} aria-selected={selected} onPress={()=>onSelect(option.id)}
     onLayout={event=>{
      const {x,width}=event.nativeEvent.layout;
      setLayouts(current=>current[option.id]?.x===x&&current[option.id]?.width===width?current:{...current,[option.id]:{x,width}});
     }}
     style={{height:metrics.touchHeight,minWidth:JOBEEN_CONTROL.touchTarget,flexGrow:1,flexShrink:0,
      paddingHorizontal:metrics.innerGap,alignItems:"center",justifyContent:"center",borderRadius:metrics.trackRadius}}>
     {initialSelected&&<View pointerEvents="none" accessible={false} testID={testID+"-capsule"} style={[activeSurface,{right:0}]}/>}
     <View>
      {/* Reserve the selected weight's footprint plus a small rounding allowance.
          The visible label and sliding overlay keep the original typography and track geometry. */}
      <Text aria-hidden accessible={false} importantForAccessibility="no-hide-descendants" numberOfLines={1} maxFontSizeMultiplier={2}
       style={[labelStyle,{fontWeight:metrics.activeWeight,opacity:0,paddingHorizontal:2}]}>{option.label}</Text>
      <Text accessible={false} numberOfLines={1} maxFontSizeMultiplier={2}
       style={[labelStyle,{position:"absolute",left:0,right:0,top:0,fontWeight:initialSelected?metrics.activeWeight:metrics.inactiveWeight,
        color:initialSelected?colors.surface:colors.ink}]}>{option.label}</Text>
     </View>
    </Pressable>;
   })}
   {ready&&<Animated.View testID={testID+"-capsule"} pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
    style={[activeSurface,{zIndex:1,overflow:"hidden"},pillMotion]}>
    {/* Counter-translate the labels to keep their contrast aligned with the sliding capsule. */}
    <Animated.View testID={testID+"-active-labels"} style={[{position:"absolute",top:0,bottom:0,left:0,width:right},labelMotion]}>
     {options.map(option=>{
      const layout=layouts[option.id];
      if(!layout)return null;
      return <View key={option.id} style={{position:"absolute",left:layout.x,width:layout.width,top:0,bottom:0,
       paddingHorizontal:metrics.innerGap,justifyContent:"center"}}>
       <Text numberOfLines={1} maxFontSizeMultiplier={2} style={[labelStyle,{fontWeight:metrics.activeWeight,color:colors.surface}]}>{option.label}</Text>
      </View>;
     })}
    </Animated.View>
   </Animated.View>}
  </ScrollView>
 </View>;
}

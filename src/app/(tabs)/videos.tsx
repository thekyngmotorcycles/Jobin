import { useTheme } from "../../state/ThemeProvider";
import { useCallback, useMemo, useRef, useState } from "react";
import { Animated, Text, View, type ViewToken } from "react-native";
import { useIsFocused } from "@react-navigation/native";
import { router, useLocalSearchParams } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { FeedVideo } from "../../components/FeedVideo";
import { FeedTopBar,useVideoHeaderLayout,useVideoFormatDismiss } from "../../components/FeedTopBar";
import { FEED_POSTS, visiblePosts, type FeedClip, type FeedTab } from "../../lib/feed";
import { useSocial } from "../../state/SocialProvider";
import {useApp} from "../../state/AppProvider";
import {emptyVideoFeedMessage} from "../../lib/video-search";
import {useVideoSectionNavigation} from "../../state/VideoSectionNavigation";
import {videoDemoEnabled} from "../../lib/video-demo-runtime";
import {useRoyalHiveTypography} from "../../theme/ProfileTypographyScope";
import {ROYAL_HIVE_PALETTE} from "../../theme/palettes";

const PAGE = 6;

export default function Videos() {
 
  const {type,lineHeight}=useRoyalHiveTypography(false);
  const {colors,theme}=useTheme();const media=ROYAL_HIVE_PALETTE[theme].media;
  const {homeFlash,returnToHome}=useVideoSectionNavigation();const dismiss=useVideoFormatDismiss();
  const { following } = useSocial();const {city}=useApp();
  const focused = useIsFocused();
  const { post } = useLocalSearchParams<{ post?: string }>();
  const [tab, setTab] = useState<FeedTab>("Para ti");
  const [count, setCount] = useState(PAGE);
  const [active, setActive] = useState(0);
  const [height, setHeight] = useState(600);
  const [scrubbingId,setScrubbingId]=useState<string|null>(null);
  const onScrubbingChange=useCallback((id:string,dragging:boolean)=>setScrubbingId(current=>dragging?id:current===id?null:current),[]);
  const base = useMemo(() => videoDemoEnabled?visiblePosts(tab, following,"",city):[], [tab, following,city]);
  const clips = useMemo<FeedClip[]>(() => base.length ? Array.from({ length: count }, (_, index) => ({ ...base[index % base.length], id: tab + "-" + index })) : [], [base,count,tab]);
  const target = post ? Math.max(0, FEED_POSTS.findIndex(p => p.postId === post)) : 0;
  const startIndex=tab==="Para ti"?target:0;
  const scrollY=useRef(new Animated.Value(startIndex*height)).current;
  const [headerRevealed,setHeaderRevealed]=useState(false);
  const {rowHeight}=useVideoHeaderLayout();
  const headerOffset=useMemo(()=>Animated.diffClamp(Animated.subtract(scrollY,startIndex*height),0,rowHeight).interpolate({inputRange:[0,rowHeight],outputRange:[0,rowHeight],extrapolate:"clamp"}),[scrollY,startIndex,height,rowHeight]);
  const [headerHidden,setHeaderHidden]=useState(false);
  const lastPage=useRef(startIndex);
  const visible = useRef(({ viewableItems }: { viewableItems: ViewToken<FeedClip>[] }) => {
    if (viewableItems[0]) { const next=viewableItems[0].index ?? 0; setActive(previous=>previous===next?previous:next); if(next!==lastPage.current){setHeaderHidden(next>lastPage.current);lastPage.current=next;} }
  }).current;
  const viewability = useRef({ itemVisiblePercentThreshold: 65 }).current;
  function changeTab(next: FeedTab) { if(next===tab)return;setHeaderRevealed(false);setHeaderHidden(false);lastPage.current=next==="Para ti"?target:0;scrollY.setValue(lastPage.current*height);setTab(next);setActive(lastPage.current);setCount(PAGE); }

  return (
    <View style={{ flex: 1, backgroundColor: media }}>
      {focused && <StatusBar translucent backgroundColor={colors.transparent} style="light" />}
      <View onStartShouldSetResponderCapture={dismiss.onStartShouldSetResponderCapture} onTouchStart={dismiss.onTouchStart} style={{ flex: 1 }} onLayout={e => { const next=Math.max(1,Math.round(e.nativeEvent.layout.height)); setHeight(previous=>previous===next?previous:next); }}>
        <Animated.FlatList<FeedClip> ListEmptyComponent={<View style={{height,justifyContent:"center",alignItems:"center",paddingHorizontal:24}}><Text accessibilityRole="header" style={{color:colors.mediaText,fontSize:type.sectionTitle,lineHeight:lineHeight.sectionTitle,fontWeight:"600",textAlign:"center"}}>No hay Flashes disponibles</Text><Text style={{color:colors.mediaMuted,fontSize:type.secondary,lineHeight:lineHeight.secondary,maxWidth:420,textAlign:"center",marginTop:8}}>{emptyVideoFeedMessage(tab,city,"Flashes")}</Text></View>} key={tab + Math.round(height) + (post || "")} data={clips} keyExtractor={clip => clip.id}
          scrollEnabled={scrubbingId===null} pagingEnabled snapToInterval={height} decelerationRate="fast" disableIntervalMomentum showsVerticalScrollIndicator={false}
          initialScrollIndex={clips.length && tab === "Para ti" ? target : undefined} onViewableItemsChanged={visible} viewabilityConfig={viewability}
          onScroll={Animated.event([{nativeEvent:{contentOffset:{y:scrollY}}}],{useNativeDriver:true})} scrollEventThrottle={16} onScrollBeginDrag={()=>{dismiss.onScrollBeginDrag();setHeaderRevealed(false);}}
          onEndReached={() => { if (base.length) setCount(current => current + PAGE); }} onEndReachedThreshold={1}
          initialNumToRender={1} maxToRenderPerBatch={2} windowSize={3} getItemLayout={(_, index) => ({ length: height, offset: height * index, index })}
          renderItem={({ item, index }) => <FeedVideo clip={item} height={height} contextualHome={homeFlash} active={focused && active === index} onScrubbingChange={onScrubbingChange} />} />
      </View>
      {focused&&<FeedTopBar section="videos" tab={tab} onTab={changeTab} headerOffset={headerRevealed?undefined:headerOffset} headerHidden={!headerRevealed&&headerHidden} onRevealHeader={()=>setHeaderRevealed(true)} onReturnHome={homeFlash?returnToHome:undefined} onSearch={() => router.push({pathname:"/search",params:{mode:"flash"}})}/>}
    </View>
  );
}

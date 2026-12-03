import {useCallback,useLayoutEffect,useRef,useState,type ComponentRef} from "react";
import {Animated,Platform} from "react-native";
import Reanimated,{runOnJS,useAnimatedScrollHandler,useAnimatedStyle,useReducedMotion,useSharedValue} from "react-native-reanimated";
import type {ProfileSection} from "../components/ProfileSharedSections";
import {createProfilePin,profileHeroOffset,profileTabOffset,scrollProfileWeb} from "../lib/profile-section-scroll";

const ALIGN_TOLERANCE=2;

/** Keep the on-screen section and one scroll intent tied to the same committed selection. */
export function useProfileSectionNavigation(trackWallet=false,topInset=0){
 const [selection,setSelection]=useState<{section:ProfileSection;align:boolean}>({section:"grid",align:false});
 const profileScroll=useRef<ComponentRef<typeof Reanimated.ScrollView>|null>(null);
 const [profileScrollY]=useState(()=>new Animated.Value(0));
 const scrollY=useSharedValue(0);
 const [heroHeight,setTabOffset]=useState(0);
 const tabOffset=Math.max(0,heroHeight-topInset);
 const [pin]=useState(createProfilePin);
 const lastY=useRef(0);
 const aligningTo=useRef<number|null>(null);
 const handledSelection=useRef<typeof selection|null>(null);
 const reducedMotion=useReducedMotion();
 const androidSticky=Platform.OS==="android";
 const heroStyle=useAnimatedStyle(()=>({transform:[{translateY:profileHeroOffset(scrollY.value)}]}));
 // Android Fabric's default sticky header commits a delayed transform from
 // React. Apply the compensation to the in-flow menu from the actual UI offset.
 const tabsStyle=useAnimatedStyle(()=>({transform:[{translateY:profileTabOffset(scrollY.value,tabOffset)}]}));

 const observeScroll=useCallback((y:number)=>{
  const target=aligningTo.current;
  if(target!==null){
   const distance=Math.abs(y-target);
   if(distance<=ALIGN_TOLERANCE||distance>Math.abs(lastY.current-target)+ALIGN_TOLERANCE)aligningTo.current=null;
  }
  lastY.current=y;
  pin.set(tabOffset>0&&y>=tabOffset-ALIGN_TOLERANCE);
  // Preserve the existing Wallet measurement and drag listener API.
  if(trackWallet)profileScrollY.setValue(y);
 },[pin,profileScrollY,tabOffset,trackWallet]);
 const onProfileScroll=useAnimatedScrollHandler(event=>{
  const y=event.contentOffset.y;
  scrollY.value=y;
  runOnJS(observeScroll)(y);
 });

 useLayoutEffect(()=>{
  pin.set(tabOffset>0&&lastY.current>=tabOffset-ALIGN_TOLERANCE);
  if(!selection.align||handledSelection.current===selection||tabOffset<=0||!profileScroll.current)return;
  handledSelection.current=selection;
  const delta=tabOffset-lastY.current;
  if(Math.abs(delta)<=ALIGN_TOLERANCE||aligningTo.current===tabOffset)return;
  aligningTo.current=tabOffset;
  // Approach the pinned menu from the hero. From a deep section, align the
  // new panel before painting instead of scrolling through its content.
  const animated=delta>0&&!reducedMotion;
  if(Platform.OS==="web")scrollProfileWeb(profileScroll.current,tabOffset,animated);
  else profileScroll.current.scrollTo({y:tabOffset,animated});
 },[selection,tabOffset,pin,reducedMotion]);

 const selectSection=useCallback((section:ProfileSection)=>{
  setSelection(current=>current.section===section?current:{section,align:true});
 },[]);
 const setSection=useCallback((section:ProfileSection)=>{
  setSelection(current=>current.section===section?current:{section,align:false});
 },[]);
 const onScrollBeginDrag=useCallback(()=>{aligningTo.current=null;},[]);

 return {section:selection.section,selectSection,setSection,profileScroll,profileScrollY,scrollY,tabOffset,setTabOffset,pin,androidSticky,heroStyle,tabsStyle,onProfileScroll,onScrollBeginDrag};
}

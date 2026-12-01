import {useCallback,useLayoutEffect,useMemo,useRef,useState} from "react";
import {Animated,Platform,type NativeScrollEvent,type NativeSyntheticEvent,type ScrollView} from "react-native";
import {useReducedMotion} from "react-native-reanimated";
import type {ProfileSection} from "../components/ProfileSharedSections";
import {scrollProfileWeb} from "../lib/profile-section-scroll";

const ALIGN_TOLERANCE=2;

/** Keep the on-screen section and one scroll intent tied to the same committed selection. */
export function useProfileSectionNavigation(){
 const [selection,setSelection]=useState<{section:ProfileSection;align:boolean}>({section:"grid",align:false});
 const profileScroll=useRef<ScrollView|null>(null);
 const profileScrollY=useRef(new Animated.Value(0)).current;
 const [tabOffset,setTabOffset]=useState(0);
 const [tabsPinned,setTabsPinned]=useState(false);
 const lastY=useRef(0),pinnedRef=useRef(false);
 const aligningTo=useRef<number|null>(null);
 const handledSelection=useRef<typeof selection|null>(null);
 const reducedMotion=useReducedMotion();

 const updatePinned=useCallback((y:number,offset:number)=>{
  const pinned=offset>0&&y>=offset-ALIGN_TOLERANCE;
  if(pinnedRef.current===pinned)return;
  pinnedRef.current=pinned;
  setTabsPinned(pinned);
 },[]);
 const onProfileScroll=useMemo(()=>Animated.event([{nativeEvent:{contentOffset:{y:profileScrollY}}}],{
  useNativeDriver:true,
  listener:(event:NativeSyntheticEvent<NativeScrollEvent>)=>{
   const y=event.nativeEvent.contentOffset.y;
   const target=aligningTo.current;
   if(target!==null){
    const distance=Math.abs(y-target);
    if(distance<=ALIGN_TOLERANCE||distance>Math.abs(lastY.current-target)+ALIGN_TOLERANCE)aligningTo.current=null;
   }
   lastY.current=y;
   updatePinned(y,tabOffset);
  },
 }),[profileScrollY,tabOffset,updatePinned]);

 useLayoutEffect(()=>{
  updatePinned(lastY.current,tabOffset);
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
 },[selection,tabOffset,updatePinned,reducedMotion]);

 const selectSection=useCallback((section:ProfileSection)=>{
  setSelection(current=>current.section===section?current:{section,align:true});
 },[]);
 const setSection=useCallback((section:ProfileSection)=>{
  setSelection(current=>current.section===section?current:{section,align:false});
 },[]);
 const onScrollBeginDrag=useCallback(()=>{aligningTo.current=null;},[]);

 return {section:selection.section,selectSection,setSection,profileScroll,profileScrollY,tabOffset,setTabOffset,tabsPinned,onProfileScroll,onScrollBeginDrag};
}

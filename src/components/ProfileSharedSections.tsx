import {Ionicons} from "@expo/vector-icons";
import Svg,{Path} from "react-native-svg";
import {Animated,Image,Linking,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,useSyncExternalStore} from "react";
import {BottomSheet} from "./social-ui";
import {languageProgress} from "../lib/profile-progress";
import {profileProgressColors} from "../theme/profile-progress";
import Reanimated,{useAnimatedStyle,useReducedMotion,useSharedValue,withTiming} from "react-native-reanimated";
import type {ReactNode,ComponentProps,Ref} from "react";
import {ProfileFollowCounts,type ProfileContactsHandle} from "./ProfileFollowCounts";
import type {OwnCounts} from "../lib/own-profile-memory";
import {MediaThumbnail} from "./MediaThumbnail";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL,PROFILE_SEGMENTED,PROFILE_CONTROL_RHYTHM} from "../theme/control-metrics";
import {jcardProfileScale,jcardSurfaceMetrics} from "../theme/jcard";
import {sectionSatinGeometry,sectionSatinPath} from "../theme/navigation-fade";
import {jcardAvailability,type BusinessCardData,type CardData} from "../lib/jcard";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {LanguageRing, languageLabel} from "./LanguageRing";
import {ProfileBusinessReviews} from "./ProfileBusinessReviews";
import {BusinessAwards} from "./JobinCard";
import {readBusinessExcellence} from "../lib/jcard-cloud";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {useFocusEffect} from "expo-router";
import {loadVisiblePersonalContactDetails,type PersonalContactDetails} from "../lib/jcard-contact";
import {personalProfileContactRows} from "../lib/jcard-profile-contacts";
import type {ProfilePin} from "../lib/profile-section-scroll";

export type ProfileSection="grid"|"jcards"|"cv"|"videos"|"live";
const tabs=[
 {id:"cv",label:"Acerca de"},
 {id:"grid",label:"Todo"},
 {id:"live",label:"En vivo"},
 {id:"videos",label:"Videos"},
 {id:"jcards",label:"JCards"}
] as const;
const visitorTabs=tabs.filter(tab=>tab.id!=="jcards");
type TabLayout={x:number;width:number};
const unpinned:ProfilePin={getSnapshot:()=>false,subscribe:()=>()=>{}};

/** The header starts at the screen edge, while the pinned menu clears the status bar. */
export function ProfileSectionTopInset({height,pin}:{height:number;pin:ProfilePin}){
 const pinned=useSyncExternalStore(pin.subscribe,pin.getSnapshot,pin.getSnapshot);
 const {theme}=useTheme();
 return <View pointerEvents="none" style={{height,backgroundColor:pinned?jobeenTokens(theme).bg:undefined}}/>;
}

function ProfileSectionTrack({pin=unpinned}:{pin?:ProfilePin}){
 const pinned=useSyncExternalStore(pin.subscribe,pin.getSnapshot,pin.getSnapshot);
 const {theme}=useTheme(),jt=jobeenTokens(theme);
 return <View pointerEvents="none" accessible={false} style={{position:"absolute",left:0,right:0,top:PROFILE_SEGMENTED.trackInset,bottom:PROFILE_SEGMENTED.trackInset,backgroundColor:jt.surface,borderColor:jt.line,borderWidth:1,borderRadius:PROFILE_SEGMENTED.radius,shadowColor:jt.floatingCardShadow,shadowOffset:{width:0,height:pinned?2:1},shadowOpacity:theme==="light"?.08:.16,shadowRadius:3,elevation:pinned?2:1}}/>;
}

/** Opaque full-width accordion sheet with one elevated, moving selection capsule. */
export function ProfileSectionTabs({section,onSelect,pin,showPrivateJCards=false}:{section:ProfileSection;onSelect:(section:ProfileSection)=>void;pin?:ProfilePin;showPrivateJCards?:boolean}){
 const {theme}=useTheme();const jt=jobeenTokens(theme);
 const {width,fontScale}=useWindowDimensions();const reducedMotion=useReducedMotion();
 const {type:JOBEEN_TYPE,lineHeight:JOBEEN_LINE_HEIGHT,adaptive}=useRoyalHiveTypography();
 const [viewportWidth,setViewportWidth]=useState(width);
 const [envelope,setEnvelope]=useState<{width:number;height:number}>({width,height:PROFILE_CONTROL_RHYTHM.sectionTouchHeight});
 const compact=width<380;
 const tabPadding=compact?3:7;
 const scroller=useRef<ScrollView|null>(null);
 const [layouts,setLayouts]=useState<Partial<Record<ProfileSection,TabLayout>>>({});
 const visibleTabs=showPrivateJCards?tabs:visitorTabs;
 const ready=visibleTabs.every(tab=>(layouts[tab.id]?.width??0)>0);
 const layout=layouts[section];
 const x=layout?.x??0,pillWidth=layout?.width??0;
 const pill=useSharedValue<TabLayout>({x:0,width:0});
 const hasPlacedPill=useRef(false);
 const active=jt.ink,activeInk=jt.surface;
 const pillMotion=useAnimatedStyle(()=>({width:pill.value.width,transform:[{translateX:pill.value.x}]}));
 const labelMotion=useAnimatedStyle(()=>({transform:[{translateX:-pill.value.x}]}));
 useLayoutEffect(()=>{
  if(!ready||!pillWidth)return;
  const target={x,width:pillWidth};
  pill.value=hasPlacedPill.current&&!reducedMotion?withTiming(target,{duration:230}):target;
  hasPlacedPill.current=true;
 },[ready,x,pillWidth,pill,reducedMotion]);
 const right=Math.max(0,...visibleTabs.map(tab=>{const item=layouts[tab.id];return item?item.x+item.width:0;}));
 const maxScroll=Math.max(0,right+PROFILE_SEGMENTED.horizontalInset-viewportWidth);
 const scrollTarget=ready&&pillWidth>0&&maxScroll>0?Math.min(maxScroll,Math.max(0,x+pillWidth/2-viewportWidth/2)):null;
 useEffect(()=>{
  if(scrollTarget!==null)scroller.current?.scrollTo({x:scrollTarget,animated:!reducedMotion});
 },[scrollTarget,reducedMotion]);
 const labelStyle={fontSize:adaptive?JOBEEN_TYPE.segmented:compact&&fontScale<=1.15?JOBEEN_TYPE.input-2:JOBEEN_TYPE.input-1,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.segmented}:{}),textAlign:"center" as const};
 return <View onLayout={e=>{const {width,height}=e.nativeEvent.layout;setEnvelope(old=>old.width===width&&old.height===height?old:{width,height});}} style={{width:"100%",zIndex:5,paddingHorizontal:compact?5:10,paddingTop:PROFILE_SEGMENTED.outerVerticalPadding,paddingBottom:PROFILE_SEGMENTED.outerVerticalPadding}}>
  <View pointerEvents="none" accessible={false} testID="profile-section-envelope" style={{position:"absolute",...sectionSatinGeometry(compact?5:10,PROFILE_SEGMENTED.trackInset)}}>
   <Svg width="100%" height="100%" viewBox={`0 ${sectionSatinGeometry(compact?5:10,PROFILE_SEGMENTED.trackInset).top} ${Math.max(1,envelope.width)} ${Math.max(1,envelope.height-sectionSatinGeometry(compact?5:10,PROFILE_SEGMENTED.trackInset).top)}`} preserveAspectRatio="none" accessible={false}><Path d={sectionSatinPath(envelope.width,envelope.height,compact?5:10,PROFILE_SEGMENTED.trackInset)} fill={jt.bg}/></Svg>
  </View>
  <View style={{position:"relative"}}>
   <ProfileSectionTrack pin={pin}/>
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always"
    onLayout={event=>{const next=Math.round(event.nativeEvent.layout.width);setViewportWidth(current=>current===next?current:next);}} ref={scroller} contentContainerStyle={{flexGrow:1,alignItems:"stretch",paddingHorizontal:PROFILE_SEGMENTED.horizontalInset}}>
    {visibleTabs.map(tab=>{
     const selected=section===tab.id;
     const initialSelected=!ready&&selected;
     return <Pressable key={tab.id} accessibilityRole="tab" accessibilityLabel={tab.label}
       accessibilityState={{selected}} aria-selected={selected} onPress={()=>onSelect(tab.id)}
       onLayout={event=>{const x=Math.round(event.nativeEvent.layout.x),width=Math.round(event.nativeEvent.layout.width);setLayouts(current=>current[tab.id]?.x===x&&current[tab.id]?.width===width?current:{...current,[tab.id]:{x,width}});}}
       style={{minHeight:PROFILE_CONTROL_RHYTHM.sectionTouchHeight,minWidth:JOBEEN_CONTROL.touchTarget,flexGrow:1,flexShrink:0,
        paddingHorizontal:tabPadding,paddingVertical:PROFILE_SEGMENTED.textPadding,alignItems:"center",justifyContent:"center",borderRadius:PROFILE_SEGMENTED.radius}}>
      {initialSelected&&<View pointerEvents="none" accessible={false} testID="profile-section-capsule" style={{position:"absolute",left:0,right:0,top:PROFILE_SEGMENTED.pillInset,bottom:PROFILE_SEGMENTED.pillInset,borderRadius:PROFILE_SEGMENTED.radius,backgroundColor:active}}/>}
      <View style={{position:"relative"}}>
       {/* Reserve the selected weight's footprint for every label. */}
       <Text accessible={false} importantForAccessibility="no-hide-descendants" style={[labelStyle,{fontWeight:"600",opacity:0}]}>{tab.label}</Text>
       <Text accessible={false} style={[labelStyle,{position:"absolute",left:0,right:0,top:0,fontWeight:adaptive&&!initialSelected?"500":"600",color:initialSelected?activeInk:jt.ink}]}>{tab.label}</Text>
      </View>
     </Pressable>;
    })}
    {ready&&<Reanimated.View testID="profile-section-capsule" pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" aria-hidden
     style={[{position:"absolute",top:PROFILE_SEGMENTED.pillInset,bottom:PROFILE_SEGMENTED.pillInset,left:0,zIndex:1,overflow:"hidden",borderRadius:PROFILE_SEGMENTED.radius,backgroundColor:active},pillMotion]}>
     {/* Counter-translate the labels so the moving capsule clips their contrast at its exact edge. */}
     <Reanimated.View testID="profile-section-active-labels" style={[{position:"absolute",top:0,bottom:0,left:0,width:right},labelMotion]}>
      {visibleTabs.map(tab=>{
       const item=layouts[tab.id];
       if(!item)return null;
       return <View key={tab.id} style={{position:"absolute",left:item.x,width:item.width,top:0,bottom:0,paddingHorizontal:tabPadding,justifyContent:"center"}}>
        <Text style={[labelStyle,{fontWeight:"600",color:activeInk}]}>{tab.label}</Text>
       </View>;
      })}
     </Reanimated.View>
    </Reanimated.View>}
   </ScrollView>
  </View>
 </View>;
}


export type ProfileAboutSide="personal"|"business";

/** Controlled selector: the profile uses the same authorized side for About and the rotating JCard. */
export function ProfileAboutSelector({side,onSelect,personalAvailable=true,businessAvailable=true}:{side:ProfileAboutSide;onSelect:(side:ProfileAboutSide)=>void;personalAvailable?:boolean;businessAvailable?:boolean}){
 const {theme}=useTheme(),jt=jobeenTokens(theme),reducedMotion=useReducedMotion();
 const {type:JOBEEN_TYPE,lineHeight:JOBEEN_LINE_HEIGHT,adaptive}=useRoyalHiveTypography();
 const [width,setWidth]=useState(0);
 const position=useRef(new Animated.Value(side==="business"?1:0)).current;
 const destination=side==="business"?1:0;
 useEffect(()=>{
  if(reducedMotion||!width){position.setValue(destination);return;}
  const transition=Animated.timing(position,{toValue:destination,duration:180,useNativeDriver:true});
  transition.start();return()=>transition.stop();
 },[destination,position,reducedMotion,width]);
 if(!personalAvailable||!businessAvailable)return null;
 const half=Math.max(0,(width-2*PROFILE_SEGMENTED.horizontalInset)/2);
 return <View accessibilityRole="tablist" onLayout={event=>setWidth(event.nativeEvent.layout.width)}
  style={{position:"relative",flexDirection:"row",alignItems:"stretch",marginBottom:PROFILE_CONTROL_RHYTHM.aboutAfter,paddingHorizontal:PROFILE_SEGMENTED.horizontalInset,minHeight:PROFILE_CONTROL_RHYTHM.aboutTouchHeight}}>
  <View pointerEvents="none" accessible={false} style={{position:"absolute",left:0,right:0,top:PROFILE_CONTROL_RHYTHM.aboutTrackInset,bottom:PROFILE_CONTROL_RHYTHM.aboutTrackInset,borderRadius:PROFILE_SEGMENTED.radius,backgroundColor:jt.surface,borderWidth:1,borderColor:jt.line}}/>
  {half>0&&<Animated.View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants"
   style={{position:"absolute",left:PROFILE_SEGMENTED.horizontalInset,top:PROFILE_CONTROL_RHYTHM.aboutPillInset,bottom:PROFILE_CONTROL_RHYTHM.aboutPillInset,width:half,borderRadius:PROFILE_SEGMENTED.radius,backgroundColor:jt.ink,transform:[{translateX:position.interpolate({inputRange:[0,1],outputRange:[0,half]})}]}}/>}
  {(["personal","business"] as const).map(option=><Pressable key={option} accessibilityRole="tab" accessibilityState={{selected:side===option}} aria-selected={side===option}
   accessibilityLabel={option==="personal"?"Personal":"Negocio"} onPress={()=>onSelect(option)} style={{flex:1,minWidth:JOBEEN_CONTROL.touchTarget,minHeight:PROFILE_CONTROL_RHYTHM.aboutTouchHeight,paddingHorizontal:4,paddingVertical:PROFILE_SEGMENTED.textPadding,alignItems:"center",justifyContent:"center",borderRadius:PROFILE_SEGMENTED.radius}}>
   {half===0&&side===option&&<View pointerEvents="none" accessible={false} style={{position:"absolute",left:0,right:0,top:PROFILE_CONTROL_RHYTHM.aboutPillInset,bottom:PROFILE_CONTROL_RHYTHM.aboutPillInset,borderRadius:PROFILE_SEGMENTED.radius,backgroundColor:jt.ink}}/>}
   <Text numberOfLines={adaptive?undefined:1} adjustsFontSizeToFit={!adaptive} minimumFontScale={0.85} style={{fontSize:adaptive?JOBEEN_TYPE.segmented:JOBEEN_TYPE.input,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.segmented}:{}),fontWeight:adaptive?(side===option?"600":"500"):(side===option?"700":"600"),color:side===option?jt.surface:jt.ink,textAlign:"center",maxWidth:"100%"}}>{option==="personal"?"Personal":"Negocio"}</Text>
  </Pressable>)}
 </View>;
}

/** Only manually published contact fields; no private profile or auth fallback. */
export function ProfilePersonalContact({target,scope}:{target:string;scope?:MessageScope|null}){
 const {theme}=useTheme(),jt=jobeenTokens(theme);
 const {type:JOBEEN_TYPE,lineHeight:JOBEEN_LINE_HEIGHT,adaptive}=useRoyalHiveTypography();
 const [loaded,setLoaded]=useState<{target:string;scope:MessageScope;details:PersonalContactDetails}|null>(null);
 useFocusEffect(useCallback(()=>{
  let active=true;setLoaded(null);
  if(!target||!scope)return()=>{active=false;};
  void(async()=>{try{
   const origin=await captureMessageScope(scope);if(!active)return;
   const details=await loadVisiblePersonalContactDetails(target,origin);
   await assertMessageScope(origin);
   if(active)setLoaded({target,scope:origin,details});
  }catch{/* Fail closed; do not substitute private contact information. */}})();
  return()=>{active=false;setLoaded(null);};
 },[target,scope?.owner,scope?.session]));
 const current=loaded&&loaded.target===target&&loaded.scope.owner===scope?.owner&&loaded.scope.session===scope?.session?loaded.details:null;
 const rows=current?personalProfileContactRows(current):[];
 if(!rows.length)return null;
 return <View style={{gap:6,padding:14,borderWidth:1,borderColor:jt.line,borderRadius:14,backgroundColor:jt.surface}}>
  <Text accessibilityRole="header" style={{fontSize:adaptive?JOBEEN_TYPE.sectionTitle:JOBEEN_TYPE.input,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.sectionTitle}:{}),fontWeight:adaptive?"600":"700",color:jt.ink}}>Información personal</Text>
  {rows.map(row=><Pressable key={row.key} accessibilityRole={row.uri?"link":undefined} accessibilityLabel={row.label+": "+row.value}
   disabled={!row.uri} onPress={()=>{if(row.uri)void Linking.openURL(row.uri).catch(()=>{});}}
   style={{flexDirection:"row",alignItems:"center",gap:10,minHeight:JOBEEN_CONTROL.touchTarget,paddingVertical:5}}>
   <Ionicons name={row.kind==="email"?"mail-outline":"call-outline"} size={21} color={jt.ink}/>
   <View style={{flex:1,minWidth:0,gap:2}}>
    <Text style={{color:jt.ink2,fontSize:adaptive?JOBEEN_TYPE.micro:11}}>{row.label}</Text>
    <Text selectable={!row.uri} style={{color:jt.ink,fontSize:JOBEEN_TYPE.body,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.body}:{})}}>{row.value}</Text>
   </View>
  </Pressable>)}
 </View>;
}

export function ProfilePersonalAvailability({status}:{status:CardData["status"]}){
 const {theme}=useTheme(),jt=jobeenTokens(theme);
 const {type,lineHeight}=useRoyalHiveTypography();
 const [open,setOpen]=useState(false);
 const availability=jcardAvailability(status);
 const close=()=>setOpen(false);
 return <View style={{paddingHorizontal:14,borderWidth:1,borderColor:jt.line,borderRadius:14,backgroundColor:jt.surface}}>
  <Pressable accessibilityRole="button" accessibilityLabel={availability.label+". Información sobre disponibilidad"}
   onPress={()=>setOpen(true)} style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:8,paddingVertical:6}}>
   <View style={{width:6,height:6,borderRadius:3,backgroundColor:availability.working?jt.ink2:jt.okDot}}/>
   <Text style={{fontSize:type.body,lineHeight:lineHeight.body,color:jt.ink,flex:1}}>{availability.label}</Text>
   <Ionicons name="information-circle-outline" size={18} color={jt.ink2}/>
  </Pressable>
  <JobeenNoticeDialog visible={open} title={availability.title} description={availability.description}
   confirmLabel="Entendido" singleAction onConfirm={close} onCancel={close}/>
 </View>;
}

export function ProfilePersonalLanguages({languages,own=false}:{languages:CardData["languages"];own?:boolean}){
 const {theme}=useTheme(),jt=jobeenTokens(theme);
 const {type:JOBEEN_TYPE,lineHeight:JOBEEN_LINE_HEIGHT,adaptive}=useRoyalHiveTypography();
 const [learning,setLearning]=useState<string|null>(null);
 const current=own?languages.find(l=>l.name===learning&&languageProgress(l.fluency)<100):undefined;
 if(!languages.length)return null;
 const {gold,blue}=profileProgressColors(theme);
 return <View style={{gap:12,padding:14,borderWidth:1,borderColor:jt.line,borderRadius:14,backgroundColor:jt.surface}}>
  <Text accessibilityRole="header" style={{fontSize:JOBEEN_TYPE.sectionTitle,lineHeight:JOBEEN_LINE_HEIGHT.sectionTitle,fontWeight:adaptive?"600":"700",color:jt.ink}}>Idiomas</Text>
  {languages.map(({name,fluency},index)=>{
   const percent=languageProgress(fluency),complete=percent===100,fill=complete?gold:blue;
   return <View key={name+index} style={{flexDirection:"row",alignItems:"flex-start",gap:9,minHeight:JOBEEN_CONTROL.touchTarget}}>
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
     <LanguageRing name={name} value={percent} color={jt.ink} track={jt.line} size={32} accentColor={complete?gold:blue}/>
    </View>
    <View style={{flex:1,minWidth:0,gap:6}}>
     <View style={{flexDirection:"row",alignItems:"center",gap:6}}>
      <Text style={{flex:1,minWidth:0,fontSize:JOBEEN_TYPE.body,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.body}:{}),fontWeight:"600",color:jt.ink}}>{name}</Text>
      {complete&&<Ionicons name="ribbon-outline" size={17} color={gold} accessibilityLabel="Nivel declarado completo"/>}
      <Text style={{fontWeight:adaptive?"600":"700",color:jt.ink,fontSize:JOBEEN_TYPE.body}}>{percent}%</Text>
     </View>
     <View accessible accessibilityRole="progressbar" accessibilityLabel={name+", dominio declarado"} accessibilityValue={{min:0,max:100,now:percent}} style={{height:8,borderRadius:8,overflow:"hidden",backgroundColor:jt.line}}>
      <View style={{height:"100%",width:`${percent}%`,backgroundColor:fill,borderRadius:8}}/>
     </View>
     <Text style={{fontSize:JOBEEN_TYPE.caption,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.caption}:{}),color:jt.ink2}}>{languageLabel(percent)} · Nivel declarado</Text>
     {own&&!complete&&<Pressable accessibilityRole="button" accessibilityLabel={"Seguir avanzando en "+name} onPress={()=>setLearning(name)} style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",justifyContent:"flex-end",gap:4}}>
      <Text style={{fontSize:adaptive?JOBEEN_TYPE.action:JOBEEN_TYPE.secondary,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.action}:{}),fontWeight:adaptive?"500":"600",color:blue}}>Seguir avanzando</Text><Ionicons name="arrow-forward" size={16} color={blue}/>
     </Pressable>}
    </View>
   </View>;
  })}
  <BottomSheet visible={!!current} title={current?"Seguir avanzando · "+current.name:"Seguir avanzando"} onClose={()=>setLearning(null)}>
   {!!current&&<View style={{gap:12}}>
    <Text style={{color:jt.ink,fontWeight:"600"}}>Tu nivel declarado: {languageProgress(current.fluency)}%</Text>
    <Text style={{color:jt.ink2}}>Practica comprensión, conversación, lectura y vocabulario de tu profesión. Actualiza tu nivel en Mi perfil cuando hayas mejorado; completar la barra no acredita un certificado.</Text>
    <Text style={{color:jt.ink2}}>Los cursos de idiomas de JAcademy todavía no están disponibles.</Text>
   </View>}
  </BottomSheet>
 </View>;
}

/** Business fields come from the authorized face. Review aggregates load only here. */
export function ProfileBusinessAbout({business,onEdit,target,scope}:{business?:BusinessCardData|null;onEdit?:()=>void;target?:string;scope?:MessageScope|null}){
 const {theme}=useTheme(),jt=jobeenTokens(theme);
 const {type:JOBEEN_TYPE,lineHeight:JOBEEN_LINE_HEIGHT,adaptive}=useRoyalHiveTypography();
 const [awardState,setAwardState]=useState<{target:string;scope:MessageScope;data:Awaited<ReturnType<typeof readBusinessExcellence>>}|null>(null);
 const [awardLoading,setAwardLoading]=useState(false);
 useFocusEffect(useCallback(()=>{
  let active=true;setAwardState(null);setAwardLoading(false);
  if(!target||!scope||!business?.name.trim())return()=>{active=false;};
  setAwardLoading(true);
  void(async()=>{try{
   const origin=await captureMessageScope(scope);if(!active)return;
   const data=await readBusinessExcellence(target,origin);await assertMessageScope(origin);
   if(active)setAwardState({target,scope:origin,data});
  }catch{/* Unavailable must not become zero medals. */}finally{if(active)setAwardLoading(false);}})();
  return()=>{active=false;setAwardState(null);setAwardLoading(false);};
 },[target,scope?.owner,scope?.session,business?.name]));
 const aggregate=awardState&&awardState.target===target&&awardState.scope.owner===scope?.owner&&awardState.scope.session===scope?.session?awardState.data:null;
 const services=business?.services?.map(service=>service.trim()).filter(Boolean)??[];
 return <View style={{gap:12,padding:14,borderWidth:1,borderColor:jt.line,borderRadius:14,backgroundColor:jt.surface}}>
  {!!business?.name.trim()&&<Text style={{fontWeight:adaptive?"600":"700",fontSize:adaptive?JOBEEN_TYPE.sectionTitle:JOBEEN_TYPE.input,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.sectionTitle}:{}),color:jt.ink}}>{business.name}</Text>}
  {!!business?.category?.trim()&&<Text style={{color:jt.ink2,fontSize:JOBEEN_TYPE.body,...(adaptive?{lineHeight:JOBEEN_LINE_HEIGHT.body}:{})}}>{business.category}</Text>}
  {services.length>0&&<View style={{gap:6}}><Text style={{color:jt.ink,fontWeight:adaptive?"600":"700",...(adaptive?{fontSize:JOBEEN_TYPE.sectionTitle,lineHeight:JOBEEN_LINE_HEIGHT.sectionTitle}:{})}}>Servicios</Text><View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
   {services.map((service,index)=><View key={index} style={{maxWidth:"100%",paddingHorizontal:10,paddingVertical:7,borderRadius:14,borderWidth:1,borderColor:jt.line}}><Text style={{color:jt.ink,...(adaptive?{fontSize:JOBEEN_TYPE.body,lineHeight:JOBEEN_LINE_HEIGHT.body}:{})}}>{service}</Text></View>)}
  </View></View>}
  {!business?.name.trim()&&!services.length&&<Text style={{color:jt.ink2}}>Información del negocio no disponible.</Text>}
  {!!business?.name.trim()&&target&&scope&&<ProfileBusinessReviews key={target+":"+scope.owner+":"+scope.session}
   target={target} scope={scope} rating={business.rating} count={business.reviewCount}/>}
  {!!business?.name.trim()&&<View style={{gap:8}}><Text style={{color:jt.ink,fontWeight:adaptive?"600":"700",...(adaptive?{fontSize:JOBEEN_TYPE.sectionTitle,lineHeight:JOBEEN_LINE_HEIGHT.sectionTitle}:{})}}>Sellos del negocio</Text>{awardLoading?<Text accessibilityLiveRegion="polite" style={{color:jt.ink2}}>Cargando sellos…</Text>:<BusinessAwards theme={theme} standalone business={aggregate?{...business,...aggregate,reviewCount:aggregate.excellenceReviewCount}:undefined}/>}</View>}
  {onEdit&&<Pressable accessibilityRole="button" onPress={onEdit} style={{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center",alignItems:"center",borderRadius:JOBEEN_CONTROL.buttonRadius,borderWidth:1,borderColor:jt.outline}}><Text style={{color:jt.ink,fontWeight:adaptive?"500":"700",...(adaptive?{fontSize:JOBEEN_TYPE.action,lineHeight:JOBEEN_LINE_HEIGHT.action}:{})}}>Editar negocio</Text></Pressable>}
 </View>;
}

export type ProfileTile={id:string;title:string;thumbnail?:string|null;views?:number|null;onPress?:()=>void;kind?:"photos"|"video"|"live"|"text";photoCount?:number;onOptions?:()=>void};
export function ProfileMediaGrid({items,emptyMessage}:{items:ProfileTile[];emptyMessage?:string}){
 const {theme}=useTheme();const jt=jobeenTokens(theme);
 return <View style={{position:"relative",flexDirection:"row",flexWrap:"wrap"}}>
  {items.map((item,index)=>{
   const typeIcon:ComponentProps<typeof Ionicons>["name"]|null=item.kind==="photos"?(item.photoCount??0)>1?"copy-outline":"image-outline":
    item.kind==="video"?"play-outline":item.kind==="live"?"radio-outline":item.kind==="text"?"document-text-outline":null;
   return <Pressable key={item.id} disabled={!item.onPress} accessibilityRole={item.onPress?"button":undefined}
     accessibilityLabel={item.title+(item.kind?" · "+item.kind:"")} onPress={item.onPress} style={{width:"33.33%",padding:1.5}}>
    <View style={{aspectRatio:0.82,borderRadius:7,overflow:"hidden",backgroundColor:[jt.videoTile1,jt.videoTile2,jt.videoTile3][index%3]}}>
     {item.kind==="text"?<View style={{flex:1,justifyContent:"center",padding:8}}>
       <Text numberOfLines={5} style={{color:jt.ink,fontSize:11,fontWeight:"500"}}>{item.title}</Text>
      </View>:item.kind==="photos"&&item.thumbnail?
       <Image source={{uri:item.thumbnail}} resizeMode="cover" accessibilityLabel={item.title} style={{width:"100%",height:"100%"}}/>:
       item.thumbnail?<MediaThumbnail uri={item.thumbnail} label={item.title}/>:
       <View style={{flex:1,alignItems:"center",justifyContent:"center",padding:8,gap:5}}>
        <Ionicons name={typeIcon??"image-outline"} size={26} color={jt.ink2}/>
        <Text numberOfLines={3} style={{color:jt.ink2,fontSize:10,textAlign:"center"}}>{item.title}</Text>
       </View>}
     {!!typeIcon&&<View style={{position:"absolute",right:5,top:5,alignItems:"center",justifyContent:"center",width:27,height:27,borderRadius:8,backgroundColor:jt.videoViewsOverlay}}>
       <Ionicons name={typeIcon} size={17} color={jt.videoViewsText}/>
      </View>}
     {item.onOptions&&<Pressable accessibilityRole="button" accessibilityLabel={"Opciones de "+item.title}
       onPress={event=>{event.stopPropagation();item.onOptions?.();}} style={{position:"absolute",bottom:4,right:4,width:44,height:44,alignItems:"center",justifyContent:"center"}}>
       <View style={{width:32,height:32,borderRadius:16,backgroundColor:jt.videoViewsOverlay,alignItems:"center",justifyContent:"center"}}>
        <Ionicons name="ellipsis-horizontal" size={20} color={jt.videoViewsText}/>
       </View>
      </Pressable>}
     {typeof item.views==="number"&&<View style={{position:"absolute",bottom:6,left:6,flexDirection:"row",alignItems:"center",gap:4,backgroundColor:jt.videoViewsOverlay,paddingHorizontal:6,paddingVertical:3,borderRadius:6}}>
       <Ionicons name="play" size={12} color={jt.videoViewsText}/>
       <Text style={{fontSize:12,fontWeight:"700",color:jt.videoViewsText}}>{new Intl.NumberFormat("es",{notation:"compact",maximumFractionDigits:1}).format(item.views)}</Text>
      </View>}
    </View>
   </Pressable>;
  })}
  {!items.length&&!!emptyMessage&&<Text style={{color:jt.ink2,textAlign:"center",paddingVertical:24,width:"100%"}}>{emptyMessage}</Text>}
 </View>;
}

/** Hero moves out of view while ProfileSectionTabs remain pinned. */
export function ProfileIdentityHeader({card,actions,trust,profileUserId,contactsMenuRef,countsInCard=false,expectedScope,actionsInset=0,ownCounts,onOwnCountsChange}:{
 card:ReactNode;actions?:ReactNode;trust?:ReactNode;profileUserId?:string;contactsMenuRef?:Ref<ProfileContactsHandle>;countsInCard?:boolean;expectedScope?:MessageScope|null;actionsInset?:number;ownCounts?:OwnCounts;onOwnCountsChange?:(counts:OwnCounts,scope:MessageScope)=>void;
}){
 const {width}=useWindowDimensions();
 const scale=jcardProfileScale(width),inset=actionsInset*scale;
 return <View style={{gap:(actionsInset>0?PROFILE_CONTROL_RHYTHM.cardActionGap:PROFILE_CONTROL_RHYTHM.gap)*scale}}>
  {countsInCard&&profileUserId?<ProfileFollowCounts userId={profileUserId} contactsMenuRef={contactsMenuRef} expectedScope={expectedScope} ownCounts={ownCounts} onOwnCountsChange={onOwnCountsChange} countsInCard>{card}</ProfileFollowCounts>:<>{card}{!!profileUserId&&<ProfileFollowCounts userId={profileUserId} contactsMenuRef={contactsMenuRef}/>}</>}
  {actions&&actionsInset>0?<View style={{width:"100%",maxWidth:jcardSurfaceMetrics.maxWidth+2*inset,alignSelf:"center",paddingHorizontal:inset}}>{actions}</View>:actions}
  {trust}
 </View>;
}

/** Compatibility wrapper for non-sticky presentations. */
export function UserProfileContent({
 card,actions,trust,profileUserId,section,onSelect,children
}:{
 card:ReactNode;actions?:ReactNode;trust?:ReactNode;profileUserId?:string;
 section:ProfileSection;onSelect:(section:ProfileSection)=>void;children?:ReactNode;
}){
 return <View style={{gap:14}}>
  <ProfileIdentityHeader card={card} actions={actions} trust={trust} profileUserId={profileUserId}/>
  <ProfileSectionTabs section={section} onSelect={onSelect}/>
  {children}
 </View>;
}

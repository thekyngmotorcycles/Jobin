import {perforationSources} from "../theme/jcard-perforation-assets";
import {JCARD_MATERIAL_METRICS} from "../theme/jcard-material-finish";
import {JCardMaterialText,JCardMaterialMark,JCardTextFinish} from "./JCardMaterialDetails";
import {Ionicons} from "@expo/vector-icons";
import {CategoryGlyph} from "./CategoryGlyph";
import {WalletStack} from "./WalletStack";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {JobeenHoneycomb} from "./JobinCard";
import {jcardCategoryLabel} from "../lib/category-icons";
import {BusinessReviewSummary} from "./BusinessReviewSummary";
import type {JCardEngraving,JCardEngravingSide} from "../theme/jcard-engraving";
import {JCardPremiumTexture} from "./JCardPremiumTexture";
import {getPremiumBackground,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
import {router,useFocusEffect} from "expo-router";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {assertMessageScope,captureMessageScope,readMessageScope,type MessageScope} from "../lib/message-session";
import {ActivityIndicator,Alert,Animated,AppState,KeyboardAvoidingView,Linking,Modal,Platform,Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from "react-native";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens,jcardArtTokens} from "../theme/jobeen";
import {Avatar} from "./social-ui";
import {personalAvatarUrl} from "../lib/personal-jcard-photo";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import Reanimated,{LinearTransition,useReducedMotion} from "react-native-reanimated";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL,PROFILE_CONTROL_RHYTHM,profileActionSurface} from "../theme/control-metrics";
import {walletCategory,walletGroups,walletResults,walletPrivateGroups,walletUnifiedGroups,walletGroupStorage,walletSearchKey,walletDragItems,walletContactUri,walletCardKey,walletStackMetrics,walletStackWidth,mergeWalletProjection,walletMoveKeys,walletRanks,walletShortCategory,walletCategoryTileWidth,type WalletCatalogCategory,type WalletOrder} from "../lib/jcard-wallet";
import {WALLET_REFRESH_MS,WALLET_PREVIEW_TTL_MS,walletInactiveDays,WALLET_RETENTION_DAYS,WALLET_WARNING_DAYS} from "../lib/wallet-warm-policy";
import {loadWalletCatalog,listSavedJCards,warmWallet,readWalletPreview,patchWalletPreview,maintainWallet,removeSavedJCard,setSavedJCardFavorite,updateWalletDetails,recordWalletOpen,loadWalletOrderSnapshot,moveWalletCardTo,resolveWalletContactAction,type WalletOrderSnapshot,type SavedJCard} from "../lib/saved-jcards";

function WalletBackground({id,favorite,engraving,side}:{id:JCardPremiumBackgroundId;favorite:boolean;engraving?:JCardEngraving;side:JCardEngravingSide}){
 const [size,setSize]=useState({width:0,height:0});
 return <View pointerEvents="none" style={{position:"absolute",top:0,left:0,right:0,bottom:0}} onLayout={e=>{const {width,height}=e.nativeEvent.layout;setSize(p=>p.width===width&&p.height===height?p:{width,height});}}>{size.width>0&&size.height>0&&<JCardPremiumTexture id={id} {...size} priority={favorite?"high":"normal"} engraving={engraving} side={side}/>}</View>;
}

/** Placeholder geometry uses the actual stack metrics, with no identity data or gestures. */
function WalletSkeleton(){
 const {theme}=useTheme(),colors=jobeenTokens(theme);
 const {height,fontScale}=useWindowDimensions(),reduced=useReducedMotion();
 const {exposed,overlap}=walletStackMetrics(fontScale,height);
 const pulse=useRef(new Animated.Value(0.45)).current;
 useEffect(()=>{
  if(reduced)return;
  const animation=Animated.loop(Animated.sequence([
   Animated.timing(pulse,{toValue:0.85,duration:650,useNativeDriver:true,isInteraction:false}),
   Animated.timing(pulse,{toValue:0.45,duration:650,useNativeDriver:true,isInteraction:false})
  ]));
  animation.start();return()=>animation.stop();
 },[pulse,reduced]);
 return <View accessibilityLabel="Cargando JCards guardadas" accessibilityRole="progressbar" testID="wallet-loading-skeleton" pointerEvents="none">
  {[0,1,2].map(index=><View key={index} style={{alignSelf:"center",width:`${walletStackWidth(index,3)}%`,marginTop:index?-overlap:0,zIndex:index+1,borderRadius:JCARD_MATERIAL_METRICS.radius,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,overflow:"hidden",minHeight:index===2?76:exposed+overlap,padding:12}}>
   <Animated.View style={{flexDirection:"row",alignItems:"center",gap:10,opacity:pulse}}>
    <View style={{width:40,height:40,borderRadius:8,backgroundColor:colors.line}}/>
    <View style={{flex:1,gap:8}}><View style={{width:"48%",height:9,borderRadius:4,backgroundColor:colors.line}}/><View style={{width:"75%",height:12,borderRadius:6,backgroundColor:colors.line}}/></View>
   </Animated.View>
   {index===2&&<View style={{height:96,marginTop:12,borderTopWidth:1,borderColor:colors.line}}/>}
  </View>)}
 </View>;
}

/** Saved JCards point to visible public profiles, never to stale contact snapshots. */
export function SavedJCardsGallery({owner,expectedSession,scrollY,scrollTo,onDragging}:{owner:string;expectedSession:string;scrollY?:Animated.Value;scrollTo?:(y:number)=>void;onDragging?:(active:boolean)=>void}){
 const {theme,colors:themeColors}=useTheme();const colors=jobeenTokens(theme);
 const {type:ty,lineHeight:lh}=useRoyalHiveTypography();
 const {height,fontScale}=useWindowDimensions();const insets=useSafeAreaInsets();
 const [catalog,setCatalog]=useState<WalletCatalogCategory[]>([]);
 const [removal,setRemoval]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null);
 const [readNote,setReadNote]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null);
 const [category,setCategory]=useState("");const [order,setOrder]=useState<WalletOrder>("favorite");
 const [privateGroup,setPrivateGroup]=useState("");
 const [edit,setEdit]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null);
 const [note,setNote]=useState("");const [selectedGroups,setSelectedGroups]=useState<string[]>([]);const [newGroup,setNewGroup]=useState("");const [editError,setEditError]=useState("");
 const [sortOpen,setSortOpen]=useState(false);
 const [mode,setMode]=useState<"all"|"favorites"|"categories"|"groups">("all");
 const [searchOpen,setSearchOpen]=useState(false);
 const reducedMotion=useReducedMotion();
 const [checkingKey,setCheckingKey]=useState<string|null>(null);
 const selectionSeq=useRef(0);
 const [snapshot,setSnapshot]=useState<WalletOrderSnapshot|null>(null);
 const [selected,setSelected]=useState<string|null>(null);
 const [contact,setContact]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null),[actionError,setActionError]=useState("");
 const [viewport,setViewport]=useState(0);
 const [items,setItems]=useState<SavedJCard[]>([]);
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<"all"|"favorites">("all");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState("");
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0),activeRef=useRef(false),busyRef=useRef(false),refreshingRef=useRef(false);
 const [ready,setReady]=useState(false);
 const [previewUntil,setPreviewUntil]=useState(0),[retentionWarning,setRetentionWarning]=useState(0);
 const maintenanceAt=useRef(0);
 const initialCount=walletStackMetrics(fontScale,height).initialCount;
 const [renderLimit,setRenderLimit]=useState(initialCount);
 const listEnd=useRef<View|null>(null),lastMeasure=useRef(0),measurementPending=useRef(false);
 const refresh=useCallback(async(expected?:MessageScope,preserve=false)=>{
  if(refreshingRef.current)return;
  refreshingRef.current=true;
  const generation=++revision.current;
  const valid=()=>activeRef.current&&revision.current===generation;
  if(!preserve){setSelected(null);setRenderLimit(initialCount);}
  setLoading(true);setError("");
  try{
   const scope=await readMessageScope();
   const origin=expected??scopeRef.current;
   if(scope.owner!==owner||scope.session!==expectedSession||(origin&&(origin.owner!==scope.owner||origin.session!==scope.session)))throw Error("La cuenta cambió.");
   if(!valid())return;
   scopeRef.current=scope;
   const cached=await readWalletPreview(owner,scope);
   if(!valid())return;
   if(cached){setItems(old=>mergeWalletProjection(old,cached.items));setPreviewUntil(cached.verifiedAt+WALLET_PREVIEW_TTL_MS);setOrder(previous=>preserve?previous:cached.items.some(i=>i.manualRank!=null)?"manual":"favorite");setReady(true);setLoading(false);}
   else{setReady(false);setItems([]);setSelected(null);setContact(null);}
   const orderSnapshot=loadWalletOrderSnapshot(owner,scope).catch(()=>null);
   const catalogRequest=loadWalletCatalog(owner,scope).catch(()=>null);
   void catalogRequest.then(async official=>{try{await assertMessageScope(scope);if(valid()&&official)setCatalog(official);}catch{/* Scope changed. */}});
   await warmWallet(owner,scope);
   await assertMessageScope(scope);
   const verified=await readWalletPreview(owner,scope);
   if(valid()&&verified){setItems(old=>mergeWalletProjection(old,verified.items));setPreviewUntil(verified.verifiedAt+WALLET_PREVIEW_TTL_MS);setOrder(previous=>preserve?previous:verified.items.some(i=>i.manualRank!=null)?"manual":"favorite");setReady(true);}
   void orderSnapshot.then(async value=>{try{await assertMessageScope(scope);if(valid())setSnapshot(value);}catch{/* Session changed. */}});
   // Maintenance only after the owner opens Wallet; never from speculative prefetch.
   if(valid()&&Date.now()-maintenanceAt.current>=WALLET_REFRESH_MS){
    maintenanceAt.current=Date.now();
    void maintainWallet(owner,scope).then(async result=>{
     if(!result||!valid())return;
     setRetentionWarning(result.warning);
     if(result.removed){setReady(false);setItems([]);setPreviewUntil(0);setSelected(null);setContact(null);setReadNote(null);setRemoval(null);setLoading(true);await warmWallet(owner,scope,true);const verified=await readWalletPreview(owner,scope);if(valid()&&verified){setItems(old=>mergeWalletProjection(old,verified.items));setPreviewUntil(verified.verifiedAt+WALLET_PREVIEW_TTL_MS);setSnapshot(null);setReady(true);setLoading(false);}}
    }).catch(()=>{if(valid()){setLoading(false);setActionError("No se pudo comprobar la conservación de JCards. Vuelve a intentarlo.");}});
   }
  }catch(e){if(valid()){setItems([]);setReady(false);setPreviewUntil(0);setError("No pudimos verificar tus JCards. Vuelve a intentarlo.");}}
  finally{if(valid()){refreshingRef.current=false;setLoading(false);}}
 },[owner,expectedSession,initialCount]);
 useFocusEffect(useCallback(()=>{
  activeRef.current=true;void refresh();
  return()=>{activeRef.current=false;refreshingRef.current=false;revision.current++;selectionSeq.current++;setCheckingKey(null);scopeRef.current=null;setReady(false);setItems([]);setPreviewUntil(0);setSelected(null);setEdit(null);setNote("");setSelectedGroups([]);setNewGroup("");setReadNote(null);setRemoval(null);setCatalog([]);setEditError("");setSortOpen(false);setSnapshot(null);setContact(null);setActionError("");};
 },[refresh]));
 useEffect(()=>{const sub=AppState.addEventListener("change",state=>{if(!activeRef.current)return;if(state!=="active"){refreshingRef.current=false;revision.current++;selectionSeq.current++;setReady(false);setPreviewUntil(0);setSelected(null);setContact(null);setReadNote(null);setRemoval(null);return;}void refresh(scopeRef.current??undefined,true);});return()=>sub.remove();},[refresh]);
 useEffect(()=>{
  if(!ready||!previewUntil)return;
  const timer=setTimeout(()=>{if(activeRef.current){setReady(false);setItems([]);setSelected(null);setContact(null);setReadNote(null);setRemoval(null);if(!busyRef.current)void refresh(scopeRef.current??undefined,true);}},Math.max(0,previewUntil-Date.now()));
  const interval=setInterval(()=>{if(activeRef.current&&!refreshingRef.current&&!busyRef.current&&!checkingKey&&!edit&&!contact&&!readNote&&!removal&&!sortOpen)void refresh(scopeRef.current??undefined,true);},WALLET_REFRESH_MS);
  return()=>{clearTimeout(timer);clearInterval(interval);};
 },[ready,previewUntil,refresh,checkingKey,edit,contact,readNote,removal,sortOpen]);
 const groups=useMemo(()=>ready?walletGroups(items,catalog):[],[items,catalog,ready]);
 const privateGroups=useMemo(()=>ready?walletPrivateGroups(items):[],[items,ready]);
 const visible=useMemo(()=>{if(!ready)return [];const rows=walletResults(items,{query,category,filter,order,privateGroup,catalog});if(!query.trim()&&mode==="categories"&&!category)return rows.sort((a,b)=>walletCategory(a,catalog).label.localeCompare(walletCategory(b,catalog).label,"es"));if(!query.trim()&&mode==="groups"&&!privateGroup)return rows.sort((a,b)=>(walletUnifiedGroups(a)[0]??"").localeCompare(walletUnifiedGroups(b)[0]??"","es"));return rows;},[items,query,category,filter,order,privateGroup,catalog,ready,mode]);
 
 // Keep the existing parent profile ScrollView and its pinned tabs. Mount the
 // next batch only when its footer is near the window; no nested vertical list,
 // no eager download of the 250 saved portraits.
 useEffect(()=>{setRenderLimit(initialCount);setSelected(null);selectionSeq.current++;setCheckingKey(null);},[query,category,privateGroup,filter,mode,initialCount]);
 const maybeExpand=useCallback((force=false)=>{
  if(!activeRef.current||!ready||visible.length<=renderLimit||!listEnd.current||measurementPending.current)return;
  const now=Date.now();if(!force&&now-lastMeasure.current<120)return;
  lastMeasure.current=now;measurementPending.current=true;
  const generation=revision.current,node=listEnd.current;
  node.measureInWindow((_x,y,_w,h)=>{
   measurementPending.current=false;
   if(activeRef.current&&revision.current===generation&&listEnd.current===node&&h>0&&Number.isFinite(y)&&y<=height+240)setRenderLimit(n=>Math.min(visible.length,Math.max(n,renderLimit+initialCount)));
  });
 },[ready,visible.length,renderLimit,height,initialCount]);
 useEffect(()=>{
  if(!scrollY||!ready||visible.length<=renderLimit)return;
  const id=scrollY.addListener(()=>maybeExpand());
  return()=>scrollY.removeListener(id);
 },[scrollY,ready,visible.length,renderLimit,maybeExpand]);
 const validAction=(item:SavedJCard,scope:MessageScope)=>activeRef.current&&scopeRef.current===scope&&scope.owner===owner&&ready&&items.some(row=>row.targetId===item.targetId&&row.side===item.side);
 const mutate=async(item:SavedJCard,scope:MessageScope,operation:"favorite"|"remove")=>{
  if(busyRef.current||!validAction(item,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{
   await captureMessageScope(scope);
   if(!validAction(item,scope))return;
   if(operation==="favorite")await setSavedJCardFavorite(item.targetId,item.side,!item.favorite,owner,scope);
   else await removeSavedJCard(item.targetId,item.side,owner,scope);
   if(activeRef.current&&scopeRef.current===scope){await assertMessageScope(scope);setItems(old=>operation==="favorite"?old.map(row=>walletCardKey(row)===walletCardKey(item)?{...row,favorite:!item.favorite}:row):old.filter(row=>walletCardKey(row)!==walletCardKey(item)));if(operation==="remove"){setSelected(null);const next=await loadWalletOrderSnapshot(owner,scope);await assertMessageScope(scope);if(activeRef.current&&scopeRef.current===scope)setSnapshot(next);}}
  }catch(e){if(activeRef.current&&scopeRef.current===scope){setActionError(e instanceof Error?e.message:"No se pudo actualizar la tarjeta.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const changeFavorite=(item:SavedJCard)=>{const scope=scopeRef.current;if(scope)void mutate(item,scope,"favorite");};
 const confirmRemove=(item:SavedJCard)=>{
  const scope=scopeRef.current;if(!scope||!validAction(item,scope))return;
  setRemoval({item,scope,generation:revision.current});
 };
 const executeRemove=()=>{
  if(!removal||busyRef.current)return;
  setRemoval(null);
  if(removal.generation===revision.current&&validAction(removal.item,removal.scope))void mutate(removal.item,removal.scope,"remove");
 };
 const openCard=async(item:SavedJCard)=>{
  const scope=scopeRef.current,generation=revision.current;
  if(!scope||!item.available||!validAction(item,scope))return;
  if(busyRef.current)return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;const allowed=await recordWalletOpen(item,owner,scope);if(revision.current===generation&&validAction(item,scope)){if(allowed)router.push({pathname:"/jcard",params:{user:item.targetId,card:item.side}});else{const masked={...item,title:"JCard no disponible",subtitle:"Esta tarjeta ya no está disponible para visualizar.",available:false,avatarRef:undefined,backgroundId:undefined,engraving:undefined,businessReviews:undefined,professionCode:undefined,professionLabel:undefined,categoryCode:undefined,workStatus:undefined};patchWalletPreview(scope,item.targetId,item.side,()=>masked);setItems(old=>old.map(row=>walletCardKey(row)===walletCardKey(item)?masked:row));Alert.alert("JCard no disponible","Esta tarjeta ya no está disponible para visualizar.");}}}
  catch{if(activeRef.current&&scopeRef.current===scope){setActionError("No pudimos abrir la JCard. Vuelve a intentarlo.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const startEdit=(item:SavedJCard)=>{
  const scope=scopeRef.current;if(!scope||!validAction(item,scope)||busyRef.current)return;
  setNote(item.note??"");setSelectedGroups(walletUnifiedGroups(item));setNewGroup("");setEditError("");setEdit({item,scope,generation:revision.current});
 };
 const saveEdit=async()=>{
  if(!edit||busyRef.current||revision.current!==edit.generation||!validAction(edit.item,edit.scope))return;
  const {item,scope,generation}=edit;
  let details:{note:string;groups:string[];tags:string[]};
  try{if(newGroup.trim())throw Error("Agrega el grupo escrito o borra el campo antes de guardar.");details={note:note.trim(),...walletGroupStorage(selectedGroups)};if(details.note.length>500)throw Error("La nota admite hasta 500 caracteres.");}
  catch(e){setEditError(e instanceof Error?e.message:"Revisa los campos.");return;}
  busyRef.current=true;setBusy(item.targetId+item.side);setEditError("");
  try{
   await captureMessageScope(scope);
   if(revision.current!==generation||!validAction(item,scope))return;
   await updateWalletDetails(item,details,owner,scope);
   if(revision.current===generation&&validAction(item,scope)){setEdit(null);setNote("");setSelectedGroups([]);setNewGroup("");await assertMessageScope(scope);setItems(old=>old.map(row=>walletCardKey(row)===walletCardKey(item)?{...row,...details}:row));}
  }catch{if(revision.current===generation&&activeRef.current&&scopeRef.current===scope)setEditError("No se guardaron los cambios. Vuelve a intentarlo.");}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const manual=mode==="all"&&!query.trim()&&!category&&!privateGroup&&filter==="all";
 const dragItems=useMemo(()=>walletDragItems(items,snapshot),[items,snapshot]);
 const canDrag=!!dragItems&&manual&&!loading;
 const moveTo=async(item:SavedJCard,anchor:SavedJCard,after:boolean)=>{
  const scope=scopeRef.current,generation=revision.current;if(!scope||!snapshot||!canDrag||!dragItems||busyRef.current||!validAction(item,scope)||!validAction(anchor,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  const nextKeys=walletMoveKeys(snapshot.keys,walletCardKey(item),walletCardKey(anchor),after);
  setItems(old=>walletRanks(old,nextKeys));setOrder("manual");
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope)||!validAction(anchor,scope))return;await moveWalletCardTo(item,anchor,after,snapshot.version,owner,scope);const nextSnapshot=await loadWalletOrderSnapshot(owner,scope);await assertMessageScope(scope);if(revision.current===generation&&activeRef.current&&scopeRef.current===scope){if(!nextSnapshot)throw Error("Orden no confirmado");setSnapshot(nextSnapshot);setItems(old=>walletRanks(old,nextSnapshot.keys));}}
  catch{if(activeRef.current&&scopeRef.current===scope){await refresh(scope,true);if(activeRef.current&&scopeRef.current===scope)setActionError("El orden cambió o no pudo guardarse. Revisa la lista e inténtalo de nuevo.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const contactAction=async(kind:"message"|"phone"|"email")=>{
  if(!contact||busyRef.current||contact.generation!==revision.current||!validAction(contact.item,contact.scope))return;
  const {item,scope,generation}=contact;busyRef.current=true;setBusy(item.targetId+item.side);setActionError("");
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;const result=await resolveWalletContactAction(item,kind,owner,scope);if(revision.current!==generation||!validAction(item,scope))return;if(!result){setActionError("Esta acción no está disponible o el dato no es público.");return;}if(kind==="message"){setContact(null);router.push({pathname:"/message",params:{user:item.targetId,name:item.title}});return;}const uri=result.value&&walletContactUri(kind,result.value);if(!uri){setActionError("El dato público no tiene un formato válido.");return;}await Linking.openURL(uri);if(activeRef.current&&scopeRef.current===scope)setContact(null);}
  catch{if(activeRef.current&&scopeRef.current===scope)setActionError("No se pudo abrir el contacto. Vuelve a intentarlo.");}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const filterOptions=[{id:"all",label:"Todas",icon:"wallet-outline"},{id:"favorites",label:"Favoritas",icon:"star-outline"},{id:"categories",label:"Categorías",icon:"grid-outline"},{id:"groups",label:"Grupos",icon:"people-outline"}] as const;
  const selectMode=(next:typeof mode)=>{setMode(next);setFilter(next==="favorites"?"favorites":"all");setCategory("");setPrivateGroup("");setSortOpen(false);};
 const selectCard=async(item:SavedJCard)=>{
  const key=walletCardKey(item),scope=scopeRef.current,generation=revision.current;
  if(!scope||!validAction(item,scope)||busyRef.current)return;
  if(selected===key&&!checkingKey){if(item.available)void openCard(item);else setSelected(null);return;}
  setSelected(key);const request=++selectionSeq.current;setCheckingKey(key);
  try{const rows=await listSavedJCards(owner,scope,item);await assertMessageScope(scope);
   if(activeRef.current&&revision.current===generation&&selectionSeq.current===request&&scopeRef.current===scope){
    const current=rows.find(row=>walletCardKey(row)===key);
    patchWalletPreview(scope,item.targetId,item.side,()=>current??null);
    if(!current||!current.available)Alert.alert("JCard no disponible","Esta tarjeta ya no está disponible para visualizar.");
    setItems(old=>mergeWalletProjection(old,old.flatMap(row=>walletCardKey(row)===key?(current?[current]:[]):[row])));
   }
  }catch{if(activeRef.current&&revision.current===generation&&selectionSeq.current===request){setSelected(null);setActionError("No pudimos verificar esta JCard.");}}
  finally{if(activeRef.current&&selectionSeq.current===request)setCheckingKey(null);}
 };
 const chip=(label:string,selected:boolean,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected}} onPress={onPress}
  style={{position:"relative",minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,paddingHorizontal:12,paddingVertical:9,alignItems:"center",justifyContent:"center",borderRadius:PROFILE_CONTROL_RHYTHM.actionRadius}}>
  <View pointerEvents="none" accessible={false} style={profileActionSurface(selected?colors.ink:colors.surface,selected?undefined:colors.line)}/>
  <Text style={{fontSize:ty.segmented,lineHeight:lh.segmented,fontWeight:selected?"600":"500",color:selected?colors.surface:colors.ink,textAlign:"center"}}>{label}</Text>
 </Pressable>;
 const toggleGroup=(label:string)=>{
  setEditError("");setSelectedGroups(previous=>previous.some(x=>walletSearchKey(x)===walletSearchKey(label))?previous.filter(x=>walletSearchKey(x)!==walletSearchKey(label)):previous.length<16?[...previous,label]:previous);
 };
 const addGroup=()=>{
  const label=newGroup.trim();if(!label||busyRef.current||!edit||revision.current!==edit.generation||!validAction(edit.item,edit.scope))return;
  if(selectedGroups.some(x=>walletSearchKey(x)===walletSearchKey(label))){setNewGroup("");return;}
  if(selectedGroups.length>=16){setEditError("Hasta 16 grupos por tarjeta.");return;}
  setSelectedGroups(previous=>[...previous,label]);setNewGroup("");setEditError("");
 };
 const readFullNote=async(item:SavedJCard)=>{
  const scope=scopeRef.current,generation=revision.current;
  if(!scope||!validAction(item,scope))return;
  try{await captureMessageScope(scope);if(revision.current===generation&&validAction(item,scope))setReadNote({item,scope,generation});}
  catch{if(activeRef.current&&scopeRef.current===scope){setItems([]);setReady(false);setReadNote(null);setError("Vuelve a cargar tus JCards.");}}
 };
 const glyph=(category:ReturnType<typeof walletCategory>,size:number,color:string)=><CategoryGlyph icon={category.icon} motorcycle={category.motorcycle} size={size} color={color}/>;
 const groupChoices=walletUnifiedGroups({groups:[...selectedGroups,...privateGroups.map(g=>g.label)]});
 const modalMaxHeight=Math.max(160,height-insets.top-insets.bottom-32);
 const categoryTileWidth=walletCategoryTileWidth(viewport,fontScale);
 const renderHeader=(item:SavedJCard,expanded:boolean)=>{
  const category=walletCategory(item,catalog),available=item.available;
  const art=jcardArtTokens(theme);
  const chosen=available&&item.backgroundId&&item.backgroundId!=="original"?getPremiumBackground(item.backgroundId):null;
  const finish=available?item.backgroundId??"original":undefined;
  const headerFill=available?(chosen&&item.backgroundId&&perforationSources(item.backgroundId,item.engraving,item.side)?themeColors.transparent:chosen?.base??(item.side==="business"?art.biz:art.surface)):colors.surface;
  const headerInk=available?(chosen?.ink??art.ink):colors.ink,headerMuted=available?(chosen?.ink??(item.side==="business"?art.textSoft:art.ink2)):colors.ink2;
  const secondary=colors.ink2;
   const photo=expanded?60:40,{exposed:strip,overlap}=walletStackMetrics(fontScale,height);
  const avatar=available&&item.avatarRef?(item.side==="personal"?personalAvatarUrl(item.avatarRef):/^https:\/\//.test(item.avatarRef)?item.avatarRef:undefined):undefined;
  return <JCardTextFinish.Provider value={finish}><View style={{minHeight:expanded?76:strip+overlap,paddingHorizontal:12,paddingTop:expanded?12:4,paddingBottom:expanded?12:overlap+2,flexDirection:"row",alignItems:"center",gap:10,backgroundColor:headerFill,overflow:"hidden"}}>
    {chosen&&item.backgroundId?<WalletBackground id={item.backgroundId} favorite={item.favorite} engraving={item.engraving} side={item.side}/>:available&&theme==="light"&&<JobeenHoneycomb color={art.bizBorder} compact/>}
    {available?<Avatar key={avatar??item.targetId+item.side} uri={avatar} name={item.title} size={photo} height={photo} shape="portrait" framed={false} optimized memoryScope={scopeRef.current?.session}/>:<View style={{width:photo,height:photo,borderRadius:10,backgroundColor:colors.bg,alignItems:"center",justifyContent:"center"}}><Ionicons name="eye-off-outline" size={24} color={secondary}/></View>}
    <View style={{flex:1,minWidth:0,gap:3}}>
     <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
      <JCardMaterialText compact={!expanded} numberOfLines={1} style={{flex:1,color:headerMuted,fontSize:ty.micro,lineHeight:lh.micro,fontWeight:"500"}}>{available?jcardCategoryLabel(category.label,catalog)+" · "+(item.side==="business"?"Negocio":"Personal"):"No disponible"}</JCardMaterialText>
      {item.favorite&&<Ionicons name="star" size={14} color={colors.yellow}/>}
     </View>
     <JCardMaterialText compact={!expanded} inkRole="identity" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} ellipsizeMode="tail" style={{fontSize:expanded?ty.sectionTitle:ty.action,lineHeight:expanded?lh.sectionTitle:lh.action,fontWeight:"600",color:headerInk}}>{item.title}</JCardMaterialText>
     {expanded&&available&&item.side==="business"&&item.businessReviews&&<BusinessReviewSummary
      rating={item.businessReviews.rating} reviewCount={item.businessReviews.count} ink={headerInk} muted={headerMuted} starInk={headerInk}/>}
     {expanded&&available&&item.side==="personal"&&item.professionLabel&&<JCardMaterialText numberOfLines={1} ellipsizeMode="tail" style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:headerMuted}}>{item.professionLabel}</JCardMaterialText>}
     {expanded&&available&&item.workStatus&&<View accessibilityLabel={(item.workStatus==="AVAILABLE"?"Disponible":"Trabajando")+", estado declarado"} style={{alignSelf:"flex-start",flexDirection:"row",alignItems:"center",gap:4,paddingVertical:2}}><JCardMaterialMark color={art.okDot} role="mark">{color=><View style={{width:6,height:6,borderRadius:3,backgroundColor:color}}/>}</JCardMaterialMark><JCardMaterialText numberOfLines={1} style={{fontSize:ty.micro,lineHeight:lh.micro,color:headerInk}}> {item.workStatus==="AVAILABLE"?"Disponible":"Trabajando"}</JCardMaterialText></View>}
     {expanded&&available&&!item.favorite&&walletInactiveDays(item)>=WALLET_RETENTION_DAYS-WALLET_WARNING_DAYS&&<Text style={{fontSize:ty.micro,color:headerMuted}}>Por vencer · abre o marca favorita</Text>}
     {expanded&&!available&&<Text numberOfLines={2} ellipsizeMode="tail" style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:secondary}}>{item.subtitle}</Text>}
    </View>
   </View></JCardTextFinish.Provider>;
 };
 const renderDetails=(item:SavedJCard)=>{
  const memberships=walletUnifiedGroups(item),available=item.available&&checkingKey!==walletCardKey(item),foreground=colors.ink,secondary=colors.ink2;
  if(checkingKey===walletCardKey(item))return <View style={{minHeight:48,justifyContent:"center"}}><ActivityIndicator color={colors.ink}/></View>;
  return <>
    <View style={{paddingHorizontal:12,borderTopWidth:1,borderTopColor:colors.line,minHeight:48,justifyContent:"center"}}>
    {!!item.note?<Pressable accessibilityRole="button" accessibilityLabel="Leer nota completa" onPress={()=>void readFullNote(item)} style={{minHeight:48,gap:2,justifyContent:"center",paddingVertical:4}}><View style={{flexDirection:"row",gap:6,alignItems:"center"}}><Ionicons name="lock-closed-outline" size={14} color={secondary}/><Text numberOfLines={1} ellipsizeMode="tail" style={{flex:1,fontSize:ty.secondary,lineHeight:lh.secondary,color:secondary}}>{item.note}</Text><Ionicons name="chevron-forward" size={14} color={secondary}/></View>{memberships.length>0&&<Text numberOfLines={1} ellipsizeMode="tail" style={{fontSize:ty.micro,lineHeight:lh.micro,color:secondary}}>{memberships.join(" · ")}</Text>}</Pressable>:memberships.length>0?<Text numberOfLines={1} ellipsizeMode="tail" style={{fontSize:ty.micro,lineHeight:lh.micro,color:secondary,paddingVertical:4}}>{memberships.join(" · ")}</Text>:null}
   </View>
   <View style={{borderTopWidth:1,borderTopColor:colors.line,flexDirection:"row",justifyContent:"space-evenly",alignItems:"center",minHeight:48,flexWrap:"wrap"}}>
    {available&&snapshot&&<Pressable accessibilityRole="button" accessibilityLabel={"Contacto rápido de "+item.title} disabled={!!busy} onPress={()=>{const scope=scopeRef.current;if(scope&&validAction(item,scope)){setActionError("");setContact({item,scope,generation:revision.current});}}} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="call-outline" size={20} color={foreground}/></Pressable>}
     <Pressable accessibilityRole="button" accessibilityLabel={"Editar nota y grupos de "+item.title} disabled={!!busy} onPress={()=>startEdit(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="create-outline" size={20} color={foreground}/></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={item.favorite?"Quitar de favoritas":"Marcar como favorita"} disabled={!!busy} onPress={()=>void changeFavorite(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}>
     <Ionicons name={item.favorite?"star":"star-outline"} size={20} color={item.favorite?colors.yellow:foreground}/>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={"Quitar de mis JCards: "+item.title} disabled={!!busy} onPress={()=>confirmRemove(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}>
     <Ionicons name="trash-outline" size={20} color={foreground}/>
    </Pressable>
   </View>
   </>;
  };
 return <View style={{gap:PROFILE_CONTROL_RHYTHM.gap}} onLayout={event=>setViewport(event.nativeEvent.layout.width)}>
  <View style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:48}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Filtros" accessibilityHint={mode==="all"?undefined:filterOptions.find(option=>option.id===mode)?.label} accessibilityState={{expanded:sortOpen}} onPress={()=>setSortOpen(true)} style={{minHeight:48,minWidth:88,justifyContent:"center",alignItems:"center"}}>
    <View style={{height:36,paddingHorizontal:10,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,borderRadius:18,flexDirection:"row",alignItems:"center",gap:6}}><Ionicons name="filter-outline" size={20} color={colors.ink}/><Text numberOfLines={1} style={{fontSize:ty.segmented,color:colors.ink,fontWeight:"500"}}>Filtros</Text></View>
   </Pressable>
   {!searchOpen&&<View style={{flex:1}}/>}
   <Reanimated.View layout={reducedMotion?undefined:LinearTransition.duration(180)} style={{flex:searchOpen?1:0,minWidth:48,minHeight:48,justifyContent:"center"}}>
    {searchOpen?<View style={{flexDirection:"row",alignItems:"center",borderWidth:1,borderColor:colors.line,borderRadius:24,backgroundColor:colors.surface,paddingLeft:10}}>
     <TextInput autoFocus accessibilityLabel="Buscar en mis JCards" placeholder="Buscar JCards" placeholderTextColor={colors.ink2} value={query} onChangeText={setQuery} underlineColorAndroid={themeColors.transparent} style={{flex:1,minWidth:0,minHeight:48,color:colors.ink,fontSize:ty.input}}/>
     <Pressable accessibilityRole="button" accessibilityLabel="Cerrar búsqueda" onPress={()=>{setQuery("");setSearchOpen(false);}} style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="close" size={20} color={colors.ink}/></Pressable>
    </View>:<Pressable accessibilityRole="button" accessibilityLabel="Buscar en mis JCards" onPress={()=>setSearchOpen(true)} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><View style={{width:36,height:36,borderRadius:18,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,justifyContent:"center",alignItems:"center"}}><Ionicons name="search-outline" size={22} color={colors.ink}/></View></Pressable>}
   </Reanimated.View>
  </View>
  {loading&&!ready&&!error&&<WalletSkeleton/>}
  {ready&&retentionWarning>0&&<Text accessibilityLiveRegion="polite" style={{color:colors.ink2,fontSize:ty.secondary}}>Hay {retentionWarning} JCards no favoritas próximas a vencer. Ábrelas o márcalas como favoritas para conservarlas.</Text>}
  {!!error&&<View style={{gap:8}}><Text accessibilityLiveRegion="polite" style={{color:colors.ink,fontSize:ty.body,lineHeight:lh.body}}>{error}</Text>
   <Pressable accessibilityRole="button" onPress={()=>void refresh()} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:colors.ink,fontWeight:"600"}}>Volver a intentar</Text></Pressable>
  </View>}
  {!loading&&!error&&ready&&items.length===0&&<View style={{borderRadius:16,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,padding:20,alignItems:"center",gap:8}}>
   <Ionicons name="wallet-outline" size={30} color={colors.ink}/>
   <Text style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",textAlign:"center",color:colors.ink}}>Todavía no guardaste ninguna JCard</Text>
   <Text style={{fontSize:ty.body,lineHeight:lh.body,textAlign:"center",color:colors.ink2}}>Guarda una JCard desde las opciones de un perfil público.</Text>
  </View>}
  {!error&&ready&&groups.length>0&&mode==="categories"&&<View style={{gap:8}}>
   
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:6,alignItems:"stretch"}}>
    {groups.map(group=><Pressable key={group.key} accessibilityRole="button" accessibilityState={{selected:category===group.key}} accessibilityLabel={group.label+", "+group.count+" JCards"} onPress={()=>{setCategory(c=>c===group.key?"":group.key);setPrivateGroup("");}}
     style={{width:categoryTileWidth,minHeight:58,padding:6,borderRadius:12,borderWidth:1,borderColor:category===group.key?colors.outline:colors.line,backgroundColor:category===group.key?colors.cream:colors.surface,gap:2}}>
     <View style={{flexDirection:"row",alignItems:"center",justifyContent:"center",gap:6}}>{glyph(group,22,colors.ink)}<View style={{minWidth:22,paddingHorizontal:4,height:20,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:colors.ink}}><Text style={{fontSize:ty.micro,color:colors.surface}}>{group.count}</Text></View></View>
     <Text numberOfLines={2} ellipsizeMode="tail" style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:colors.ink,fontWeight:"600",textAlign:"center"}}>{walletShortCategory(group)}</Text>
    </Pressable>)}
   </ScrollView>
  </View>}
  {!error&&ready&&privateGroups.length>0&&mode==="groups"&&<View style={{gap:8}}>
   
   <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>{privateGroups.map(group=>chip(group.label+" ("+group.count+")",privateGroup===group.key,()=>{setPrivateGroup(p=>p===group.key?"":group.key);setCategory("");}))}</ScrollView>
  </View>}
  {!error&&ready&&items.length>0&&<View style={{gap:8}}>
   {manual&&snapshot&&snapshot.total>250&&<Text style={{color:colors.ink2,fontSize:ty.secondary}}>El orden manual requiere que toda la colección esté visible.</Text>}
   {visible.length===0?<Text style={{color:colors.ink2,fontSize:ty.body,lineHeight:lh.body}}>No hay JCards con estos filtros.</Text>:<>
    <WalletStack items={visible} limit={renderLimit} selected={selected} order="manual" canDrag={canDrag} disabled={!!busy} scrollY={scrollY} scrollTo={scrollTo} onDragging={onDragging} onSelect={item=>void selectCard(item)} onMove={(item,anchor,after)=>void moveTo(item,anchor,after)} renderHeader={renderHeader} renderDetails={renderDetails}/>
    {visible.length>renderLimit&&<View ref={listEnd} collapsable={false} onLayout={()=>maybeExpand(true)} style={{height:8}}/>}
   </>}
  </View>}
  {!!actionError&&!contact&&<Text accessibilityLiveRegion="polite" style={{color:colors.ink,fontSize:ty.secondary}}>{actionError}</Text>}
  <Modal visible={!!contact&&ready&&contact.generation===revision.current} transparent animationType="none" onRequestClose={()=>{if(!busyRef.current)setContact(null);}}>
   <View style={{flex:1,justifyContent:"center",padding:16,backgroundColor:colors.uploadScrim}}><View style={{backgroundColor:colors.surface,borderRadius:20,padding:16,gap:8,maxHeight:modalMaxHeight}}><Text style={{fontSize:ty.modalTitle,color:colors.ink,fontWeight:"600"}}>Contacto rápido</Text><Text numberOfLines={2} style={{fontSize:ty.body,color:colors.ink2}}>{contact?.item.title}</Text><ScrollView style={{flexShrink:1}}>{([{kind:"message",label:"Enviar mensaje",icon:"paper-plane-outline"},{kind:"phone",label:"Llamar",icon:"call-outline"},{kind:"email",label:"Enviar correo",icon:"mail-outline"}] as const).map(a=><Pressable key={a.kind} accessibilityRole="button" disabled={!!busy} onPress={()=>void contactAction(a.kind)} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:12}}><Ionicons name={a.icon} size={22} color={colors.ink}/><Text style={{fontSize:ty.action,color:colors.ink}}>{a.label}</Text></Pressable>)}{!!actionError&&<Text accessibilityLiveRegion="polite" style={{color:colors.ink2,fontSize:ty.secondary}}>{actionError}</Text>}</ScrollView><Pressable accessibilityRole="button" disabled={!!busy} onPress={()=>setContact(null)} style={{minHeight:48,justifyContent:"center",alignItems:"center"}}><Text style={{color:colors.ink,fontSize:ty.action}}>Cerrar</Text></Pressable></View></View>
  </Modal>
  <Modal visible={!!edit&&ready} transparent animationType="none" onRequestClose={()=>{if(!busyRef.current)setEdit(null);}}>
   <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1,backgroundColor:colors.uploadScrim,justifyContent:"center",paddingHorizontal:16,paddingTop:insets.top+8,paddingBottom:insets.bottom+8}}>
    <View style={{maxHeight:modalMaxHeight,flexShrink:1,backgroundColor:colors.surface,borderRadius:20,overflow:"hidden"}}>
     <View style={{paddingHorizontal:16,minHeight:48,flexDirection:"row",alignItems:"center",gap:8}}><Text accessibilityRole="header" style={{flex:1,fontSize:ty.modalTitle,lineHeight:lh.modalTitle,fontWeight:"600",color:colors.ink}}>Organizar JCard</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar editor" disabled={!!busy} onPress={()=>setEdit(null)} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="close" size={20} color={colors.ink}/></Pressable></View>
     <ScrollView keyboardShouldPersistTaps="handled" style={{flexShrink:1}} contentContainerStyle={{paddingHorizontal:16,paddingBottom:12,gap:8}}>
      <Text style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:colors.ink2}}>Solo tú puedes ver estas notas y grupos.</Text>
      <Text style={{fontSize:ty.action,lineHeight:lh.action,color:colors.ink,fontWeight:"600"}}>Nota privada</Text>
      <TextInput accessibilityLabel="Nota privada" value={note} onChangeText={setNote} multiline maxLength={500} underlineColorAndroid={themeColors.transparent} placeholder="Ej. Recomendado por mi hermana" placeholderTextColor={colors.ink2} style={{minHeight:80,textAlignVertical:"top",borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,fontSize:ty.input,lineHeight:lh.input,color:colors.ink}}/>
      <Text style={{textAlign:"right",fontSize:ty.micro,lineHeight:lh.micro,color:colors.ink2}}>{note.length}/500</Text>
      <Text style={{fontSize:ty.action,lineHeight:lh.action,color:colors.ink,fontWeight:"600"}}>Mis grupos</Text>
      <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
       <TextInput accessibilityLabel="Nombre del nuevo grupo" value={newGroup} onChangeText={setNewGroup} maxLength={40} returnKeyType="done" onSubmitEditing={addGroup} underlineColorAndroid={themeColors.transparent} placeholder="Nombre del grupo" placeholderTextColor={colors.ink2} style={{flex:1,minWidth:0,minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,fontSize:ty.input,color:colors.ink}}/>
       <Pressable accessibilityRole="button" accessibilityLabel="Agregar grupo" accessibilityState={{disabled:!newGroup.trim()||!!busy}} disabled={!newGroup.trim()||!!busy} onPress={addGroup} style={{minWidth:48,minHeight:48,paddingHorizontal:10,borderRadius:12,backgroundColor:colors.ink,opacity:!newGroup.trim()||!!busy?0.45:1,alignItems:"center",justifyContent:"center"}}><Text style={{fontSize:ty.action,color:colors.surface,fontWeight:"600"}}>Agregar</Text></Pressable>
      </View>
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{groupChoices.map(label=>chip(label,selectedGroups.some(x=>walletSearchKey(x)===walletSearchKey(label)),()=>toggleGroup(label)))}</View>
      <Text style={{fontSize:ty.micro,lineHeight:lh.micro,color:colors.ink2}}>{selectedGroups.length}/16 grupos seleccionados</Text>
      {!!editError&&<Text accessibilityLiveRegion="polite" style={{fontSize:ty.body,color:colors.ink}}>{editError}</Text>}
     </ScrollView>
     <View style={{borderTopWidth:1,borderTopColor:colors.line,padding:12,flexDirection:"row",gap:8,justifyContent:"flex-end",flexWrap:"wrap"}}><Pressable accessibilityRole="button" disabled={!!busy} onPress={()=>setEdit(null)} style={{minHeight:48,padding:12,justifyContent:"center"}}><Text style={{fontSize:ty.action,color:colors.ink}}>Cancelar</Text></Pressable><Pressable accessibilityRole="button" disabled={!!busy} onPress={()=>void saveEdit()} style={{minHeight:48,padding:12,borderRadius:12,justifyContent:"center",backgroundColor:colors.ink}}><Text style={{fontSize:ty.action,fontWeight:"600",color:colors.surface}}>Guardar</Text></Pressable></View>
    </View>
   </KeyboardAvoidingView>
  </Modal>
  <Modal visible={!!readNote&&ready&&readNote.generation===revision.current&&scopeRef.current===readNote.scope} transparent animationType="none" onRequestClose={()=>setReadNote(null)}>
   <View style={{flex:1,backgroundColor:colors.uploadScrim,justifyContent:"center",paddingHorizontal:16,paddingTop:insets.top+8,paddingBottom:insets.bottom+8}}>
    <View style={{maxHeight:modalMaxHeight,flexShrink:1,backgroundColor:colors.surface,borderRadius:20,overflow:"hidden"}}>
     <View style={{paddingHorizontal:16,minHeight:48,flexDirection:"row",alignItems:"center",gap:8}}><Text accessibilityRole="header" style={{flex:1,fontSize:ty.modalTitle,lineHeight:lh.modalTitle,fontWeight:"600",color:colors.ink}}>Nota privada</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar nota" onPress={()=>setReadNote(null)} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="close" color={colors.ink} size={20}/></Pressable></View>
     <ScrollView style={{flexShrink:1}} contentContainerStyle={{padding:16,gap:8}}><Text style={{fontSize:ty.body,lineHeight:lh.body,color:colors.ink}}>{readNote?.item.note}</Text></ScrollView>
    </View>
   </View>
  </Modal>
  {removal&&removal.generation===revision.current&&validAction(removal.item,removal.scope)&&
   <JobeenNoticeDialog visible title="Quitar JCard" description="¿Quitar esta tarjeta de tu colección?" tone="danger"
    confirmLabel="Quitar" onCancel={()=>setRemoval(null)} onConfirm={executeRemove} busy={!!busy}/>}
  <Modal visible={sortOpen&&ready} transparent animationType="fade" onRequestClose={()=>setSortOpen(false)}>
   <View style={{flex:1,justifyContent:"center",alignItems:"center",backgroundColor:colors.uploadScrim,padding:16}}>
    <Pressable accessibilityLabel="Cerrar filtros" onPress={()=>setSortOpen(false)} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
    <View style={{width:"100%",maxWidth:240,borderRadius:16,padding:12,backgroundColor:colors.surface}}>
     {filterOptions.map(option=><Pressable key={option.id} accessibilityRole="button" accessibilityState={{selected:mode===option.id}} onPress={()=>selectMode(option.id)} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:10}}><Ionicons name={option.icon} size={20} color={colors.ink}/><Text style={{fontSize:ty.action,color:colors.ink,flex:1}}>{option.label}</Text>{mode===option.id&&<Ionicons name="checkmark" size={20} color={colors.ink}/>}</Pressable>)}
    </View>
   </View>
  </Modal>
 </View>;
}

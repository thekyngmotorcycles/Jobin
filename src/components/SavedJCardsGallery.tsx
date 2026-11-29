import {Ionicons} from "@expo/vector-icons";
import {CategoryGlyph} from "./CategoryGlyph";
import {WalletOrderDialog} from "./WalletOrderDialog";
import {router,useFocusEffect} from "expo-router";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {ActivityIndicator,Alert,Animated,FlatList,KeyboardAvoidingView,Linking,Modal,Platform,Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from "react-native";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens,jcardArtTokens} from "../theme/jobeen";
import {JobeenHoneycomb} from "./JobinCard";
import {Avatar} from "./social-ui";
import {personalAvatarUrl} from "../lib/personal-jcard-photo";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL,PROFILE_CONTROL_RHYTHM,profileActionSurface} from "../theme/control-metrics";
import {walletCategory,walletGroups,walletResults,walletHighlights,walletPrivateGroups,walletUnifiedGroups,walletGroupStorage,walletSearchKey,walletDragItems,walletContactUri,type WalletCatalogCategory,type WalletOrder} from "../lib/jcard-wallet";
import {loadWalletCatalog,listSavedJCards,removeSavedJCard,setSavedJCardFavorite,updateWalletDetails,recordWalletOpen,moveWalletCard,loadWalletOrderSnapshot,moveWalletCardTo,resolveWalletContactAction,type WalletOrderSnapshot,type SavedJCard} from "../lib/saved-jcards";

/** Saved JCards point to visible public profiles, never to stale contact snapshots. */
export function SavedJCardsGallery({owner,scrollY}:{owner:string;scrollY?:Animated.Value}){
 const {theme,colors:themeColors}=useTheme();const colors=jobeenTokens(theme);
 const {type:ty,lineHeight:lh}=useRoyalHiveTypography();
 const {height,fontScale}=useWindowDimensions();const insets=useSafeAreaInsets();
 const [catalog,setCatalog]=useState<WalletCatalogCategory[]>([]);
 const [readNote,setReadNote]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null);
 const [category,setCategory]=useState("");const [order,setOrder]=useState<WalletOrder>("recent");
 const [privateGroup,setPrivateGroup]=useState("");
 const [edit,setEdit]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null);
 const [note,setNote]=useState("");const [selectedGroups,setSelectedGroups]=useState<string[]>([]);const [newGroup,setNewGroup]=useState("");const [editError,setEditError]=useState("");
 const [sortOpen,setSortOpen]=useState(false);
 const [snapshot,setSnapshot]=useState<WalletOrderSnapshot|null>(null),[orderOpen,setOrderOpen]=useState(false);
 const [contact,setContact]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null),[actionError,setActionError]=useState("");
 const [viewport,setViewport]=useState(0);const [browse,setBrowse]=useState(false);
 const cardWidth=Math.max(0,Math.min(340,viewport-26));
 const [items,setItems]=useState<SavedJCard[]>([]);
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<"all"|"favorites">("all");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState("");
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0),activeRef=useRef(false),busyRef=useRef(false);
 const [ready,setReady]=useState(false);
 const [renderLimit,setRenderLimit]=useState(6);
 const listEnd=useRef<View|null>(null),lastMeasure=useRef(0),measurementPending=useRef(false);
 const refresh=useCallback(async(expected?:MessageScope)=>{
  const generation=++revision.current;
  const valid=()=>activeRef.current&&revision.current===generation;
  setItems([]);setReady(false);setLoading(true);setError("");setSnapshot(null);setContact(null);setOrderOpen(false);setRenderLimit(6);
  try{
   const scope=await captureMessageScope(expected??scopeRef.current??undefined);
   if(scope.owner!==owner||!valid())return;
   scopeRef.current=scope;
   // Parallel reads; the auxiliary manual-order snapshot must not delay first paint.
   const orderSnapshot=loadWalletOrderSnapshot(owner,scope).catch(()=>null);
   const [next,official]=await Promise.all([listSavedJCards(owner,scope),loadWalletCatalog(owner,scope)]);
   await assertMessageScope(scope);
   if(valid()){setCatalog(official);setItems(next);setReady(true);}
   void orderSnapshot.then(async value=>{try{await assertMessageScope(scope);if(valid())setSnapshot(value);}catch{/* Session changed. */}});
  }catch(e){if(valid()){setItems([]);setError("No pudimos cargar tus JCards. Vuelve a intentarlo.");}}
  finally{if(valid())setLoading(false);}
 },[owner]);
 useFocusEffect(useCallback(()=>{
  activeRef.current=true;scopeRef.current=null;setQuery("");setFilter("all");setCategory("");setPrivateGroup("");setOrder("recent");setBrowse(false);setEdit(null);setReadNote(null);setSortOpen(false);void refresh();
  return()=>{activeRef.current=false;revision.current++;scopeRef.current=null;setReady(false);setItems([]);setEdit(null);setNote("");setSelectedGroups([]);setNewGroup("");setReadNote(null);setCatalog([]);setEditError("");setSortOpen(false);setSnapshot(null);setOrderOpen(false);setContact(null);setActionError("");};
 },[refresh]));
 const groups=useMemo(()=>ready?walletGroups(items,catalog):[],[items,catalog,ready]);
 const privateGroups=useMemo(()=>ready?walletPrivateGroups(items):[],[items,ready]);
 const visible=useMemo(()=>ready?walletResults(items,{query,category,filter,order,privateGroup,catalog}):[],[items,query,category,filter,order,privateGroup,catalog,ready]);
 const highlights=useMemo(()=>ready?walletHighlights(items):[],[items,ready]);
 // Keep the existing parent profile ScrollView and its pinned tabs. Mount the
 // next batch only when its footer is near the window; no nested vertical list,
 // no eager download of the 250 saved portraits.
 useEffect(()=>{setRenderLimit(6);},[query,category,privateGroup,filter,order,browse]);
 const maybeExpand=useCallback((force=false)=>{
  if(!activeRef.current||!ready||visible.length<=renderLimit||!listEnd.current||measurementPending.current)return;
  const now=Date.now();if(!force&&now-lastMeasure.current<120)return;
  lastMeasure.current=now;measurementPending.current=true;
  const generation=revision.current,node=listEnd.current;
  node.measureInWindow((_x,y,_w,h)=>{
   measurementPending.current=false;
   if(activeRef.current&&revision.current===generation&&listEnd.current===node&&h>0&&Number.isFinite(y)&&y<=height+240)setRenderLimit(n=>Math.min(visible.length,Math.max(n,renderLimit+6)));
  });
 },[ready,visible.length,renderLimit,height]);
 useEffect(()=>{
  if(!scrollY||!ready||visible.length<=renderLimit)return;
  const id=scrollY.addListener(()=>maybeExpand());
  return()=>scrollY.removeListener(id);
 },[scrollY,ready,visible.length,renderLimit,maybeExpand]);
 const overview=!browse&&!query.trim()&&!category&&!privateGroup&&filter==="all"&&order==="recent";
 const validAction=(item:SavedJCard,scope:MessageScope)=>activeRef.current&&scopeRef.current===scope&&scope.owner===owner&&ready&&items.some(row=>row.targetId===item.targetId&&row.side===item.side);
 const mutate=async(item:SavedJCard,scope:MessageScope,operation:"favorite"|"remove")=>{
  if(busyRef.current||!validAction(item,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{
   await captureMessageScope(scope);
   if(!validAction(item,scope))return;
   if(operation==="favorite")await setSavedJCardFavorite(item.targetId,item.side,!item.favorite,owner,scope);
   else await removeSavedJCard(item.targetId,item.side,owner,scope);
   if(activeRef.current&&scopeRef.current===scope)await refresh(scope);
  }catch(e){if(activeRef.current&&scopeRef.current===scope){setItems([]);setReady(false);setError(e instanceof Error?e.message:"No se pudo actualizar la tarjeta.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const changeFavorite=(item:SavedJCard)=>{const scope=scopeRef.current;if(scope)void mutate(item,scope,"favorite");};
 const confirmRemove=(item:SavedJCard)=>{
  const scope=scopeRef.current;if(!scope||!validAction(item,scope))return;
  const generation=revision.current;
  Alert.alert("Quitar JCard","¿Quitar esta tarjeta de tu colección?",[{text:"Cancelar",style:"cancel"},{text:"Quitar",style:"destructive",onPress:()=>{if(revision.current===generation)void mutate(item,scope,"remove");}}]);
 };
 const openCard=async(item:SavedJCard)=>{
  const scope=scopeRef.current,generation=revision.current;
  if(!scope||!item.available||!validAction(item,scope))return;
  if(busyRef.current)return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;const allowed=await recordWalletOpen(item,owner,scope);if(revision.current===generation&&validAction(item,scope)){if(allowed)router.push({pathname:"/jcard",params:{user:item.targetId,card:item.side}});else await refresh(scope);}}
  catch{if(activeRef.current&&scopeRef.current===scope){setItems([]);setReady(false);setError("No pudimos abrir la JCard. Vuelve a intentarlo.");}}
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
   if(revision.current===generation&&validAction(item,scope)){setEdit(null);setNote("");setSelectedGroups([]);setNewGroup("");await refresh(scope);}
  }catch{if(revision.current===generation&&activeRef.current&&scopeRef.current===scope)setEditError("No se guardaron los cambios. Vuelve a intentarlo.");}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const move=async(item:SavedJCard,direction:-1|1)=>{
  const scope=scopeRef.current,generation=revision.current;
  if(!scope||busyRef.current||!validAction(item,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;await moveWalletCard(item,direction,owner,scope);if(revision.current===generation&&validAction(item,scope))await refresh(scope);}
  catch{if(activeRef.current&&scopeRef.current===scope){setError("No se pudo cambiar el orden. Vuelve a intentarlo.");setReady(false);setItems([]);}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const manual=order==="manual"&&!query.trim()&&!category&&!privateGroup&&filter==="all";
 const dragItems=useMemo(()=>walletDragItems(items,snapshot),[items,snapshot]);
 const moveTo=async(item:SavedJCard,anchor:SavedJCard,after:boolean)=>{
  const scope=scopeRef.current,generation=revision.current;if(!scope||!snapshot||!manual||!dragItems||busyRef.current||!validAction(item,scope)||!validAction(anchor,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope)||!validAction(anchor,scope))return;await moveWalletCardTo(item,anchor,after,snapshot.version,owner,scope);if(revision.current===generation&&validAction(item,scope))await refresh(scope);}
  catch{if(activeRef.current&&scopeRef.current===scope){await refresh(scope);if(activeRef.current&&scopeRef.current===scope)setActionError("El orden cambió o no pudo guardarse. Revisa la lista e inténtalo de nuevo.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const contactAction=async(kind:"message"|"phone"|"email")=>{
  if(!contact||busyRef.current||contact.generation!==revision.current||!validAction(contact.item,contact.scope))return;
  const {item,scope,generation}=contact;busyRef.current=true;setBusy(item.targetId+item.side);setActionError("");
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;const result=await resolveWalletContactAction(item,kind,owner,scope);if(revision.current!==generation||!validAction(item,scope))return;if(!result){setActionError("Esta acción no está disponible o el dato no es público.");return;}if(kind==="message"){setContact(null);router.push({pathname:"/message",params:{user:item.targetId,name:item.title}});return;}const uri=result.value&&walletContactUri(kind,result.value);if(!uri){setActionError("El dato público no tiene un formato válido.");return;}await Linking.openURL(uri);if(activeRef.current&&scopeRef.current===scope)setContact(null);}
  catch{if(activeRef.current&&scopeRef.current===scope)setActionError("No se pudo abrir el contacto. Vuelve a intentarlo.");}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const orders:readonly {id:WalletOrder;label:string}[]=[{id:"recent",label:"Guardadas recientemente"},{id:"used",label:"Más utilizadas"},{id:"favorite",label:"Favoritas primero"},{id:"name",label:"Nombre A–Z"},{id:"manual",label:"Mi orden"}];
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
 const categoryTileWidth=viewport>8&&fontScale<=1.35?(viewport-8)/2:"100%" as const;
 const tile=(item:SavedJCard,width:number|string)=>{
  const category=walletCategory(item,catalog),available=item.available;
  const memberships=walletUnifiedGroups(item);
  const art=jcardArtTokens(theme);
  const headerFill=available?(item.side==="business"?art.biz:art.surface):colors.surface;
  const headerInk=available?art.ink:colors.ink,headerMuted=available?(item.side==="business"?art.textSoft:art.ink2):colors.ink2;
  const foreground=colors.ink,secondary=colors.ink2;
  const size=typeof width==="number"?{width}: {width:"100%" as const};
  const avatar=available&&item.avatarRef?(item.side==="personal"?personalAvatarUrl(item.avatarRef):/^https:\/\//.test(item.avatarRef)?item.avatarRef:undefined):undefined;
  return <View key={item.targetId+item.side} style={{...size,borderRadius:16,backgroundColor:colors.surface,borderWidth:1,borderColor:colors.line,overflow:"hidden"}}>
   <Pressable accessibilityRole="button" disabled={!item.available} accessibilityLabel={"Abrir "+item.title} onPress={()=>void openCard(item)}
    style={{minHeight:104,padding:12,flexDirection:"row",alignItems:"center",gap:12,backgroundColor:headerFill,overflow:"hidden"}}>
    {available&&theme==="light"&&<JobeenHoneycomb color={art.bizBorder} compact/>}
    {available?<Avatar key={avatar??item.targetId+item.side} uri={avatar} name={item.title} size={72} height={72} shape="portrait" framed={false}/>:<View style={{width:72,height:72,borderRadius:10,backgroundColor:colors.bg,alignItems:"center",justifyContent:"center"}}><Ionicons name="eye-off-outline" size={24} color={secondary}/></View>}
    <View style={{flex:1,minWidth:0,gap:3}}>
     <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
      <Text numberOfLines={1} style={{flex:1,color:headerMuted,fontSize:ty.micro,lineHeight:lh.micro,fontWeight:"500"}}>{available?category.shortLabel+" · "+(item.side==="business"?"Negocio":"Personal"):"No disponible"}</Text>
      {item.favorite&&<Ionicons name="star" size={14} color={colors.yellow}/>}
     </View>
     <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} ellipsizeMode="tail" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",color:headerInk}}>{item.title}</Text>
     {available&&item.side==="personal"&&item.professionLabel&&<Text numberOfLines={1} ellipsizeMode="tail" style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:headerMuted}}>{item.professionLabel}</Text>}
     {available&&item.workStatus&&<View accessibilityLabel={(item.workStatus==="AVAILABLE"?"Disponible":"Trabajando")+", estado declarado"} style={{alignSelf:"flex-start",flexDirection:"row",alignItems:"center",gap:4,borderRadius:10,backgroundColor:art.okBackground,paddingHorizontal:7,paddingVertical:2}}><View style={{width:6,height:6,borderRadius:3,backgroundColor:art.okDot}}/><Text numberOfLines={1} style={{fontSize:ty.micro,lineHeight:lh.micro,color:art.okText}}>{item.workStatus==="AVAILABLE"?"Disponible":"Trabajando"}</Text></View>}
     {!available&&<Text numberOfLines={2} ellipsizeMode="tail" style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:secondary}}>{item.subtitle}</Text>}
    </View>
   </Pressable>
   <View style={{paddingHorizontal:12,borderTopWidth:1,borderTopColor:colors.line,minHeight:48,justifyContent:"center"}}>
    {!!item.note?<Pressable accessibilityRole="button" accessibilityLabel="Leer nota completa" onPress={()=>void readFullNote(item)} style={{minHeight:48,gap:2,justifyContent:"center",paddingVertical:4}}><View style={{flexDirection:"row",gap:6,alignItems:"center"}}><Ionicons name="lock-closed-outline" size={14} color={secondary}/><Text numberOfLines={1} ellipsizeMode="tail" style={{flex:1,fontSize:ty.secondary,lineHeight:lh.secondary,color:secondary}}>{item.note}</Text><Ionicons name="chevron-forward" size={14} color={secondary}/></View>{memberships.length>0&&<Text numberOfLines={1} ellipsizeMode="tail" style={{fontSize:ty.micro,lineHeight:lh.micro,color:secondary}}>{memberships.join(" · ")}</Text>}</Pressable>:memberships.length>0?<Text numberOfLines={1} ellipsizeMode="tail" style={{fontSize:ty.micro,lineHeight:lh.micro,color:secondary,paddingVertical:4}}>{memberships.join(" · ")}</Text>:null}
   </View>
   <View style={{borderTopWidth:1,borderTopColor:colors.line,flexDirection:"row",justifyContent:"space-evenly",alignItems:"center",minHeight:48,flexWrap:"wrap"}}>
    {manual&&([-1,1] as const).map(direction=><Pressable key={direction} accessibilityRole="button" accessibilityLabel={direction===-1?"Mover tarjeta arriba":"Mover tarjeta abajo"} disabled={!!busy||(direction===-1?visible[0]===item:visible[visible.length-1]===item)} onPress={()=>void move(item,direction)} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name={direction===-1?"chevron-up":"chevron-down"} color={foreground} size={20}/></Pressable>)}
    {available&&snapshot&&<Pressable accessibilityRole="button" accessibilityLabel={"Contacto rápido de "+item.title} disabled={!!busy} onPress={()=>{const scope=scopeRef.current;if(scope&&validAction(item,scope)){setActionError("");setContact({item,scope,generation:revision.current});}}} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="call-outline" size={20} color={foreground}/></Pressable>}
     <Pressable accessibilityRole="button" accessibilityLabel={"Editar nota y grupos de "+item.title} disabled={!!busy} onPress={()=>startEdit(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="create-outline" size={20} color={foreground}/></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={item.favorite?"Quitar de favoritas":"Marcar como favorita"} disabled={!!busy} onPress={()=>void changeFavorite(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}>
     <Ionicons name={item.favorite?"star":"star-outline"} size={20} color={item.favorite?colors.yellow:foreground}/>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={"Quitar de mis JCards: "+item.title} disabled={!!busy} onPress={()=>confirmRemove(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}>
     <Ionicons name="trash-outline" size={20} color={foreground}/>
    </Pressable>
   </View>
  </View>;
 };
 return <View style={{gap:PROFILE_CONTROL_RHYTHM.gap}} onLayout={event=>setViewport(event.nativeEvent.layout.width)}>
  <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
   <Text accessibilityRole="header" style={{flex:1,color:colors.ink,fontSize:ty.pageTitle,lineHeight:lh.pageTitle,fontWeight:"600"}}>Mis JCards</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="Actualizar mis JCards" disabled={loading||!!busy} onPress={()=>void refresh()} style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="refresh-outline" size={20} color={colors.ink}/></Pressable>
  </View>
  <View style={{minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:24,backgroundColor:colors.surface,flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:8}}>
   <Ionicons name="search-outline" size={18} color={colors.ink2}/>
   <TextInput accessibilityLabel="Buscar en mis JCards" placeholder="Buscar nombre, profesión, nota o grupo" placeholderTextColor={colors.ink2}
    value={query} onChangeText={setQuery} style={{flex:1,minWidth:0,minHeight:48,color:colors.ink,fontSize:ty.input,lineHeight:lh.input,paddingVertical:8}}/>
   {!!query&&<Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" onPress={()=>setQuery("")} style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="close" size={18} color={colors.ink}/></Pressable>}
  </View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
   {([{key:"all",label:"Todas"},{key:"favorites",label:"Favoritas"}] as const).map(option=>chip(option.label,filter===option.key,()=>{setFilter(option.key);setBrowse(option.key!=="all");setCategory("");setPrivateGroup("");setOrder("recent");}))}
   {chip("Categorías",!!category,()=>{setCategory("");setPrivateGroup("");setFilter("all");setBrowse(true);setOrder("recent");})}
   {chip("Ordenar",order!=="recent",()=>setSortOpen(true))}
  </ScrollView>
  {loading&&<ActivityIndicator color={colors.ink}/>}
  {!!error&&<View style={{gap:8}}><Text accessibilityLiveRegion="polite" style={{color:colors.ink,fontSize:ty.body,lineHeight:lh.body}}>{error}</Text>
   <Pressable accessibilityRole="button" onPress={()=>void refresh()} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:colors.ink,fontWeight:"600"}}>Volver a intentar</Text></Pressable>
  </View>}
  {!loading&&!error&&ready&&items.length===0&&<View style={{borderRadius:16,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,padding:20,alignItems:"center",gap:8}}>
   <Ionicons name="wallet-outline" size={30} color={colors.ink}/>
   <Text style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",textAlign:"center",color:colors.ink}}>Todavía no guardaste ninguna JCard</Text>
   <Text style={{fontSize:ty.body,lineHeight:lh.body,textAlign:"center",color:colors.ink2}}>Guarda una JCard desde las opciones de un perfil público.</Text>
  </View>}
  {!loading&&!error&&ready&&items.length>0&&overview&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",color:colors.ink}}>{items.some(i=>i.available&&(i.openCount??0)>0)?"Favoritas y más utilizadas":items.some(i=>i.favorite&&i.available)?"Favoritas y recientes":"Guardadas recientemente"}</Text>
   {cardWidth>0&&<FlatList horizontal data={highlights} keyExtractor={item=>item.targetId+":"+item.side} renderItem={({item})=>tile(item,cardWidth)} initialNumToRender={2} maxToRenderPerBatch={2} windowSize={3} ItemSeparatorComponent={()=> <View style={{width:8}}/>} showsHorizontalScrollIndicator={false} snapToInterval={cardWidth+8} decelerationRate="fast" keyboardShouldPersistTaps="handled" contentContainerStyle={{alignItems:"stretch",paddingRight:8}}/>}
   <Pressable accessibilityRole="button" onPress={()=>setBrowse(true)} style={{minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={{fontSize:ty.action,lineHeight:lh.action,color:colors.ink,fontWeight:"500"}}>Ver todas ({items.length})</Text><Ionicons name="chevron-forward" size={18} color={colors.ink}/></Pressable>
  </View>}
  {!loading&&!error&&ready&&groups.length>0&&!query.trim()&&filter==="all"&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,color:colors.ink,fontWeight:"600"}}>Mis categorías</Text>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
    {groups.map(group=><Pressable key={group.key} accessibilityRole="button" accessibilityState={{selected:category===group.key}} accessibilityLabel={group.label+", "+group.count+" JCards"} onPress={()=>{setCategory(c=>c===group.key?"":group.key);setPrivateGroup("");setBrowse(true);}}
     style={{width:categoryTileWidth,minHeight:76,padding:10,borderRadius:12,borderWidth:1,borderColor:category===group.key?colors.outline:colors.line,backgroundColor:category===group.key?colors.cream:colors.surface,gap:6}}>
     <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>{glyph(group,22,colors.ink)}<Text style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:colors.ink2}}>{group.count}</Text></View>
     <Text numberOfLines={2} ellipsizeMode="tail" style={{fontSize:ty.action,lineHeight:lh.action,minHeight:lh.action*2*Math.max(1,fontScale),color:colors.ink,fontWeight:"600"}}>{group.shortLabel}</Text>
    </Pressable>)}
   </View>
  </View>}
  {!loading&&!error&&ready&&privateGroups.length>0&&!query.trim()&&filter==="all"&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,color:colors.ink,fontWeight:"600"}}>Mis grupos</Text>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{privateGroups.map(group=>chip(group.label+" ("+group.count+")",privateGroup===group.key,()=>{setPrivateGroup(p=>p===group.key?"":group.key);setCategory("");setBrowse(true);}))}</View>
  </View>}
  {!loading&&!error&&ready&&items.length>0&&!overview&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,color:colors.ink,fontWeight:"600"}}>{privateGroup?privateGroups.find(g=>g.key===privateGroup)?.label??"Grupo":category?groups.find(g=>g.key===category)?.label??"Categoría":filter==="favorites"?"Favoritas":orders.find(o=>o.id===order)?.label??"JCards"} ({visible.length})</Text>
   {manual&&<><Text style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:colors.ink2}}>Usa las flechas para mover las tarjetas. El orden se guarda en tu cuenta.</Text>{dragItems&&dragItems.length>1&&<Pressable accessibilityRole="button" disabled={!!busy} onPress={()=>{setActionError("");setOrderOpen(true);}} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:8}}><Ionicons name="reorder-three-outline" size={24} color={colors.ink}/><Text style={{color:colors.ink,fontSize:ty.action}}>Reorganizar arrastrando</Text></Pressable>}{snapshot&&snapshot.total>250&&<Text style={{color:colors.ink2,fontSize:ty.secondary}}>El arrastre requiere que toda la colección esté visible.</Text>}</>}
   {visible.length===0?<Text style={{color:colors.ink2,fontSize:ty.body,lineHeight:lh.body}}>No hay JCards con estos filtros.</Text>:<>{visible.slice(0,renderLimit).map(item=>tile(item,"100%"))}{visible.length>renderLimit&&<View ref={listEnd} collapsable={false} onLayout={()=>maybeExpand(true)} style={{height:8}}/>}</>}
  </View>}
  {!!actionError&&!contact&&<Text accessibilityLiveRegion="polite" style={{color:colors.ink,fontSize:ty.secondary}}>{actionError}</Text>}
  <WalletOrderDialog items={dragItems??[]} visible={orderOpen&&manual&&ready&&!!dragItems} busy={!!busy} onClose={()=>setOrderOpen(false)} onMove={(item,anchor,after)=>void moveTo(item,anchor,after)}/>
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
  <Modal visible={sortOpen&&ready} transparent animationType="none" onRequestClose={()=>setSortOpen(false)}>
   <View style={{flex:1,justifyContent:"flex-end",backgroundColor:colors.uploadScrim,padding:16}}>
    <View style={{borderRadius:20,padding:16,gap:8,backgroundColor:colors.surface}}>
     <Text accessibilityRole="header" style={{fontSize:ty.modalTitle,lineHeight:lh.modalTitle,color:colors.ink,fontWeight:"600"}}>Ordenar JCards</Text>
     {orders.map(option=><Pressable key={option.id} accessibilityRole="button" accessibilityState={{selected:order===option.id}} onPress={()=>{setOrder(option.id);setBrowse(true);setSortOpen(false);if(option.id==="manual"){setQuery("");setFilter("all");setPrivateGroup("");setCategory("");}}} style={{minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}><Text style={{fontSize:ty.action,color:colors.ink,flex:1}}>{option.label}</Text>{order===option.id&&<Ionicons name="checkmark" size={20} color={colors.ink}/>}</Pressable>)}
     <Pressable accessibilityRole="button" onPress={()=>setSortOpen(false)} style={{minHeight:48,justifyContent:"center"}}><Text style={{fontSize:ty.action,color:colors.ink}}>Cancelar</Text></Pressable>
    </View>
   </View>
  </Modal>
 </View>;
}

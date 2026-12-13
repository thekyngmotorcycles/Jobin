import {Ionicons} from "@expo/vector-icons";
import {useIsFocused} from "@react-navigation/native";
import {router} from "expo-router";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {FlatList,Modal,Pressable,Text,TextInput,View,useWindowDimensions} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useAuthSessionKey} from "../components/AuthGate";
import {JShopButton,JShopEmpty,JShopIconButton,JShopItemCard,JShopTitle} from "../components/JShopUI";
import {JShopFiltersSheet} from "../components/JShopFiltersSheet";
import {JShopListingSkeleton} from "../components/JShopListingSkeleton";
import {CompactNavigationSurface} from "../components/NavigationFade";
import {SettingsDrawerHeader} from "../components/SettingsDrawerHeader";
import {SettingsDrawerSection,SettingsDrawerSurface,SettingsDrawerViewport} from "../components/SettingsDrawerSurface";
import {SettingsMenuRow} from "../components/SettingsMenuRow";
import {readJShopLocation} from "../lib/jshop-location";
import type {JShopPlace} from "../lib/jshop-location-core";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {watchAttachmentScope} from "../lib/private-attachment-android";
import {JSHOP_CATALOG_LIMIT,loadJShopListings,loadJShopListingsNear,loadJShopFavoriteIds,setJShopFavorite} from "../lib/jshop-api";
import {DEFAULT_JSHOP_FILTERS,filterJShopListings,type JShopListing} from "../lib/jshop-model";
import {DEFAULT_JSHOP_BROWSE,readJShopBrowse,saveJShopBrowse,type JShopBrowseState} from "../lib/jshop-session";
import {jshopCatalogueRows,jshopMayShowCatalogPreview} from "../lib/jshop-session-core";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {jobeenTokens} from "../theme/jobeen";
import {jobeenModalTokens} from "../theme/modals";
import {useTabClearance} from "../theme/navigation";
import {ProfileTypographyScope,useRoyalHiveTypography} from "../theme/ProfileTypographyScope";

const menu=[
 {title:"Vistos recientemente",icon:"time-outline",route:"/jshop/recent"},
 {title:"Configuración de JShop",icon:"settings-outline",route:"/jshop/settings"},
 {title:"Notificaciones",icon:"notifications-outline",route:"/notifications"},
 {title:"Guía y seguridad",icon:"document-text-outline",route:"/jshop/guide"},
] as const;

export default function JShop(){return <ProfileTypographyScope><JShopScreen/></ProfileTypographyScope>;}
function JShopScreen(){
 const {type,lineHeight}=useRoyalHiveTypography();
 const {theme}=useTheme(),t=jobeenTokens(theme);
 const {width}=useWindowDimensions(),{contentBottom}=useTabClearance(),focused=useIsFocused();
 const authSession=useAuthSessionKey();
 const browseScope=useRef<MessageScope|null>(null);
 const [browse,setBrowse]=useState(DEFAULT_JSHOP_BROWSE),browseRef=useRef(DEFAULT_JSHOP_BROWSE);
 const [filtersOpen,setFiltersOpen]=useState(false),[menuOpen,setMenuOpen]=useState(false);
 const [catalogue,setCatalogue]=useState<JShopListing[]>([]),[preview,setPreview]=useState<JShopListing[]>([]),[area,setArea]=useState<JShopPlace|null>(null);
 const [owner,setOwner]=useState(""),[favorites,setFavorites]=useState<string[]>([]);
 const [loading,setLoading]=useState(true),[error,setError]=useState(""),[favoriteError,setFavoriteError]=useState("");
 const [favoritesReady,setFavoritesReady]=useState(false);
 const [reload,setReload]=useState(0);
 const scopeRef=useRef<MessageScope|null>(null),request=useRef<AbortController|null>(null),favoriteBusy=useRef<MessageScope|null>(null);
 const list=useRef<FlatList<JShopListing[]>>(null),restoreOffset=useRef<number|null>(null);
 const viewportHeight=useRef(0),contentHeight=useRef(0);
 const clear=useCallback(()=>{
  request.current?.abort();scopeRef.current=null;contentHeight.current=0;
  setCatalogue([]);setPreview([]);setFavorites([]);setArea(null);setOwner("");setLoading(true);setFavoritesReady(false);
  setFiltersOpen(false);setMenuOpen(false);
 },[]);
 useEffect(()=>watchAttachmentScope(()=>scopeRef.current??browseScope.current,()=>{
  browseScope.current=null;browseRef.current=DEFAULT_JSHOP_BROWSE;restoreOffset.current=null;
  setBrowse(DEFAULT_JSHOP_BROWSE);clear();
 }),[clear]);

 useEffect(()=>{
  if(!focused||!authSession)return;
  const controller=new AbortController();request.current=controller;
  const valid=()=>!controller.signal.aborted;
  setLoading(true);setError("");setFavoriteError("");
  void(async()=>{try{
   const scope=await captureMessageScope();
   if(!valid()||scope.session!==authSession)return;
   scopeRef.current=scope;browseScope.current=scope;
   const prior=readJShopBrowse(scope);
   browseRef.current=prior;setBrowse(prior);restoreOffset.current=prior.offset;
   setOwner(scope.owner);
   void loadJShopFavoriteIds(scope.owner,scope,controller.signal).then(saved=>{
    if(valid()){setFavorites(saved);setFavoritesReady(true);}
   }).catch(()=>{if(valid())setFavoriteError("No se pudieron comprobar tus guardados.");});
   const place=await readJShopLocation(scope.owner,scope);
   if(!valid()||scope.session!==authSession)return;
   setArea(place);
   // Only fresh catalogue rows may be displayed before seller labels arrive.
   const showFresh=(items:JShopListing[])=>{
    if(valid()&&scopeRef.current===scope)setPreview(items);
   };
   const items=place?await loadJShopListingsNear(place,scope,controller.signal,showFresh):await loadJShopListings(scope,controller.signal,showFresh);
   await assertMessageScope(scope);if(valid())setCatalogue(items);
  }catch(e){if(valid())setError(e instanceof Error?e.message:"No se pudo cargar JShop.");}
  finally{if(valid()){setPreview([]);setLoading(false);}}})();
  return clear;
 },[authSession,clear,focused,reload]);

 const visibleBrowse=browseScope.current?.session===authSession?browse:DEFAULT_JSHOP_BROWSE;
 const filters=visibleBrowse.filters,grid=visibleBrowse.view==="grid";
 const verifiedScope=!!authSession&&scopeRef.current?.session===authSession;
 const hasPreview=verifiedScope&&loading&&jshopMayShowCatalogPreview(filters.query,restoreOffset.current);
 const items=useMemo(()=>!verifiedScope?[]:filterJShopListings(hasPreview?preview:catalogue,filters),[catalogue,filters,hasPreview,preview,verifiedScope]);
 const rows=useMemo(()=>jshopCatalogueRows(items,grid),[grid,items]);
 const filterCount=Number(filters.category!=="Todo")+Number(filters.condition!=="Todas")+Number(!!filters.currency)
  +Number(!!filters.minPrice.trim()||!!filters.maxPrice.trim())+Number(filters.order!=="recent");
 const savedIds=useMemo(()=>new Set(favorites),[favorites]);
 const restoreScroll=useCallback((finished=false)=>{
  const target=restoreOffset.current;
  if(loading||!scopeRef.current||target===null||!viewportHeight.current||!contentHeight.current)return;
  const available=Math.max(0,contentHeight.current-viewportHeight.current);
  // VirtualizedList initially estimates its content size. Moving to the available end
  // lets it measure more rows before deciding that the saved offset needs clamping.
  if(target<=available||finished)restoreOffset.current=null;
  if(target>0)list.current?.scrollToOffset({offset:Math.min(target,available),animated:false});
 },[loading]);
 useEffect(()=>{
  if(loading||restoreOffset.current===null)return;
  const settle=setTimeout(()=>restoreScroll(true),400);
  return()=>clearTimeout(settle);
 },[loading,restoreScroll]);

 function update(next:Partial<JShopBrowseState>){
  const scope=scopeRef.current;if(!scope)return;
  const state={...browseRef.current,...next,offset:0};
  saveJShopBrowse(scope,state);
  browseRef.current=state;setBrowse(state);restoreOffset.current=null;
  list.current?.scrollToOffset({offset:0,animated:false});
 }
 const favorite=useCallback(async(id:string)=>{
  const scope=scopeRef.current;if(!scope||favoriteBusy.current===scope||!favoritesReady)return;
  favoriteBusy.current=scope;setFavoriteError("");
  try{
   await setJShopFavorite(scope.owner,id,!savedIds.has(id),scope);
   if(scopeRef.current===scope)setFavorites(current=>savedIds.has(id)?current.filter(item=>item!==id):[...current,id]);
  }catch(e){if(scopeRef.current===scope)setFavoriteError(e instanceof Error?e.message:"No se pudo actualizar el favorito.");}
  finally{if(favoriteBusy.current===scope)favoriteBusy.current=null;}
 },[favoritesReady,savedIds]);
 const openItem=useCallback((id:string)=>router.push({pathname:"/jshop/item/[id]",params:{id}}),[]);
 const header=<View style={{gap:10,paddingBottom:10}}>
  <JShopTitle title="JShop" right={<View style={{flexDirection:"row",gap:2}}>
   <CompactNavigationSurface group/>
   <JShopIconButton navigationChrome icon="heart-outline" label="Mis guardados" onPress={()=>router.push("/jshop/favorites")}/>
   <JShopIconButton navigationChrome icon="ellipsis-horizontal" label="Menú JShop" onPress={()=>setMenuOpen(true)}/>
  </View>}/>
  <View style={{minHeight:JOBEEN_CONTROL.inputHeight,borderRadius:JOBEEN_CONTROL.inputRadius,backgroundColor:t.surface,borderWidth:1,borderColor:t.line,paddingLeft:13,flexDirection:"row",alignItems:"center",gap:8}}>
   <Ionicons name="search-outline" color={t.ink2} size={20}/>
   <TextInput accessibilityLabel="Buscar artículos o vendedores" autoCapitalize="none" returnKeyType="search"
    placeholder="Buscar artículos o vendedores" placeholderTextColor={t.ink2} value={filters.query}
    onChangeText={query=>update({filters:{...filters,query}})}
    style={{flex:1,minWidth:0,color:t.ink,fontSize:type.input,lineHeight:lineHeight.input,minHeight:JOBEEN_CONTROL.inputHeight}}/>
   {!!filters.query&&<JShopIconButton navigationChrome icon="close-circle" label="Borrar búsqueda" onPress={()=>update({filters:{...filters,query:""}})}/>}
  </View>
  <View style={{flexDirection:"row",gap:10}}>
   <JShopButton title="Vender" compact grow icon="add-circle-outline" onPress={()=>router.push("/jshop/publish")}/>
   <JShopButton title="Mis anuncios" compact grow secondary onPress={()=>router.push("/jshop/mine")}/>
  </View>
  <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"stretch",gap:4,borderBottomWidth:1,borderBottomColor:t.line,paddingBottom:4}}>
   <JShopIconButton toolbar icon="location-outline" caption="Ubicación" label={area?"Ubicación de búsqueda: "+area.city:"Elegir ubicación de búsqueda"} selected={!!area} onPress={()=>router.push("/jshop/location")}/>
   <JShopIconButton toolbar icon="options-outline" caption={filterCount?"Filtros ("+filterCount+")":"Filtros"} label={filterCount?"Filtros activos: "+filterCount:"Filtros"} selected={filterCount>0} onPress={()=>setFiltersOpen(true)}/>
   <JShopIconButton toolbar icon="map-outline" caption="Mapa" label="Mapa de artículos" onPress={()=>router.push("/jshop/map")}/>
   <JShopIconButton toolbar icon={grid?"list-outline":"grid-outline"} label={grid?"Ver en lista":"Ver en cuadrícula"} onPress={()=>update({view:grid?"list":"grid"})}/>
  </View>
  {!!(area||filters.category!=="Todo")&&<Text style={{color:t.ink2,fontSize:type.secondary}}>
   {[area&&area.city,filters.category!=="Todo"&&filters.category].filter(Boolean).join(" · ")}
  </Text>}
  {catalogue.length>=JSHOP_CATALOG_LIMIT&&<Text style={{color:t.ink2}}>Búsqueda en los últimos {JSHOP_CATALOG_LIMIT} anuncios cargados.</Text>}
  {!!favoriteError&&<Text accessibilityLiveRegion="polite" style={{color:t.ink2}}>{favoriteError}</Text>}
 </View>;

 if(!focused)return <View style={{flex:1,backgroundColor:t.bg}}/>;
 return <SafeAreaView edges={["top","left","right"]} style={{flex:1,backgroundColor:t.bg}}>
  <FlatList ref={list} data={rows} keyExtractor={row=>row[0].id} ListHeaderComponent={header}
   onLayout={event=>{viewportHeight.current=event.nativeEvent.layout.height;restoreScroll();}}
   onContentSizeChange={(_,value)=>{contentHeight.current=value;restoreScroll();}}
   onScrollBeginDrag={()=>{restoreOffset.current=null;}}
   onScroll={event=>{
    const scope=scopeRef.current;
    if(!scope||loading||restoreOffset.current!==null)return;
    const offset=Math.max(0,event.nativeEvent.contentOffset.y);
    if(offset===browseRef.current.offset)return;
    browseRef.current={...browseRef.current,offset};saveJShopBrowse(scope,browseRef.current);
   }}
   scrollEventThrottle={32} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
   initialNumToRender={6} maxToRenderPerBatch={6} windowSize={5}
   contentContainerStyle={{paddingHorizontal:16,paddingTop:16,paddingBottom:contentBottom+20,maxWidth:980,width:"100%",alignSelf:"center"}}
   ItemSeparatorComponent={()=> <View style={{height:10}}/>}
   renderItem={({item:row})=><View style={{flexDirection:"row",gap:10}}>
    {row.map(item=><View key={item.id} style={{flex:1,minWidth:0}}>
     <JShopItemCard grid={grid} item={item} onOpen={openItem}
      onFavorite={!verifiedScope||item.sellerId===owner||!favoritesReady?undefined:favorite} saved={savedIds.has(item.id)}/>
    </View>)}
    {grid&&row.length===1&&<View style={{flex:1}}/>}
   </View>}
   ListEmptyComponent={loading?<JShopListingSkeleton grid={grid} count={grid?4:3}/>:error?
    <JShopEmpty icon="cloud-offline-outline" title="No se pudo cargar JShop" description={error} action={{title:"Reintentar",onPress:()=>setReload(v=>v+1)}}/>:
    <JShopEmpty icon={filters.query||filterCount||area?"search-outline":"bag-handle-outline"} title={filters.query||filterCount||area?"No hay artículos para mostrar":"No hay artículos disponibles"}
     description={filters.query||filterCount?"Prueba otra búsqueda o modifica los filtros.":area?"Prueba otra zona o amplía el radio.":"Los artículos publicados aparecerán aquí."}
     action={filters.query||filterCount?{title:"Limpiar filtros",onPress:()=>update({filters:DEFAULT_JSHOP_FILTERS})}:area?{title:"Cambiar zona",onPress:()=>router.push("/jshop/location")}:undefined}/>}/>
  {filtersOpen&&<JShopFiltersSheet filters={filters} onClose={()=>setFiltersOpen(false)} onApply={value=>{update({filters:value});setFiltersOpen(false);}}/>}
  {menuOpen&&<Modal transparent visible presentationStyle="overFullScreen" animationType="fade" onRequestClose={()=>setMenuOpen(false)}>
   <SettingsDrawerViewport>
    <View style={{flex:1,flexDirection:"row",backgroundColor:jobeenModalTokens(theme).scrim}}>
     <Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú tocando fuera" style={{flex:1}} onPress={()=>setMenuOpen(false)}/>
     <View accessibilityViewIsModal style={{width:Math.min(width-32,360)}}>
      <SettingsDrawerSurface side="right">
       <SettingsDrawerHeader title="JShop" onClose={()=>setMenuOpen(false)}/>
       <SettingsDrawerSection>
        {menu.map(entry=><SettingsMenuRow key={entry.route} icon={entry.icon} title={entry.title} onPress={()=>{setMenuOpen(false);router.push(entry.route);}}/>)}
       </SettingsDrawerSection>
      </SettingsDrawerSurface>
     </View>
    </View>
   </SettingsDrawerViewport>
  </Modal>}
 </SafeAreaView>;
}

import {useIsFocused} from "@react-navigation/native";
import {router,Stack,useFocusEffect} from "expo-router";
import {useCallback,useEffect,useRef,useState} from "react";
import {ActivityIndicator,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {JShopLocationMap} from "../../components/JShopLocationMap";
import {JShopButton,JShopEmpty,JShopIconButton,JShopTitle} from "../../components/JShopUI";
import {SettingsMenuRow} from "../../components/SettingsMenuRow";
import {BottomSheet} from "../../components/social-ui";
import {JSHOP_CATALOG_LIMIT,loadJShopListingsNear} from "../../lib/jshop-api";
import {mapZoomForRadius} from "../../lib/jshop-geo";
import {readJShopLocation} from "../../lib/jshop-location";
import type {JShopPlace,MapPoint} from "../../lib/jshop-location-core";
import {filterJShopListings,formatJShopPrice,type JShopFilters} from "../../lib/jshop-model";
import {jshopMapQuery,jshopProductPins,type JShopMapSize,type JShopProductPin} from "../../lib/jshop-product-map";
import {readJShopBrowse} from "../../lib/jshop-session";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../../lib/message-session";
import {watchAttachmentScope} from "../../lib/private-attachment-android";
import {useTheme} from "../../state/ThemeProvider";
import {jobeenTokens} from "../../theme/jobeen";
import {useTabClearance} from "../../theme/navigation";
import {JOBEEN_TYPE} from "../../theme/typography";

type MapSearch={scope:MessageScope;area:JShopPlace;filters:JShopFilters};

export default function JShopMap(){
 const {theme}=useTheme(),t=jobeenTokens(theme),{contentBottom}=useTabClearance();
 const focused=useIsFocused();
 const scopeRef=useRef<MessageScope|null>(null);
 const [search,setSearch]=useState<MapSearch|null>(null);
 const [center,setCenter]=useState<MapPoint|null>(null),[zoom,setZoom]=useState(11);
 const [size,setSize]=useState<JShopMapSize|null>(null);
 const [pins,setPins]=useState<JShopProductPin[]>([]),[group,setGroup]=useState<JShopProductPin|null>(null);
 const [loadingZone,setLoadingZone]=useState(true),[loadingPins,setLoadingPins]=useState(false);
 const [zoneError,setZoneError]=useState(""),[pinError,setPinError]=useState("");
 const [limited,setLimited]=useState(false),[attempt,setAttempt]=useState(0);
 const request=useRef<AbortController|null>(null);
 const clear=useCallback(()=>{
  request.current?.abort();scopeRef.current=null;setSearch(null);setCenter(null);setSize(null);setPins([]);setGroup(null);
  setLimited(false);setLoadingZone(true);setLoadingPins(false);setZoneError("");setPinError("");
 },[]);
 useEffect(()=>watchAttachmentScope(()=>scopeRef.current,clear),[clear]);
 useFocusEffect(useCallback(()=>{
  let live=true;
  void(async()=>{
   try{
    const scope=await captureMessageScope();if(!live)return;
    scopeRef.current=scope;
    const area=await readJShopLocation(scope.owner,scope);
    await assertMessageScope(scope);if(!live||scopeRef.current!==scope)return;
    if(area){
     setCenter({lat:area.lat,lon:area.lon});setZoom(Math.round(mapZoomForRadius(area,area.radiusMiles??10)));
     setSearch({scope,area,filters:readJShopBrowse(scope).filters});
    }
   }catch{if(live)setZoneError("No se pudo cargar tu zona de búsqueda.");}
   finally{if(live)setLoadingZone(false);}
  })();
  return()=>{live=false;clear();};
 },[clear]));

 const onViewport=useCallback((next:JShopMapSize)=>setSize(prior=>
  prior?.width===next.width&&prior.height===next.height?prior:next),[]);
 useEffect(()=>{
  setPins([]);setGroup(null);setPinError("");setLimited(false);
  if(!focused||!search||!center||!size){setLoadingPins(false);return;}
  const viewport={...size,center,zoom},place=jshopMapQuery(search.area,viewport);
  if(!place){setLoadingPins(false);return;}
  const {scope,area,filters}=search,controller=new AbortController();
  request.current=controller;
  const valid=()=>!controller.signal.aborted&&scopeRef.current===scope;
  setLoadingPins(true);
  const timer=setTimeout(async()=>{
   try{
    const items=await loadJShopListingsNear(place,scope,controller.signal);
    await assertMessageScope(scope);if(!valid())return;
    setPins(jshopProductPins(filterJShopListings(items,filters),area,viewport));
    setLimited(items.length>=JSHOP_CATALOG_LIMIT);
   }catch{if(valid())setPinError("No se pudieron cargar los artículos del mapa.");}
   finally{if(valid())setLoadingPins(false);}
  },400);
  return()=>{clearTimeout(timer);controller.abort();};
 },[attempt,center,focused,search,size,zoom]);

 async function open(itemId:string){
  const scope=scopeRef.current;if(!scope)return;
  try{
   await assertMessageScope(scope);if(scopeRef.current!==scope)return;
   setGroup(null);router.push({pathname:"/jshop/item/[id]",params:{id:itemId}});
  }catch{if(scopeRef.current===scope)clear();}
 }
 if(!focused)return <View style={{flex:1,backgroundColor:t.bg}}/>;
 return <SafeAreaView edges={["top"]} style={{flex:1,backgroundColor:t.bg,paddingHorizontal:16,paddingBottom:contentBottom}}>
  <Stack.Screen options={{headerShown:false}}/>
  <JShopTitle title="Mapa de artículos" right={<JShopIconButton navigationChrome icon="close-outline" label="Cerrar mapa" onPress={()=>router.canGoBack()?router.back():router.replace("/(tabs)/shop")}/>}/>
  {loadingZone?<ActivityIndicator accessibilityLabel="Cargando zona" color={t.ink}/>:zoneError?
   <JShopEmpty icon="alert-circle-outline" title={zoneError} action={{title:"Volver",onPress:()=>router.canGoBack()?router.back():router.replace("/(tabs)/shop")}}/>:
   search&&center?<>
    <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
     <Text numberOfLines={2} style={{flex:1,color:t.ink2,fontSize:JOBEEN_TYPE.secondary}}>{search.area.city} · Ubicaciones aproximadas</Text>
     <JShopIconButton icon="location-outline" label="Cambiar zona de búsqueda" onPress={()=>router.push("/jshop/location")}/>
    </View>
    <JShopLocationMap center={center} zoom={zoom} radiusMiles={search.area.radiusMiles??10} showRadius={false} fluid
     onCenter={setCenter} onZoom={setZoom} onViewport={onViewport} productPins={pins}
     onPressProductPin={pin=>pin.items.length===1?void open(pin.items[0].id):setGroup(pin)}/>
    <View accessibilityLiveRegion="polite" style={{paddingVertical:7,minHeight:34}}>
     {pinError?<JShopButton compact secondary title="Reintentar artículos del mapa" onPress={()=>setAttempt(count=>count+1)}/>:
      <Text style={{color:t.ink2,fontSize:JOBEEN_TYPE.secondary}}>{loadingPins?"Buscando artículos…":
       limited?"Consulta limitada a "+JSHOP_CATALOG_LIMIT+" anuncios. Acerca el mapa para acotar.":
       pins.length?"Solo se muestran anuncios con ubicación pública.":"No hay artículos visibles con estos filtros."}</Text>}
    </View>
   </>:<JShopEmpty icon="map-outline" title="Elige una zona de búsqueda" description="Verás los artículos con ubicación pública dentro de tu radio."
    action={{title:"Elegir zona",onPress:()=>router.push("/jshop/location")}}/>}
  {group&&<BottomSheet visible title={group.label} onClose={()=>setGroup(null)}>
   <View style={{gap:8}}>{group.items.map(item=><SettingsMenuRow key={item.id} icon="bag-handle-outline" title={item.title} value={formatJShopPrice(item.price,item.currency)} onPress={()=>void open(item.id)}/>)}</View>
  </BottomSheet>}
 </SafeAreaView>;
}

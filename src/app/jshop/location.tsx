import {Ionicons} from "@expo/vector-icons";
import * as Location from "expo-location";
import {router,Stack,useFocusEffect} from "expo-router";
import {useCallback,useEffect,useRef,useState} from "react";
import {ActivityIndicator,KeyboardAvoidingView,Platform,Pressable,ScrollView,Text,TextInput,View} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {JShopButton} from "../../components/JShopUI";
import {confirmJShopPlace,findJShopPlaces,placeAtMapCenter} from "../../lib/jshop-geocode";
import {JSHOP_RADIUS_KM,jshopRadiusKm,jshopRadiusMiles,mapZoomForRadius} from "../../lib/jshop-geo";
import {readJShopLocation,saveJShopLocation} from "../../lib/jshop-location";
import type {JShopPlace,MapPoint} from "../../lib/jshop-location-core";
import {mapboxConfigured} from "../../lib/mapbox-config";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../../lib/message-session";
import {watchAttachmentScope} from "../../lib/private-attachment-android";
import {useTheme} from "../../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../../theme/control-metrics";
import {jobeenTokens} from "../../theme/jobeen";
import {jobeenModalTokens} from "../../theme/modals";
import {JOBEEN_TYPE} from "../../theme/typography";

export default function JShopLocationPicker(){
 const {theme}=useTheme(),t=jobeenTokens(theme),modal=jobeenModalTokens(theme),insets=useSafeAreaInsets();
 const [chosen,setChosen]=useState<JShopPlace|null>(null),[position,setPosition]=useState<MapPoint|null>(null);
 const [radius,setRadius]=useState(jshopRadiusKm()),[query,setQuery]=useState(""),[typing,setTyping]=useState(false);
 const [matches,setMatches]=useState<JShopPlace[]>([]),[searching,setSearching]=useState(false);
 const [busy,setBusy]=useState(false),[locating,setLocating]=useState(false),[error,setError]=useState(""),[initializing,setInitializing]=useState(true);
 const [saved,setSaved]=useState(false);
 const input=useRef<TextInput>(null),searchSeq=useRef(0),gpsRequest=useRef(0);
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0),saving=useRef(false);
 const clear=useCallback(()=>{
  revision.current++;searchSeq.current++;gpsRequest.current++;scopeRef.current=null;saving.current=false;
  setChosen(null);setPosition(null);setMatches([]);setQuery("");setTyping(false);setSaved(false);
  setLocating(false);setSearching(false);setBusy(false);setRadius(jshopRadiusKm());setError("");
 },[]);
 useEffect(()=>watchAttachmentScope(()=>scopeRef.current,clear),[clear]);
 useFocusEffect(useCallback(()=>{
  const generation=++revision.current;setInitializing(true);
  void(async()=>{try{
   const scope=await captureMessageScope(),area=await readJShopLocation(scope.owner,scope);
   await assertMessageScope(scope);if(revision.current!==generation)return;
   scopeRef.current=scope;
   if(area){setChosen(area);setSaved(true);setRadius(jshopRadiusKm(area.radiusMiles));setQuery(area.label);}
  }catch(e){if(revision.current===generation)setError(e instanceof Error?e.message:"No se pudo abrir la ubicación.");}
  finally{if(revision.current===generation)setInitializing(false);}})();
  return clear;
 },[clear]));

 async function centerOnDevice(){
  const scope=scopeRef.current;if(!scope||locating||saving.current)return;
  const request=++gpsRequest.current,valid=()=>scopeRef.current===scope&&request===gpsRequest.current;
  searchSeq.current++;setLocating(true);setSearching(false);setTyping(false);setMatches([]);setError("");
  try{
   await captureMessageScope(scope);if(!valid())return;
   let permission=await Location.getForegroundPermissionsAsync();if(!valid())return;
   if(!permission.granted)permission=await Location.requestForegroundPermissionsAsync();
   await assertMessageScope(scope);if(!valid())return;
   if(!permission.granted)throw Error("No se autorizó la ubicación. Puedes elegir una ciudad manualmente.");
   if(!await Location.hasServicesEnabledAsync())throw Error("Activa la ubicación del teléfono e inténtalo de nuevo.");
   if(!valid())return;
   const {coords:{latitude,longitude}}=await Location.getCurrentPositionAsync({accuracy:Location.Accuracy.Balanced});
   await assertMessageScope(scope);if(!valid())return;
   if(!Number.isFinite(latitude)||!Number.isFinite(longitude))throw Error("No se pudo obtener la posición del dispositivo.");
   input.current?.blur();setPosition({lat:Number(latitude.toFixed(2)),lon:Number(longitude.toFixed(2))});
   setChosen(null);setQuery("Ubicación actual");
  }catch(e){if(valid())setError(e instanceof Error?e.message:"No se pudo obtener tu ubicación.");}
  finally{if(valid())setLocating(false);}
 }

 const choose=useCallback((place:JShopPlace)=>{
  if(!scopeRef.current||saving.current)return;
  gpsRequest.current++;searchSeq.current++;setLocating(false);setSearching(false);input.current?.blur();
  setChosen(place);setPosition(null);setTyping(false);setMatches([]);setQuery(place.label);setError("");
 },[]);
 const search=useCallback(async(value:string,selectFirst:boolean)=>{
  const scope=scopeRef.current;if(!scope||saving.current||value.trim().length<(mapboxConfigured?3:2))return;
  const n=++searchSeq.current,valid=()=>scopeRef.current===scope&&n===searchSeq.current;
  setSearching(true);setError("");
  try{
   await captureMessageScope(scope);if(!valid())return;
   const found=await findJShopPlaces(value);await assertMessageScope(scope);if(!valid())return;
   if(selectFirst&&found.length){choose(found[0]);return;}
   setMatches(found.slice(0,5));
   if(!found.length)setError("No encontramos esa ubicación. Prueba ciudad, estado y país.");
  }catch(e){if(valid())setError(e instanceof Error?e.message:"No se pudo buscar la ubicación.");}
  finally{if(valid())setSearching(false);}
 },[choose]);
 useEffect(()=>{
  if(!mapboxConfigured||!typing||query.trim().length<3)return;
  const timer=setTimeout(()=>void search(query,false),420);
  return()=>clearTimeout(timer);
 },[query,typing,search]);

 async function apply(remove=false){
  const scope=scopeRef.current,point=chosen??position;
  if(!scope||saving.current||(!remove&&(typing||!point)))return;
  const valid=()=>scopeRef.current===scope;
  saving.current=true;setBusy(true);setError("");gpsRequest.current++;searchSeq.current++;setLocating(false);setSearching(false);
  try{
   await captureMessageScope(scope);if(!valid())return;
   if(remove)await saveJShopLocation(scope.owner,null,scope);
   else if(point){
    const lat=Number(point.lat.toFixed(2)),lon=Number(point.lon.toFixed(2));
    const miles=jshopRadiusMiles(radius),zoom=mapZoomForRadius({lat,lon},miles,300);
    const place=chosen??(mapboxConfigured?{city:"",label:"",lat,lon,zoom}:await placeAtMapCenter(lat,lon));
    if(!valid())return;
    const confirmed=await confirmJShopPlace({...place,lat,lon,zoom});
    await assertMessageScope(scope);if(!valid())return;
    await saveJShopLocation(scope.owner,{...confirmed,lat,lon,zoom,radiusMiles:miles},scope);
   }
   await assertMessageScope(scope);if(valid())router.back();
  }catch(e){if(valid())setError(e instanceof Error?e.message:"No se pudo guardar la zona de búsqueda.");}
  finally{if(valid()){saving.current=false;setBusy(false);}}
 }
 return <>
  <Stack.Screen options={{headerShown:false,presentation:"transparentModal",animation:"slide_from_bottom"}}/>
  <KeyboardAvoidingView behavior={Platform.OS==="ios"?"padding":undefined} style={{flex:1,backgroundColor:modal.scrim,justifyContent:"flex-end"}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Cerrar sin guardar" onPress={()=>router.back()} style={{flex:1}}/>
   <View accessibilityViewIsModal style={{maxHeight:"90%",backgroundColor:modal.surface,borderTopLeftRadius:modal.radius.sheet,
    borderTopRightRadius:modal.radius.sheet,paddingBottom:Math.max(10,insets.bottom)}}>
    <View style={{paddingHorizontal:16,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
     <Text accessibilityRole="header" style={{fontSize:JOBEEN_TYPE.modalTitle,fontWeight:"800",color:modal.text}}>Ubicación</Text>
     <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={()=>router.back()}
      style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
      <Ionicons name="close" size={24} color={t.ink}/>
     </Pressable>
    </View>
    <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingHorizontal:16,paddingBottom:8,gap:12}}>
     <View style={{minHeight:JOBEEN_CONTROL.inputHeight,borderRadius:JOBEEN_CONTROL.inputRadius,backgroundColor:t.surface,borderColor:t.outline,borderWidth:1,
      flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:8}}>
      <Ionicons name="search-outline" size={20} color={t.ink2}/>
      <TextInput ref={input} accessibilityLabel="Buscar ubicación" value={query} editable={!busy&&!initializing}
       onChangeText={value=>{gpsRequest.current++;searchSeq.current++;setLocating(false);setSearching(false);setTyping(true);
        setQuery(value);setChosen(null);setPosition(null);setMatches([]);setError("");}}
       onSubmitEditing={()=>void search(query,true)} returnKeyType="search" placeholder="Buscar ciudad o zona" placeholderTextColor={t.ink2}
       style={{flex:1,minWidth:0,minHeight:JOBEEN_CONTROL.inputHeight,color:t.ink,fontSize:JOBEEN_TYPE.input}}/>
      {searching?<ActivityIndicator accessibilityLabel="Buscando ubicación" size="small" color={t.ink2}/>:
       !!query&&typing&&<Pressable accessibilityRole="button" accessibilityLabel="Buscar ciudad o zona"
        onPress={()=>void search(query,true)} style={{minWidth:48,minHeight:48,alignItems:"center",justifyContent:"center"}}>
        <Ionicons name="arrow-forward-outline" size={20} color={t.ink}/>
       </Pressable>}
     </View>
     {typing&&matches.map((place,index)=><Pressable key={place.label+"-"+index} accessibilityRole="button" onPress={()=>choose(place)}
      style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:8}}>
      <Ionicons name="location-outline" color={t.ink2} size={19}/>
      <Text style={{flex:1,color:t.ink}}>{place.label}</Text>
     </Pressable>)}
     <JShopButton title={locating?"Buscando tu ubicación…":"Usar mi ubicación actual"} secondary icon="navigate-outline"
      disabled={!scopeRef.current||locating||busy||initializing} onPress={()=>void centerOnDevice()}/>
     <Text accessibilityRole="header" style={{color:t.ink,fontWeight:"700"}}>Radio de búsqueda</Text>
     <View style={{flexDirection:"row",flexWrap:"wrap",gap:6}}>
      {JSHOP_RADIUS_KM.map(km=><Pressable key={km} accessibilityRole="radio" accessibilityLabel={km+" km"} accessibilityState={{checked:radius===km}} aria-checked={radius===km}
       disabled={busy} onPress={()=>setRadius(km)} style={{minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,alignItems:"center",paddingHorizontal:10,justifyContent:"center",
        borderRadius:JOBEEN_CONTROL.buttonRadius,backgroundColor:radius===km?t.ink:t.cream}}>
       <Text style={{color:radius===km?t.bg:t.ink}}>{km} km</Text>
      </Pressable>)}
     </View>
     {!!error&&<Text accessibilityLiveRegion="polite" style={{color:t.ink2}}>{error}</Text>}
     {saved&&<JShopButton title="Quitar zona de búsqueda" secondary disabled={busy} onPress={()=>void apply(true)}/>}
     <JShopButton title={busy?"Guardando…":"Aplicar"} disabled={typing||(!chosen&&!position)||busy||initializing} onPress={()=>void apply()}/>
    </ScrollView>
   </View>
  </KeyboardAvoidingView>
 </>;
}

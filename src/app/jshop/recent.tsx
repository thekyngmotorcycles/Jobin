import {useIsFocused} from "@react-navigation/native";
import {router,Stack} from "expo-router";
import {useCallback,useEffect,useRef,useState} from "react";
import {FlatList,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {JShopEmpty,JShopIconButton,JShopItemCard,JShopTitle} from "../../components/JShopUI";
import {JShopListingSkeleton} from "../../components/JShopListingSkeleton";
import {loadJShopListingsByIds} from "../../lib/jshop-api";
import type {JShopListing} from "../../lib/jshop-model";
import {readJShopViews} from "../../lib/jshop-session";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../../lib/message-session";
import {watchAttachmentScope} from "../../lib/private-attachment-android";
import {useTheme} from "../../state/ThemeProvider";
import {jobeenTokens} from "../../theme/jobeen";
import {useTabClearance} from "../../theme/navigation";

export default function JShopRecentlyViewed(){
 const {theme}=useTheme(),t=jobeenTokens(theme),{contentBottom}=useTabClearance();
 const focused=useIsFocused();
 const scopeRef=useRef<MessageScope|null>(null),request=useRef<AbortController|null>(null);
 const [items,setItems]=useState<JShopListing[]>([]);
 const [loading,setLoading]=useState(true),[failed,setFailed]=useState(false),[attempt,setAttempt]=useState(0);
 const clear=useCallback(()=>{
  request.current?.abort();scopeRef.current=null;setItems([]);setLoading(true);setFailed(false);
 },[]);
 useEffect(()=>watchAttachmentScope(()=>scopeRef.current,clear),[clear]);
 useEffect(()=>{
  if(!focused)return;
  const controller=new AbortController();request.current=controller;
  setLoading(true);setFailed(false);
  void(async()=>{
   try{
    const scope=await captureMessageScope();if(controller.signal.aborted)return;
    scopeRef.current=scope;
    const ids=await readJShopViews(scope);
    const authorized=await loadJShopListingsByIds(ids,scope,false,controller.signal);
    await assertMessageScope(scope);
    if(!controller.signal.aborted&&scopeRef.current===scope)setItems(authorized);
   }catch{if(!controller.signal.aborted)setFailed(true);}
   finally{if(!controller.signal.aborted)setLoading(false);}
  })();
  return clear;
 },[attempt,clear,focused]);

 async function open(id:string){
  const scope=scopeRef.current;if(!scope)return;
  try{
   await assertMessageScope(scope);
   if(scopeRef.current===scope)router.push({pathname:"/jshop/item/[id]",params:{id}});
  }catch{if(scopeRef.current===scope)clear();}
 }
 if(!focused)return <View style={{flex:1,backgroundColor:t.bg}}/>;
 return <SafeAreaView edges={["top"]} style={{flex:1,backgroundColor:t.bg}}>
  <Stack.Screen options={{headerShown:false}}/>
  <FlatList data={items} keyExtractor={item=>item.id}
   initialNumToRender={5} windowSize={5} contentContainerStyle={{paddingHorizontal:16,paddingBottom:contentBottom,gap:8}}
   ListHeaderComponent={<JShopTitle title="Vistos recientemente" right={<JShopIconButton navigationChrome icon="close-outline" label="Cerrar historial" onPress={()=>router.canGoBack()?router.back():router.replace("/(tabs)/shop")}/>}/>}
   ListEmptyComponent={loading?<JShopListingSkeleton/>:failed?<JShopEmpty icon="alert-circle-outline" title="No se pudo cargar el historial"
    action={{title:"Reintentar",onPress:()=>setAttempt(current=>current+1)}}/>:
    <JShopEmpty icon="time-outline" title="Todavía no hay artículos vistos" description="Aquí aparecerán los anuncios que abras durante esta sesión."/>}
   renderItem={({item})=><JShopItemCard item={item} onOpen={()=>void open(item.id)}/>}/>
 </SafeAreaView>;
}

import {previewSecuredPhoto,watchAttachmentScope} from "../../../lib/private-attachment-android";
import {useIsFocused} from "@react-navigation/native";
import {Ionicons} from "@expo/vector-icons";
import {router,Stack,useFocusEffect,useLocalSearchParams} from "expo-router";
import * as Linking from "expo-linking";
import {useCallback,useEffect,useRef,useState} from "react";
import {ActivityIndicator,AppState,Image,Pressable,Text,View} from "react-native";
import {useAuthSessionKey} from "../../../components/AuthGate";
import {JobeenNoticeDialog} from "../../../components/JobeenNoticeDialog";
import {JShopButton,JShopEmpty,JShopIconButton,JShopPage,JShopPhoto,JShopTitle} from "../../../components/JShopUI";
import {PublicProfileAvatar} from "../../../components/PublicProfileAvatar";
import {JobeenShareSheet} from "../../../components/JCardShareSheet";
import {deleteJShopDraft,readJShopDrafts} from "../../../lib/jshop-local";
import {deleteJShopListing,loadJShopFavoriteIds,loadJShopListing,setJShopFavorite,setJShopListingStatus} from "../../../lib/jshop-api";
import {formatJShopPrice,type JShopDraft,type JShopListing} from "../../../lib/jshop-model";
import {recordJShopView} from "../../../lib/jshop-session";
import {startJShopConversation} from "../../../lib/jshop-messaging";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../../../lib/message-session";
import {useTheme} from "../../../state/ThemeProvider";
import {jobeenTokens} from "../../../theme/jobeen";

export default function JShopItemDetail(){
 const {id}=useLocalSearchParams<{id:string}>();
 const session=useAuthSessionKey();
 return session&&typeof id==="string"?<JShopItemScreen key={session+":"+id} id={id} session={session}/>:null;
}
function JShopItemScreen({id,session}:{id:string;session:string}){
 const focused=useIsFocused();
 const {theme}=useTheme();const t=jobeenTokens(theme);
 const scopeRef=useRef<MessageScope|null>(null);
 const [viewer,setViewer]=useState("");
 const [item,setItem]=useState<JShopListing|JShopDraft|null>(null);
 const [saved,setSaved]=useState(false);
 const [favoriteState,setFavoriteState]=useState<"checking"|"ready"|"error">("checking");
 const [selectedPhoto,setSelectedPhoto]=useState(0);
 const selectedPublicPhoto=useRef<string|null>(null);
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [shareOpen,setShareOpen]=useState(false);
 const [deleteIntent,setDeleteIntent]=useState<{origin:MessageScope;targetId:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const [resume,setResume]=useState(0);
 const resumeRevision=useRef(0);
 useEffect(()=>watchAttachmentScope(()=>scopeRef.current,()=>{
  scopeRef.current=null;selectedPublicPhoto.current=null;setDeleteIntent(null);setItem(null);setViewer("");setShareOpen(false);
 }),[]);
 useFocusEffect(useCallback(()=>{
  let live=AppState.currentState!=="background";const controller=new AbortController();
  const current=()=>live&&resume===resumeRevision.current;
  scopeRef.current=null;setLoading(true);setError("");setBusy(false);setItem(null);setViewer("");setSaved(false);setFavoriteState("checking");setShareOpen(false);
  let background=!live;
  const app=AppState.addEventListener("change",state=>{
   if(state==="background"){
    background=true;live=false;controller.abort();scopeRef.current=null;selectedPublicPhoto.current=null;
    setItem(null);setViewer("");setShareOpen(false);setDeleteIntent(null);setLoading(true);
   }else if(state==="active"&&background){
    background=false;setResume(++resumeRevision.current);
   }
  });
  if(live)void(async()=>{
   try{
    const scope=await captureMessageScope();
    if(!current()||scope.session!==session)return;
    scopeRef.current=scope;
    const user=scope.owner;
    const drafts=await readJShopDrafts(user,scope).catch(async()=>{
     await assertMessageScope(scope);return [];
    });
    let found:JShopListing|JShopDraft|null=drafts.find(row=>row.id===id)??null;
    if(found&&"ownerId" in found){
     const photos:string[]=[];
     for(const file of found.privatePhotos??[]){
      try{photos.push(await previewSecuredPhoto(scope,"draft-photo",file));}catch{await assertMessageScope(scope);}
     }
     found={...found,photos};
    }else found=await loadJShopListing(id,scope);
    await assertMessageScope(scope);
    if(!current()||scopeRef.current!==scope)return;
    // Restore the same published photo only if it is still in the verified listing.
    // Never keep a draft photo URI or show content while revalidating the listing.
    const previousPhoto=selectedPublicPhoto.current;
    const retainedPhoto=previousPhoto&&found&&!("ownerId" in found)&&found.status==="published"?found.photos.indexOf(previousPhoto):-1;
    if(retainedPhoto<0)selectedPublicPhoto.current=null;
    setViewer(user);setItem(found);setSelectedPhoto(Math.max(0,retainedPhoto));setLoading(false);
    // A favorite is not part of the authorization or the first paint.
    if(found&&!("ownerId" in found)&&found.sellerId!==user){
     void loadJShopFavoriteIds(user,scope,controller.signal).then(favorites=>{
      if(current()&&scopeRef.current===scope){setSaved(favorites.includes(id));setFavoriteState("ready");}
     }).catch(()=>{
      if(current()&&scopeRef.current===scope)setFavoriteState("error");
     });
    }
   }catch(e){if(current()){selectedPublicPhoto.current=null;setItem(null);setError(e instanceof Error?e.message:"No se pudo abrir el artículo.");}}
   finally{if(current())setLoading(false);}
  })();
  return()=>{app.remove();live=false;controller.abort();scopeRef.current=null;setItem(null);setViewer("");setSaved(false);setShareOpen(false);setDeleteIntent(null);};
 },[id,session,resume]));
 const listing=item&&!('ownerId' in item)?item:null;
 const draft=item&&'ownerId' in item?item:null;
 const openedId=listing?.id;
 useEffect(()=>{
  const scope=scopeRef.current;
  if(!focused||!scope||loading||!openedId||openedId!==id)return;
  try{recordJShopView(scope,openedId);}catch{/* The session closed while leaving the detail. */}
 },[focused,id,loading,openedId]);
 const owner=!!listing&&viewer===listing.sellerId;
 const operation=useRef(false);
 async function changeStatus(status:"published"|"paused"|"sold"){
  const scope=scopeRef.current;
  if(!scope||scope.owner!==viewer||!listing||!owner||operation.current)return;
  operation.current=true;setBusy(true);
  try{await setJShopListingStatus(viewer,listing.id,status,scope);await assertMessageScope(scope);
   if(scopeRef.current===scope){setItem({...listing,status});setError("");}}
  catch(e){if(scopeRef.current===scope)setError(e instanceof Error?e.message:"No se pudo cambiar el estado.");}
  finally{operation.current=false;if(scopeRef.current===scope)setBusy(false);}
 }
 async function toggleFavorite(){
  const scope=scopeRef.current;
  if(!scope||scope.owner!==viewer||!listing||owner||favoriteState!=="ready"||operation.current)return;
  operation.current=true;setBusy(true);
  try{await setJShopFavorite(viewer,listing.id,!saved,scope);await assertMessageScope(scope);
   if(scopeRef.current===scope){setSaved(!saved);setError("");}}
  catch(e){if(scopeRef.current===scope)setError(e instanceof Error?e.message:"No se pudo actualizar el favorito.");}
  finally{operation.current=false;if(scopeRef.current===scope)setBusy(false);}
 }
 async function deleteItem(origin:MessageScope,targetId:string){
  if(scopeRef.current!==origin||origin.owner!==viewer||!item||item.id!==targetId||operation.current)return;operation.current=true;setBusy(true);
  try{
   await captureMessageScope(origin);if(scopeRef.current!==origin)return;
   if(draft)await deleteJShopDraft(viewer,draft.id,origin);
   else if(listing&&owner)await deleteJShopListing(viewer,listing,origin);
   else throw Error("No tienes permiso para eliminar este artículo.");
   await assertMessageScope(origin);if(scopeRef.current===origin)router.replace("/jshop/mine");
  }catch(e){if(scopeRef.current===origin)setError(e instanceof Error?e.message:"No se pudo eliminar el anuncio.");}
  finally{operation.current=false;if(scopeRef.current===origin)setBusy(false);}
 }
 const requestDelete=()=>{
  const origin=scopeRef.current,targetId=item?.id;
  if(!origin||origin.owner!==viewer||!targetId||(!draft&&!owner)||operation.current)return;
  setDeleteIntent({origin,targetId});
 };
 async function contactSeller(){
  const scope=scopeRef.current;
  if(!scope||!listing||owner||operation.current||scope.owner!==viewer)return;
  operation.current=true;setBusy(true);setError("");
  try{
   const conversation=await startJShopConversation(listing,scope);
   if(scopeRef.current!==scope)return;
   router.push({pathname:"/message",params:{user:listing.sellerId,name:listing.sellerName,conversation:conversation.id}});
  }catch(e){if(scopeRef.current===scope)setError(e instanceof Error?e.message:"No se pudo abrir la conversación con el vendedor.");}
  finally{operation.current=false;if(scopeRef.current===scope)setBusy(false);}
 }
 function share(){if(listing){setError("");setShareOpen(true);}}
 return <>
  <Stack.Screen options={{title:"Detalle del artículo"}}/>
  <JShopPage>
   {loading?<ActivityIndicator color={t.yellow}/>:item?<>
    {draft&&<JShopTitle title="Vista previa" subtitle="Borrador privado, visible solo desde esta cuenta."/>}
    <JShopPhoto uri={item.photos[selectedPhoto]} large publicThumbnail={listing?.status==="published"&&selectedPhoto===0}/>
    {item.photos.length>1&&<View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
     {item.photos.map((photo,index)=><Pressable key={photo+"-"+index} accessibilityRole="button" accessibilityLabel={"Ver foto "+(index+1)} accessibilityState={{selected:selectedPhoto===index}}
      onPress={()=>{selectedPublicPhoto.current=listing?.status==="published"?photo:null;setSelectedPhoto(index);}} style={{width:65,height:65,borderWidth:selectedPhoto===index?2:1,borderColor:selectedPhoto===index?t.yellow:t.line,borderRadius:12,overflow:"hidden"}}>
      <Image source={{uri:photo}} style={{width:"100%",height:"100%"}} resizeMode="cover"/>
     </Pressable>)}
    </View>}
    <View style={{gap:8}}>
     <Text style={{fontSize:23,fontWeight:"800",color:t.ink}}>{item.title}</Text>
     <Text style={{fontSize:21,fontWeight:"800",color:t.ink}}>{formatJShopPrice(item.price,item.currency)}</Text>
     <View style={{flexDirection:"row",alignItems:"center",gap:7,flexWrap:"wrap"}}>
      <View style={{backgroundColor:t.cream,paddingHorizontal:11,paddingVertical:7,borderRadius:14}}>
       <Text style={{color:t.ink,fontWeight:"700",fontSize:12}}>{item.category}</Text>
      </View>
      <View style={{backgroundColor:t.surface,paddingHorizontal:11,paddingVertical:7,borderRadius:14,borderWidth:1,borderColor:t.line}}>
       <Text style={{color:t.ink,fontSize:12}}>{item.condition}</Text>
      </View>
      {!!listing&&listing.status!=="published"&&<Text style={{color:t.ink,fontWeight:"800"}}>{listing.status==="sold"?"Vendido":"Pausado"}</Text>}
     </View>
     {!!item.location&&<View style={{flexDirection:"row",alignItems:"center",gap:7}}>
      <Ionicons name="location-outline" size={18} color={t.ink2}/><Text style={{color:t.ink2}}>{item.location}</Text>
     </View>}
    </View>
    <View style={{padding:15,borderRadius:20,backgroundColor:t.surface,borderWidth:1,borderColor:t.line,gap:10}}>
     <Text style={{fontSize:16,fontWeight:"800",color:t.ink}}>Descripción</Text>
     <Text style={{fontSize:14,lineHeight:21,color:item.description?t.ink:t.ink2}}>{item.description||"Todavía no hay descripción."}</Text>
    </View>
    <View style={{padding:15,borderRadius:20,backgroundColor:t.surface,borderWidth:1,borderColor:t.line,gap:12}}>
     <Text style={{fontSize:16,fontWeight:"800",color:t.ink}}>Vendedor</Text>
     <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
      <PublicProfileAvatar userId={listing?.sellerId??viewer} name={listing?.sellerName??"Mi cuenta"} size={48}/>
      <View style={{flex:1,gap:3}}>
       <Text style={{color:t.ink,fontWeight:"700"}}>{listing?.sellerName??"Mi cuenta"}</Text>
       <Text style={{color:t.ink2,fontSize:12}}>{listing?.sellerHandle?"@"+listing.sellerHandle:"Perfil profesional Jobeen"}</Text>
      </View>
     </View>
     <JShopButton title={draft||owner?"Ver mi JCard":"Ver JCard"} secondary icon="id-card-outline"
      onPress={()=>draft||owner?router.push("/(tabs)/profile"):router.push({pathname:"/jcard",params:{user:listing?.sellerId??""}})}/>
    </View>
    {draft?<View style={{gap:9}}>
     <JShopButton title="Editar borrador" icon="create-outline" onPress={()=>router.push({pathname:"/jshop/publish",params:{draft:draft.id}})}/>
     <JShopButton title={busy?"Eliminando...":"Eliminar borrador"} secondary icon="trash-outline" disabled={busy} onPress={requestDelete}/>
     <Text style={{color:t.ink2,fontSize:12,lineHeight:19}}>Este borrador no está publicado. Entrá en Editar borrador para publicarlo.</Text>
    </View>:owner&&listing?<View style={{gap:9}}>
     <JShopTitle title="Administrar anuncio" subtitle="Solo vos puedes modificar su estado."/>
     {listing.status==="published"?<>
      <JShopButton title="Pausar anuncio" secondary icon="pause-circle-outline" disabled={busy} onPress={()=>void changeStatus("paused")}/>
      <JShopButton title="Marcar como vendido" secondary icon="checkmark-circle-outline" disabled={busy} onPress={()=>void changeStatus("sold")}/>
     </>:<JShopButton title="Volver a publicar" icon="refresh-outline" disabled={busy} onPress={()=>void changeStatus("published")}/>}
     <JShopButton title="Eliminar anuncio" secondary icon="trash-outline" disabled={busy} onPress={requestDelete}/>
    </View>:listing&&<View style={{gap:10}}>
     <JShopButton title={busy?"Abriendo chat...":"Contactar vendedor"} icon="chatbubble-ellipses-outline" disabled={listing.status!=="published"||busy}
      onPress={()=>void contactSeller()}/>
     <View style={{flexDirection:"row",justifyContent:"space-around",gap:12}}>
      <JShopIconButton icon={saved?"heart":"heart-outline"} label={favoriteState==="checking"?"Comprobando guardados":favoriteState==="error"?"Guardados no disponibles":saved?"Quitar de guardados":"Guardar artículo"} disabled={favoriteState!=="ready"||busy} selected={saved} onPress={()=>void toggleFavorite()}/>
      <JShopIconButton icon="share-social-outline" label="Compartir artículo" onPress={()=>void share()}/>
      <JShopIconButton icon="flag-outline" label="Denunciar artículo"
       onPress={()=>router.push({pathname:"/jshop/report",params:{listing:listing.id}})}/>
     </View>
    </View>}
    {!!error&&<Text accessibilityLiveRegion="polite" style={{color:t.ink,fontWeight:"600"}}>{error}</Text>}
    <View style={{borderRadius:18,padding:14,backgroundColor:t.cream,gap:5}}>
     <Text style={{color:t.ink,fontWeight:"700"}}>Compra entre usuarios</Text>
     <Text style={{color:t.ink2,fontSize:12,lineHeight:18}}>JShop permite descubrir artículos y contactar vendedores. No procesa cobros ni garantiza transacciones. Evitá adelantos de dinero y verifica el producto y al vendedor.</Text>
    </View>
   </>:<JShopEmpty icon="alert-circle-outline" title="Artículo no disponible"
    description="El anuncio no existe, no está publicado o no pertenece a esta cuenta."
    action={{title:"Volver a JShop",onPress:()=>router.replace("/(tabs)/shop")}}/>}
   {!!error&&!item&&<Text accessibilityLiveRegion="polite" style={{color:t.ink}}>{error}</Text>}
  </JShopPage>
  {deleteIntent&&scopeRef.current===deleteIntent.origin&&item?.id===deleteIntent.targetId&&
   <JobeenNoticeDialog visible title={draft?"Eliminar borrador":"Eliminar anuncio"} description="Esta acción no se puede deshacer."
    tone="danger" confirmLabel="Eliminar" onCancel={()=>setDeleteIntent(null)}
    onConfirm={()=>{setDeleteIntent(null);void deleteItem(deleteIntent.origin,deleteIntent.targetId);}} busy={busy}/>}
 <JobeenShareSheet visible={shareOpen} onClose={()=>setShareOpen(false)} theme={theme} label={listing?.title??"Artículo"}
  contentTitle="Compartir artículo" link={listing?Linking.createURL("/jshop/item/"+listing.id):""}
  contentMessage={listing?listing.title+" · "+formatJShopPrice(listing.price,listing.currency)+"\n"+Linking.createURL("/jshop/item/"+listing.id):""}
  onError={setError}/>
 </>;
}

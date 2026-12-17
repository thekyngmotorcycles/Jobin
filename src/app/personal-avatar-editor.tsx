import {Button,PageState,useUi} from "../components/ui";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {IconButton} from "../components/social-ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {avatarEditorColors} from "../theme/jcard";
import {avatarEditorFrame,avatarEditorLayout,avatarEditorCrop,JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO} from "../lib/avatar-editor-geometry";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {ActivityIndicator,Animated,useWindowDimensions,FlatList,Image,PanResponder,Pressable,StyleSheet,Text,View} from "react-native";
import {useLocalSearchParams,useRouter} from "expo-router";
import {EMPTY_BUSINESS_CARD,writeScopedBusinessCard} from "../lib/business-card-cache";
import {readCloudBusiness,writeCloudBusiness} from "../lib/jcard-cloud";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {uploadBusinessPhoto} from "../lib/business-media";
import type {BusinessCardData} from "../lib/jcard";
import {Ionicons} from "@expo/vector-icons";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import * as MediaLibrary from "expo-media-library";
import * as ImageManipulator from "expo-image-manipulator";
import {uploadPersonalJCardPhoto} from "../lib/personal-jcard-photo";

type Photo=MediaLibrary.Asset;
export default function PersonalAvatarEditor(){
 const router=useRouter();
 const {target}=useLocalSearchParams<{target?:string}>();
 const businessAvatar=target==="business";
 const {s:ui,colors}=useUi();
 const {width,height}=useWindowDimensions();
 const insets=useSafeAreaInsets();
 const topInset=Math.max(insets.top,16);
 // Leave the gallery handle and one touch target accessible on short screens.
 const availableHeight=height-topInset-insets.bottom-64-68-JOBEEN_CONTROL.touchTarget-40;
 const heightRatio=businessAvatar?1:JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO;
 const size=Math.max(JOBEEN_CONTROL.touchTarget,Math.min(width-40-insets.left-insets.right,360,Math.floor(availableHeight/heightRatio)));
 const frame=useMemo(()=>avatarEditorFrame(size,businessAvatar),[size,businessAvatar]);
 const previewExtent=frame.height+40;
 const [photos,setPhotos]=useState<Photo[]>([]);
 const [albums,setAlbums]=useState<MediaLibrary.Album[]>([]);
 const [album,setAlbum]=useState<MediaLibrary.Album|null>(null);
 const [albumMenu,setAlbumMenu]=useState(false);
 const [galleryExpanded,setGalleryExpanded]=useState(false);
 const previewHeight=useRef(new Animated.Value(previewExtent)).current;
 const galleryExpandedRef=useRef(false);
 useEffect(()=>{previewHeight.setValue(galleryExpandedRef.current?0:previewExtent);},[previewHeight,previewExtent]);
 const dragStartHeight=useRef(previewExtent);
 const setGalleryOpen=useCallback((open:boolean)=>{galleryExpandedRef.current=open;setGalleryExpanded(open);setAlbumMenu(false);Animated.spring(previewHeight,{toValue:open?0:previewExtent,useNativeDriver:false,tension:90,friction:12}).start();},[previewHeight,previewExtent]);
 const galleryDrag=useMemo(()=>PanResponder.create({onMoveShouldSetPanResponder:(_,g)=>Math.abs(g.dy)>4,onPanResponderGrant:()=>{dragStartHeight.current=galleryExpandedRef.current?0:previewExtent;},onPanResponderMove:(_,g)=>{previewHeight.setValue(Math.max(0,Math.min(previewExtent,dragStartHeight.current+g.dy)));},onPanResponderRelease:(_,g)=>{setGalleryOpen(g.dy< -45?true:g.dy>45?false:galleryExpandedRef.current);},onPanResponderTerminate:()=>setGalleryOpen(galleryExpandedRef.current)}),[previewHeight,previewExtent,setGalleryOpen]);
 const [loadingAlbum,setLoadingAlbum]=useState(false);
 const [selected,setSelected]=useState<Photo|null>(null);
 const [galleryStatus,setGalleryStatus]=useState<"loading"|"denied"|"failed"|"ready">("loading");
 const [notice,setNotice]=useState<{title:string;description:string}|null>(null);
 const [busy,setBusy]=useState(false);
 const [editorScope,setEditorScope]=useState<MessageScope|null>(null);
 const editorLive=useRef(false),saveGuard=useRef(false);
 useEffect(()=>{let live=true;editorLive.current=true;void captureMessageScope().then(scope=>{if(live)setEditorScope(scope);}).catch(()=>{});return()=>{live=false;editorLive.current=false;};},[]);
 const [zoom,setZoom]=useState(1);
 const [offset,setOffset]=useState({x:0,y:0});
 const dimensions=useMemo(()=>({width:selected?.width||size,height:selected?.height||size}),[selected?.width,selected?.height,size]);
 const offsetRef=useRef(offset);offsetRef.current=offset;
 const zoomRef=useRef(zoom);zoomRef.current=zoom;
 const gesture=useRef({x:0,y:0,zoom:1,distance:0,centerX:0,centerY:0});
 const pan=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>true,
  onMoveShouldSetPanResponder:()=>true,
  onPanResponderGrant:(event)=>{
   const touches=event.nativeEvent.touches;
   const a=touches[0],b=touches[1];
   gesture.current={x:offsetRef.current.x,y:offsetRef.current.y,zoom:zoomRef.current,
    distance:a&&b?Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY):0,
    centerX:a&&b?(a.pageX+b.pageX)/2:0,centerY:a&&b?(a.pageY+b.pageY)/2:0};
  },
  onPanResponderMove:(event,g)=>{
   const touches=event.nativeEvent.touches;
   if(touches.length>=2){
    const [a,b]=touches;
    const distance=Math.hypot(a.pageX-b.pageX,a.pageY-b.pageY);
    if(!gesture.current.distance){
     gesture.current={x:offsetRef.current.x,y:offsetRef.current.y,zoom:zoomRef.current,
      distance,centerX:(a.pageX+b.pageX)/2,centerY:(a.pageY+b.pageY)/2};
     return;
    }
    const nextZoom=Math.max(1,Math.min(4,gesture.current.zoom*distance/gesture.current.distance));
    setZoom(nextZoom);
    const {maxX,maxY}=avatarEditorLayout(frame,dimensions,nextZoom,{x:0,y:0});
    const nextX=gesture.current.x+((a.pageX+b.pageX)/2-gesture.current.centerX);
    const nextY=gesture.current.y+((a.pageY+b.pageY)/2-gesture.current.centerY);
    setOffset({x:Math.max(-maxX,Math.min(maxX,nextX)),y:Math.max(-maxY,Math.min(maxY,nextY))});
   }else if(touches.length===1){
    if(gesture.current.distance){
     gesture.current={x:offsetRef.current.x,y:offsetRef.current.y,zoom:zoomRef.current,distance:0,centerX:0,centerY:0};
     return;
    }
    const {maxX,maxY}=avatarEditorLayout(frame,dimensions,zoomRef.current,{x:0,y:0});
    setOffset({x:Math.max(-maxX,Math.min(maxX,gesture.current.x+g.dx)),y:Math.max(-maxY,Math.min(maxY,gesture.current.y+g.dy))});
   }
  }
 }),[dimensions,frame]);
 useEffect(()=>{
  let live=true;
  void(async()=>{
   const p=await MediaLibrary.requestPermissionsAsync(false,["photo"]);
   if(!p.granted){if(live)setGalleryStatus("denied");return;}
   const result=await MediaLibrary.getAssetsAsync({mediaType:"photo",first:80,sortBy:[["creationTime",false]]});
   const folders=await MediaLibrary.getAlbumsAsync({includeSmartAlbums:true});
   if(live){setPhotos(result.assets);setAlbums(folders);setSelected(result.assets[0]??null);setGalleryStatus("ready");}
  })().catch(e=>{
   if(live){setGalleryStatus("failed");setNotice({title:"Galería",description:String(e)});}
  });
  return()=>{live=false;};
 },[]);
 useEffect(()=>{setZoom(1);setOffset({x:0,y:0});},[selected?.id,businessAvatar]);
 async function chooseAlbum(next:MediaLibrary.Album|null){
  setAlbumMenu(false);setLoadingAlbum(true);
  try{
   const result=await MediaLibrary.getAssetsAsync({album:next??undefined,mediaType:"photo",first:100,sortBy:[["creationTime",false]]});
   setAlbum(next);setPhotos(result.assets);setSelected(result.assets[0]??null);setGalleryStatus("ready");
  }catch(e){setNotice({title:"No se pudo abrir la carpeta",description:e instanceof Error?e.message:String(e)});}
  finally{setLoadingAlbum(false);}
 }
 const {displayWidth,displayHeight,dx,dy}=avatarEditorLayout(frame,dimensions,zoom,offset);
 function closeWithoutSaving(){
  if(busy)return;
  if(router.canGoBack())router.back();
  else router.replace("/professional");
 }
 async function save(){
  if(!selected||busy||!editorScope||saveGuard.current)return;saveGuard.current=true;setBusy(true);
  try{
   const scope=editorScope,owner=scope.owner;
   await captureMessageScope(scope);
   if(!editorLive.current)return;
   // The gallery asset already provides its URI and dimensions. Reading full asset
   // metadata on Android can require ACCESS_MEDIA_LOCATION for EXIF GPS data,
   // which is unnecessary for cropping and saving a profile photograph.
   const uri=selected.uri;
   if(!selected.width||!selected.height)throw Error("No se pudo verificar el tamaño de la imagen.");
   const crop=avatarEditorCrop(frame,dimensions,zoom,offset);
   const context=ImageManipulator.ImageManipulator.manipulate(uri);
   context.crop(crop);
   context.resize(avatarEditorFrame(512,businessAvatar));
   const rendered=await context.renderAsync();
   const result=await rendered.saveAsync({format:ImageManipulator.SaveFormat.JPEG,compress:0.75,base64:true});
   await assertMessageScope(scope);
   if(!editorLive.current)return;
   if(businessAvatar){
    const photo={uri:result.uri,name:"business-avatar.jpg",mimeType:"image/jpeg",size:0};
    const uploaded=await uploadBusinessPhoto("business-profile-media",owner,photo,"avatar",scope);
    const current=await readCloudBusiness(owner,scope);
    if(!editorLive.current)return;
    const updated:BusinessCardData={...EMPTY_BUSINESS_CARD,...(current??{}),avatarUrl:uploaded.url};
    await writeCloudBusiness(updated,owner,scope);
    await writeScopedBusinessCard(owner,updated,scope);
   }else await uploadPersonalJCardPhoto(result.base64??"","image/jpeg",owner,scope);
   await assertMessageScope(scope);
   if(!editorLive.current)return;
   if(router.canGoBack())router.back();
   else router.replace("/professional");
  }catch(e){const detail=e instanceof Error?e.message:String(e);if(editorLive.current)setNotice({title:"No se pudo guardar",description:detail});}finally{saveGuard.current=false;if(editorLive.current)setBusy(false);}
 }
 return <View style={[ui.screen,{paddingBottom:insets.bottom,paddingLeft:insets.left,paddingRight:insets.right}]}>
  <View style={[s.top,{paddingTop:topInset,minHeight:64+topInset}]}>
   <Pressable accessibilityRole="button" accessibilityLabel="Cerrar sin guardar" accessibilityState={{disabled:busy}}
    disabled={busy} onPress={closeWithoutSaving} style={s.closeButton}>
    <Ionicons name="close" size={JOBEEN_CONTROL.icon} color={busy?colors.onDisabled:colors.ink}/>
   </Pressable>
   <Button title="Guardar" busy={busy} busyLabel="Guardando…" disabled={!selected||!editorScope} onPress={()=>void save()} style={{flexShrink:1}}/>
  </View>
  {selected&&<Animated.View style={[s.previewArea,{height:previewHeight,backgroundColor:avatarEditorColors.background}]}><View style={{width:frame.width,height:frame.height,borderRadius:Math.round(frame.width*0.18),overflow:"hidden",backgroundColor:avatarEditorColors.preview}} {...pan.panHandlers}><Image source={{uri:selected.uri}} style={{width:displayWidth,height:displayHeight,position:"absolute",left:(frame.width-displayWidth)/2+dx,top:(frame.height-displayHeight)/2+dy}} resizeMode="stretch"/><View pointerEvents="none" style={StyleSheet.absoluteFill}><View style={{position:"absolute",left:"33.333%",top:0,bottom:0,width:1,backgroundColor:avatarEditorColors.guide}}/><View style={{position:"absolute",left:"66.666%",top:0,bottom:0,width:1,backgroundColor:avatarEditorColors.guide}}/><View style={{position:"absolute",top:"33.333%",left:0,right:0,height:1,backgroundColor:avatarEditorColors.guide}}/><View style={{position:"absolute",top:"66.666%",left:0,right:0,height:1,backgroundColor:avatarEditorColors.guide}}/></View></View></Animated.View>}
  <View style={s.galleryHeader}>
   {selected&&<View {...galleryDrag.panHandlers} style={s.dragHandle}><View style={{width:46,height:5,borderRadius:3,backgroundColor:colors.outline}}/></View>}
   <Pressable accessibilityRole="button" accessibilityLabel="Seleccionar carpeta de fotos" accessibilityState={{expanded:albumMenu}}
    onPress={()=>setAlbumMenu(v=>!v)} style={s.albumButton}>
    <Text numberOfLines={1} style={[ui.h3,{flexShrink:1}]}>{album?.title??"Recientes"}</Text>
    <Ionicons name={albumMenu?"chevron-up":"chevron-down"} size={JOBEEN_CONTROL.secondaryIcon} color={colors.ink}/>
   </Pressable>
   {selected&&<IconButton icon={galleryExpanded?"chevron-down":"chevron-up"} label={galleryExpanded?"Reducir galería":"Expandir galería"} onPress={()=>setGalleryOpen(!galleryExpandedRef.current)}/>}
  </View>
  {albumMenu&&<View style={[s.albumMenu,{backgroundColor:colors.card}]}>
   <FlatList data={[{id:"all",title:"Recientes"} as MediaLibrary.Album,...albums]} keyExtractor={a=>a.id} renderItem={({item})=>
    <Pressable accessibilityRole="button" accessibilityState={{selected:(album?.id??"all")===item.id}} style={s.albumOption}
     onPress={()=>void chooseAlbum(item.id==="all"?null:item)}><Text style={ui.text}>{item.title}</Text></Pressable>}/>
  </View>}
  {loadingAlbum?<ActivityIndicator color={colors.ink} accessibilityLabel="Abriendo carpeta"/>:
   <FlatList style={s.galleryList} data={photos} numColumns={4} keyExtractor={p=>p.id} initialNumToRender={20} windowSize={5}
    ListEmptyComponent={<View style={{paddingHorizontal:JOBEEN_CONTROL.pageHorizontalPadding}}>
     {galleryStatus==="loading"?<PageState kind="loading"/>:galleryStatus==="denied"?
      <PageState kind="info" message="Habilita el acceso a las fotos en los permisos de Jobin."/>:galleryStatus==="failed"?
      <PageState kind="error" message="No se pudo abrir la galería."/>:<PageState kind="empty" message="No hay fotos en esta carpeta."/>}
    </View>}
    renderItem={({item,index})=><Pressable accessibilityRole="button" accessibilityLabel={"Foto "+(index+1)} accessibilityState={{selected:selected?.id===item.id}}
     style={s.cell} onPress={()=>{setSelected(item);setGalleryOpen(false);}}><Image source={{uri:item.uri}} style={s.thumbnail}/>
     {selected?.id===item.id&&<View style={[s.selected,{borderColor:colors.primary}]}/>}</Pressable>}/>}
  {notice&&<JobeenNoticeDialog visible {...notice} tone="warning" singleAction onConfirm={()=>setNotice(null)} onCancel={()=>setNotice(null)}/>}
 </View>;
}
const s=StyleSheet.create({
 top:{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:JOBEEN_CONTROL.pageHorizontalPadding},
 closeButton:{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"},
 previewArea:{alignItems:"center",justifyContent:"center",overflow:"hidden"},
 galleryHeader:{minHeight:68,paddingTop:20,flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:JOBEEN_CONTROL.pageHorizontalPadding},
 dragHandle:{position:"absolute",top:0,left:0,right:0,height:20,alignItems:"center",justifyContent:"center"},
 albumButton:{flexDirection:"row",alignItems:"center",gap:8,minHeight:JOBEEN_CONTROL.touchTarget,flexShrink:1},
 galleryList:{flex:1},albumMenu:{maxHeight:220,flexShrink:1},
 albumOption:{paddingHorizontal:JOBEEN_CONTROL.pageHorizontalPadding,paddingVertical:12,minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"},
 cell:{width:"25%",aspectRatio:1,padding:2},thumbnail:{width:"100%",height:"100%"},
 selected:{position:"absolute",inset:2,borderWidth:3}
});

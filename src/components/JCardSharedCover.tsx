import {useCallback,useRef,useState} from "react";
import {Modal,Pressable,ScrollView,Text,View} from "react-native";
import {useFocusEffect} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {jobeenModalTokens} from "../theme/modals";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {JCARD_PROFILE_COVER_RATIO} from "../theme/jcard";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {readSharedCover,publishSharedCover,removeSharedCover,type SharedCover} from "../lib/jcard-shared-cover";
import {readOwnCoverMemory,rememberOwnCover} from "../lib/own-profile-memory";
import {Button} from "./ui";
import {ProfileImage} from "./ProfileImage";
import {ProfilePhotoEditMark} from "./ProfilePhotoEditMark";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {JobinLoadingIndicator} from "./JobinLoadingGears";

type ScopedCover={target:string;scope:MessageScope;cover:SharedCover};
type Candidate={target:string;scope:MessageScope;uri:string};

async function pickCover():Promise<string|null>{
 const picker=await import("expo-image-picker");
 const result=await picker.launchImageLibraryAsync({mediaTypes:["images"],allowsMultipleSelection:false,quality:0.8});
 if(result.canceled||!result.assets.length)return null;
 const photo=result.assets[0],ratio=JCARD_PROFILE_COVER_RATIO;
 if(!photo.width||!photo.height)throw Error("No se pudo verificar el tamaño de la imagen.");
 const w=Math.max(1,Math.min(photo.width,Math.floor(photo.height*ratio)));
 const h=Math.max(1,Math.min(photo.height,Math.floor(w/ratio)));
 const manipulator=await import("expo-image-manipulator");
 const context=manipulator.ImageManipulator.manipulate(photo.uri);
 context.crop({originX:Math.floor((photo.width-w)/2),originY:Math.floor((photo.height-h)/2),width:w,height:h});
 if(w>1024)context.resize({width:1024});
 const rendered=await context.renderAsync();
 return (await rendered.saveAsync({format:manipulator.SaveFormat.JPEG,compress:0.75})).uri;
}

/** One cover, outside the rotating card. Only the authenticated owner has a session-memory preview. */
type SharedCoverProps={target?:string;scope?:MessageScope|null;editable?:boolean;height:number;ownCover?:SharedCover;onOwnCoverChange?:(cover:SharedCover,scope:MessageScope)=>void};
export function JCardSharedCover(props:SharedCoverProps){
 const key=JSON.stringify([props.target??null,props.scope?.owner??null,props.scope?.session??null,!!props.editable]);
 return <ScopedJCardSharedCover key={key} {...props}/>;
}
function ScopedJCardSharedCover({target,scope,editable=false,height,ownCover,onOwnCoverChange}:SharedCoverProps){
 const {theme}=useTheme(),t=jobeenTokens(theme),modal=jobeenModalTokens(theme);
 const insets=useSafeAreaInsets();
 const revision=useRef(0),busyRef=useRef<object|null>(null);
 const [loaded,setLoaded]=useState<ScopedCover|null>(null);
 const [draft,setDraft]=useState<Candidate|null>(null);
 const [open,setOpen]=useState(false),[confirmRemove,setConfirmRemove]=useState(false);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 const matching=(value:{target:string;scope:MessageScope}|null)=>!!value&&value.target===target&&value.scope.owner===scope?.owner&&value.scope.session===scope?.session;
 const current=editable&&target===scope?.owner&&ownCover?ownCover:matching(loaded)?loaded!.cover:null;
 const candidate=matching(draft)?draft!.uri:null;
 const owner=editable&&!!target&&target===scope?.owner;
 const managed=owner&&!!ownCover;
 const applyOwnCover=(target:string,origin:MessageScope,cover:SharedCover)=>{setLoaded({target,scope:origin,cover});onOwnCoverChange?.(cover,origin);};
 useFocusEffect(useCallback(()=>{
  const generation=++revision.current;
  if(!owner)setLoaded(null);setDraft(null);setOpen(false);setConfirmRemove(false);setBusy(false);setError("");busyRef.current=null;
  if(!managed&&target&&scope)void(async()=>{
   if(owner){const cached=await readOwnCoverMemory(target,scope);if(revision.current!==generation)return;if(cached)setLoaded({target,scope,cover:cached});}
   const cover=await readSharedCover(target,scope);
   if(revision.current!==generation)return;
   if(owner)await rememberOwnCover(target,scope,cover);
   if(revision.current===generation)setLoaded(previous=>previous?.cover.path===cover.path&&previous.cover.url===cover.url?previous:{target,scope,cover});
  })().catch(()=>{if(revision.current===generation){setLoaded(null);setError("No se pudo cargar la portada.");}});
  return()=>{revision.current++;busyRef.current=null;if(!owner)setLoaded(null);setDraft(null);setOpen(false);setConfirmRemove(false);setBusy(false);};
 },[target,scope?.owner,scope?.session,owner,managed]));
 async function run(action:(origin:MessageScope,active:()=>boolean)=>Promise<void>){
  if(!owner||!target||!scope||busyRef.current)return;
  const operation={},generation=revision.current;
  busyRef.current=operation;setBusy(true);setError("");
  const active=()=>revision.current===generation&&busyRef.current===operation;
  try{const origin=await captureMessageScope(scope);if(!active()||origin.owner!==target)return;await action(origin,active);}
  catch(cause){if(active())setError(cause instanceof Error?cause.message:"No se pudo actualizar la portada. Vuelve a cargarla.");}
  finally{if(active()){busyRef.current=null;setBusy(false);}}
 }
 const refresh=()=>void run(async(origin,active)=>{
  const cover=await readSharedCover(target!,origin);if(active()){await rememberOwnCover(target!,origin,cover);if(active())applyOwnCover(target!,origin,cover);}
 });
 const selectPhoto=()=>void run(async(origin,active)=>{
  const uri=await pickCover();await assertMessageScope(origin);
  if(uri&&active())setDraft({target:target!,scope:origin,uri});
 });
 const publish=()=>void run(async(origin,active)=>{
  if(!candidate||!current)return;
  const path=await publishSharedCover(target!,origin,current.path,candidate);
  if(!active())return;
  await rememberOwnCover(target!,origin,{path,url:null});if(!active())return;
  applyOwnCover(target!,origin,{path,url:null});setDraft(null);setOpen(false);
  try{const cover=await readSharedCover(target!,origin);if(active()){await rememberOwnCover(target!,origin,cover);if(active())applyOwnCover(target!,origin,cover);}}
  catch{/* Published successfully; neutral fallback until next focus. */}
 });
 const remove=()=>void run(async(origin,active)=>{
  if(!current?.path)return;
  await removeSharedCover(target!,origin,current.path);
  await rememberOwnCover(target!,origin,{path:null,url:null});
  if(active()){applyOwnCover(target!,origin,{path:null,url:null});setDraft(null);setConfirmRemove(false);setOpen(false);}
 });
 const close=()=>{if(!busyRef.current){setOpen(false);setDraft(null);setError("");}};
 return <>
  <View style={{height,backgroundColor:t.line,overflow:"hidden"}}>
   {!!current?.url&&<ProfileImage key={current.url} uri={current.url} animate={false} style={{width:"100%",height:"100%"}}/>}
   {owner&&<Pressable accessibilityRole="button" accessibilityLabel="Editar portada compartida" onPress={()=>{setOpen(true);setDraft(null);}} style={{position:"absolute",left:4,top:insets.top+4,width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
    <ProfilePhotoEditMark cover/>
   </Pressable>}
  </View>
  {owner&&<Modal visible={open&&!confirmRemove} animationType="fade" transparent onRequestClose={close}>
   <View style={{flex:1,justifyContent:"center",paddingHorizontal:18,paddingTop:insets.top+12,paddingBottom:insets.bottom+12,backgroundColor:modal.scrim}}>
    <View accessibilityViewIsModal style={{maxHeight:"100%",borderRadius:modal.radius.dialog,backgroundColor:modal.surface,borderWidth:1,borderColor:modal.border,padding:16}}>
     <ScrollView contentContainerStyle={{gap:12}} keyboardShouldPersistTaps="handled">
      <Text accessibilityRole="header" style={{fontSize:18,fontWeight:"700",color:modal.text}}>Portada compartida</Text>
      <View style={{width:"100%",aspectRatio:JCARD_PROFILE_COVER_RATIO,borderRadius:12,overflow:"hidden",backgroundColor:t.line}}>
       {!!(candidate||current?.url)&&<ProfileImage uri={candidate||current!.url!} animate={false} style={{width:"100%",height:"100%"}}/>}
      </View>
      <Text style={{color:modal.muted,lineHeight:19}}>La portada será visible para quienes puedan visitar tu perfil, independientemente de la cara de JCard que muestres. Solo se publica al confirmar.</Text>
      {!!error&&<Text accessibilityLiveRegion="polite" style={{color:modal.muted}}>{error}</Text>}
      {busy&&<JobinLoadingIndicator size={28}/>}
      {!current?<Button title="Reintentar" secondary onPress={refresh} disabled={busy}/>:<>
       <Button title={candidate?"Elegir otra foto":"Elegir foto"} secondary onPress={selectPhoto} disabled={busy}/>
       {!!candidate&&<Button title="Publicar portada" onPress={publish} disabled={busy}/>}
       {!!current.path&&!candidate&&<Button title="Quitar portada" variant="danger" onPress={()=>{setError("");setConfirmRemove(true);}} disabled={busy}/>}
      </>}
      <Button title="Cancelar" secondary onPress={close} disabled={busy}/>
     </ScrollView>
    </View>
   </View>
  </Modal>}
  {owner&&<JobeenNoticeDialog visible={confirmRemove} title="Quitar portada" description={error||"La portada dejará de mostrarse en tu perfil."} tone="danger" confirmLabel="Quitar" busy={busy} onConfirm={remove} onCancel={()=>{if(!busyRef.current)setConfirmRemove(false);}}/>}
 </>;
}

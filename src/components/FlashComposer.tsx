import {privateMetadataStorage} from "../lib/private-metadata-storage";
import {Ionicons} from "@expo/vector-icons";
import {router,useFocusEffect} from "expo-router";
import {usePreventRemove} from "@react-navigation/native";
import * as ImagePicker from "expo-image-picker";
import {useCallback,useEffect,useRef,useState} from "react";
import {ActivityIndicator,AppState,Pressable,ScrollView,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {BottomSheet} from "./social-ui";
import {MediaEditorSurface} from "./MediaEditorSurface";
import {Button,useUi} from "./ui";
import {JOBEEN_CONTROL,royalHiveLayout} from "../theme/control-metrics";
import {useWindowDimensions} from "react-native";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {serializePrivateWrite} from "../lib/private-write-queue";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";

type FlashDraft={title:string;videoUri:string;savedAt:number};
const key=(id:string)=>"jobeen.flash.draft.v1."+id;
const localVideo=(uri:string)=>/^(file:|content:|ph:|assets-library:|blob:)/i.test(uri);

/** Flash is a distinct local draft flow until server-side Flash moderation/publishing exists. */
export function FlashComposer(){
 const {theme}=useTheme();const t=jobeenTokens(theme);const {s,colors}=useUi();const {width}=useWindowDimensions();const layout=royalHiveLayout(width);
 const [step,setStep]=useState<"edit"|"details">("edit");
 const [userId,setUserId]=useState("");
 const [title,setTitle]=useState("");
 const [uri,setUri]=useState("");
 const [savedAt,setSavedAt]=useState<number|null>(null);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState(false);
 const [notice,setNotice]=useState("");
 const [exitOpen,setExitOpen]=useState(false);
 const [exitAllowed,setExitAllowed]=useState(false);
 const [goHome,setGoHome]=useState(false);
 const suppressAutosave=useRef(false);
 const scopeRef=useRef<MessageScope|null>(null),picking=useRef(false),saving=useRef(false);
 const snapshotRef=useRef({title:"",uri:""});
 snapshotRef.current={title,uri};
 async function persist(){
  const scope=scopeRef.current;
  if(!scope||scope.owner!==userId||loading||suppressAutosave.current)return;
  const value=snapshotRef.current;
  if(!value.uri&&!value.title.trim())return;
  const saved=Date.now();
  if(value.uri&&!localVideo(value.uri))throw Error("El archivo necesita verificación.");
  await serializePrivateWrite(key(userId),async()=>{
   await assertMessageScope(scope);
   if(scopeRef.current!==scope||suppressAutosave.current)return;
   await privateMetadataStorage.write("flash-draft",scope,JSON.stringify({title:value.title,videoUri:value.uri,savedAt:saved} satisfies FlashDraft));
   await assertMessageScope(scope);
   if(scopeRef.current===scope)setSavedAt(saved);
  });
 }
 function home(){suppressAutosave.current=true;setExitOpen(false);setExitAllowed(true);setGoHome(true);}
 function requestExit(){
  if(step==="details"){setStep("edit");return;}
  if(snapshotRef.current.uri||snapshotRef.current.title.trim())setExitOpen(true);
  else home();
 }
 usePreventRemove(!exitAllowed,()=>requestExit());
 useEffect(()=>{const scope=scopeRef.current;if(goHome&&!scope)router.replace("/(tabs)");else if(goHome&&scope)void captureMessageScope(scope).then(()=>{if(scopeRef.current===scope)router.replace("/(tabs)");}).catch(()=>{});},[goHome]);
 useEffect(()=>{
  if(!userId||loading||(!title.trim()&&!uri)||suppressAutosave.current)return;
  const timer=setTimeout(()=>{void persist().catch(()=>{});},180);
  return()=>clearTimeout(timer);
 },[title,uri,userId,loading]);
 useEffect(()=>{
  const sub=AppState.addEventListener("change",status=>{if(status!=="active")void persist().catch(()=>{});});
  return()=>{sub.remove();};
 },[userId,loading]);
 async function saveAndExit(){
  const scope=scopeRef.current;
  if(!scope)return;
  try{await persist();await assertMessageScope(scope);if(scopeRef.current===scope)home();}
  catch(e){if(scopeRef.current===scope)setNotice(e instanceof Error?e.message:"No se pudo guardar el borrador.");}
 }
 async function discardAndExit(){
  const scope=scopeRef.current;if(!scope||scope.owner!==userId||saving.current)return;
  suppressAutosave.current=true;saving.current=true;
  try{await serializePrivateWrite(key(userId),async()=>{await assertMessageScope(scope);if(scopeRef.current!==scope)return;await privateMetadataStorage.write("flash-draft",scope,"null");await assertMessageScope(scope);});if(scopeRef.current===scope)home();}
  catch(e){if(scopeRef.current===scope){suppressAutosave.current=false;setNotice(e instanceof Error?e.message:"No se pudo descartar el borrador.");setExitOpen(false);}}
  finally{saving.current=false;}
 }
 useFocusEffect(useCallback(()=>{
  let active=true;scopeRef.current=null;suppressAutosave.current=true;setNotice("");setLoading(true);setUserId("");setTitle("");setUri("");setSavedAt(null);setStep("edit");
  void(async()=>{
   try{
    const scope=await captureMessageScope();
    const raw=await privateMetadataStorage.read("flash-draft",scope);
    await assertMessageScope(scope);if(!active)return;
    if(raw&&raw!=="null"){
     const draft=JSON.parse(raw) as FlashDraft;
     if(typeof draft.videoUri!=="string"||typeof draft.title!=="string"||(draft.videoUri&&!localVideo(draft.videoUri)))throw Error("El borrador requiere recuperación segura.");
     setUri(draft.videoUri);setTitle(draft.title);setSavedAt(draft.savedAt);
    }
    scopeRef.current=scope;setUserId(scope.owner);suppressAutosave.current=false;
   }catch(e){if(active)setNotice(e instanceof Error?e.message:"No se pudo cargar el borrador.");}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;scopeRef.current=null;suppressAutosave.current=true;setUri("");setTitle("");setUserId("");};
 },[]));
 async function pick(camera:boolean){
  const scope=scopeRef.current;if(!scope||picking.current||saving.current)return;
  picking.current=true;
  try{await captureMessageScope(scope);if(scopeRef.current!==scope)return;
   if(camera){
    const permission=await ImagePicker.requestCameraPermissionsAsync();
    await assertMessageScope(scope);if(scopeRef.current!==scope)return;
    if(!permission.granted){setNotice("Autoriza el acceso a la cámara para grabar.");return;}
   }
   const opts:ImagePicker.ImagePickerOptions={mediaTypes:["videos"],allowsEditing:false};
   const result=camera?await ImagePicker.launchCameraAsync(opts):await ImagePicker.launchImageLibraryAsync(opts);
   await assertMessageScope(scope);if(scopeRef.current!==scope)return;
   if(!result.canceled&&result.assets[0]){if(!localVideo(result.assets[0].uri))throw Error("Selecciona un video local.");setUri(result.assets[0].uri);setStep("edit");setSavedAt(null);setNotice("");}
  }catch(e){if(scopeRef.current===scope)setNotice(e instanceof Error?e.message:"No se pudo abrir el video.");}
  finally{picking.current=false;}
 }
 async function save(){
  const scope=scopeRef.current;
  if(!scope||scope.owner!==userId||!uri||!title.trim()||saving.current){
   setNotice("Selecciona un video y escribe un título antes de guardar.");return;
  }
  saving.current=true;setBusy(true);
  try{
   await persist();await assertMessageScope(scope);
   if(scopeRef.current===scope)setNotice("Borrador guardado en este dispositivo. Todavía no se ha publicado.");
  }catch(e){if(scopeRef.current===scope)setNotice(e instanceof Error?e.message:"No se pudo guardar el borrador.");}
  finally{saving.current=false;if(scopeRef.current===scope)setBusy(false);}
 }
 return <SafeAreaView edges={["top","left","right","bottom"]} style={s.screen}>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:layout.margin,paddingBottom:60,gap:16,maxWidth:720,width:"100%",alignSelf:"center"}} showsVerticalScrollIndicator={false}>
   <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
    <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={requestExit} style={{minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
     <Ionicons name="arrow-back" size={JOBEEN_CONTROL.icon} color={colors.ink}/>
    </Pressable>
    <Text accessibilityRole="header" style={[s.h3,{flex:1,textAlign:"center"}]}>{step==="details"?"Detalles del Flash":uri?"Editar Flash":"Crear Flash"}</Text>
    <View style={{width:JOBEEN_CONTROL.touchTarget}}/>
   </View>
   {loading?<ActivityIndicator accessibilityLabel="Recuperando borrador" color={t.yellow}/>:!userId?<Text style={s.text}>No se pudo verificar el borrador de tu cuenta.</Text>:<>
    {step==="edit"?<>
     <View style={{flexDirection:"row",gap:8}}>
      <Button title="Grabar" secondary style={{flex:1}} disabled={busy} onPress={()=>void pick(true)}/>
      <Button title="Galería" secondary style={{flex:1}} disabled={busy} onPress={()=>void pick(false)}/>
     </View>
     <MediaEditorSurface mode="flash" uri={uri} enabled={!busy&&!!userId} onNext={()=>setStep("details")}/>
     <TextInput accessibilityLabel="Título de Flash" value={title} onChangeText={setTitle} placeholder="Título (opcional por ahora)" placeholderTextColor={colors.muted} maxLength={100} style={s.formInput}/>
    </>:<>
     <Text style={s.formLabel}>Título</Text>
     <TextInput accessibilityLabel="Título de Flash" value={title} onChangeText={setTitle} placeholder="¿Qué estás mostrando de tu trabajo?" placeholderTextColor={colors.muted} maxLength={100} style={s.formInput}/>
     <Text style={s.muted}>La publicación de Flashes aún está en preparación. No se enviará como un video normal.</Text>
     <Button title="Publicar" disabled onPress={()=>undefined}/>
     <Button variant="tertiary" title="Volver a editar" onPress={()=>setStep("edit")}/>
    </>}
    {!!savedAt&&<Text style={s.muted}>Borrador local guardado: {new Date(savedAt).toLocaleString("es")}</Text>}
    {!!notice&&<Text accessibilityLiveRegion="polite" style={s.text}>{notice}</Text>}
    <Button title="Guardar borrador" label="Guardar borrador Flash" busy={busy} busyLabel="Guardando…" disabled={!userId||!uri||!title.trim()} onPress={()=>void save()}/>
    <Text style={s.muted}>Borrador de este dispositivo. Los archivos temporales pueden dejar de estar disponibles.</Text>
   </>}
   {!loading&&!userId&&!!notice&&<Text accessibilityRole="alert" style={s.text}>{notice}</Text>}
  </ScrollView>
 <BottomSheet visible={exitOpen} onClose={()=>setExitOpen(false)} title="¿Qué deseas hacer con tu Flash?">
  <View style={{gap:11,paddingTop:9}}>
   <Text style={{color:t.ink2,fontSize:13}}>Tu video aún no se ha publicado. Puedes conservar un borrador local o descartarlo.</Text>
   <Pressable accessibilityRole="button" onPress={()=>void saveAndExit()}
    style={{backgroundColor:t.ink,minHeight:50,borderRadius:15,alignItems:"center",justifyContent:"center"}}>
    <Text style={{color:t.surface,fontWeight:"700"}}>Guardar borrador</Text>
   </Pressable>
   <Pressable accessibilityRole="button" onPress={()=>void discardAndExit()}
    style={{backgroundColor:t.cream,minHeight:50,borderRadius:15,alignItems:"center",justifyContent:"center"}}>
    <Text style={{color:t.ink,fontWeight:"700"}}>Descartar cambios</Text>
   </Pressable>
   <Pressable accessibilityRole="button" onPress={()=>setExitOpen(false)} style={{minHeight:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
    <Text style={{color:t.ink2,fontWeight:"600"}}>Continuar editando</Text>
   </Pressable>
  </View>
 </BottomSheet>
 </SafeAreaView>;
}

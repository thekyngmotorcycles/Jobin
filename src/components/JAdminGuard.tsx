import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {AppState,KeyboardAvoidingView,Platform,ScrollView,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {router,useFocusEffect} from "expo-router";
import QRCode from "react-native-qrcode-svg";
import {ProfileTypographyScope} from "../theme/ProfileTypographyScope";
import {jcardCommon} from "../theme/jcard";
import {useAuthSessionKey} from "./AuthGate";
import {AdminField,AdminHeader} from "./JAdminFrame";
import {JAdminNavigationAccess} from "./JAdminNavigationAccess";
import {Button,PageState,useUi} from "./ui";
import {JAdminMobile} from "./JAdminMobile";
import {useProfessionalData} from "../state/useProfessionalData";
import {eligible,enrollAdminFactor,listAdminFactors,readJAdminAccess,verifyAdminFactor} from "../lib/jadmin-mfa";
import type {Review} from "../lib/jadmin-core";
import type {MessageScope} from "../lib/message-session";


function leave(){
 if(router.canGoBack())router.back();
 else router.replace("/(tabs)/profile");
}

function Totp({scope,reload}:{scope:MessageScope;reload:()=>void}){
 const {s}=useUi();
 const [factors,setFactors]=useState<Awaited<ReturnType<typeof listAdminFactors>>>();
 const [setup,setSetup]=useState<Awaited<ReturnType<typeof enrollAdminFactor>>>();
 const [factor,setFactor]=useState("");
 const [code,setCode]=useState("");
 const [hidden,setHidden]=useState(false);
 useEffect(()=>{
  const subscription=AppState.addEventListener("change",state=>{
   setHidden(state!=="active");
   if(state!=="active")setCode("");
  });
  return ()=>subscription.remove();
 },[]);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState(false);
 const running=useRef(false);
 useEffect(()=>{
  let live=true;
  void listAdminFactors(scope).then(rows=>{
   if(live){setFactors(rows);setFactor(rows[0]?.id??"");}
  }).catch(()=>{if(live)setError("No se pudo consultar el autenticador. Reintenta o solicita recuperación de acceso.");});
  return ()=>{live=false;};
 },[scope]);
 async function submit(){
  if(running.current||!factors)return;
  running.current=true;setBusy(true);setError("");setCode("");
  try{
   if(!factor){
    const data=await enrollAdminFactor(scope);
    setSetup(data);setFactor(data.id);
   }else{
    await verifyAdminFactor(scope,factor,code);
    setSetup(undefined);
    reload();
   }
  }catch{
   setError(factor?"No se pudo verificar. Comprueba la sesión y usa un código nuevo.":"No se pudo configurar el autenticador. Vuelve a intentarlo.");
  }finally{running.current=false;setBusy(false);}
 }
 if(hidden)return null;
 return <SafeAreaView style={s.screen}><AdminHeader title="Verificación de JAdmin" onBack={leave}/><KeyboardAvoidingView style={{flex:1}} behavior={Platform.OS==="ios"?"padding":undefined}><ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:16,width:"100%",maxWidth:480,alignSelf:"center"}}><View style={s.panel}>
  {!factors&&!error&&<Text style={s.text}>Consultando tu método de verificación…</Text>}
  {factors&&!factor&&<>
   <Text style={s.text}>Para acceder a las revisiones, configura una aplicación de autenticación en tu teléfono.</Text>
   <Button title="Configurar autenticador" disabled={busy} onPress={()=>void submit()}/>
  </>}
  {setup&&<>
   <Text style={s.text}>En tu autenticador, añade una cuenta con clave manual basada en tiempo. Si usas otra pantalla, puedes escanear el QR.</Text>
   <Text selectable style={[s.text,{fontWeight:"bold"}]}>{setup.secret}</Text>
   <View style={{alignSelf:"center",backgroundColor:jcardCommon.qrPaper,padding:10}}><QRCode value={setup.uri} size={154} color={jcardCommon.qrInk} backgroundColor={jcardCommon.qrPaper}/></View>
   <Text style={s.text}>Guarda la clave en privado. Al verificar, Supabase puede cerrar tus otras sesiones.</Text>
  </>}
  {factors&&factors.length>1&&factors.map((item,i)=><Button key={item.id} secondary={factor!==item.id}
   title={item.name||"Autenticador "+(i+1)} disabled={busy} onPress={()=>{setFactor(item.id);setCode("");}}/>)}
  {!!factor&&<>
   <AdminField label="Código del autenticador" placeholder="6 dígitos" keyboardType="number-pad" value={code}
    onChangeText={value=>setCode(value.replace(/\D/g,"").slice(0,6))}/>
   <Button title="Verificar y continuar" disabled={busy||code.length!==6} onPress={()=>void submit()}/>
  </>}
  {!!error&&<Text style={s.text} accessibilityLiveRegion="polite">{error}</Text>}
  {!!error&&!factors&&<Button title="Reintentar" onPress={reload}/>}
  <Text style={s.text}>Si perdiste el autenticador, solicita la recuperación al responsable de acceso. Nunca compartas códigos ni claves.</Text>
 </View></ScrollView></KeyboardAvoidingView></SafeAreaView>;
}

/** Only the four administrative routes mount this boundary. Unmount private data
 * on blur, expiry or background. The OTP form survives switching to the authenticator. */
export function JAdminGuard({kind,children}:{kind?:Review;children:ReactNode}){
 return <ProfileTypographyScope><Boundary kind={kind}>{children}</Boundary></ProfileTypographyScope>;
}

function Boundary({kind,children}:{kind?:Review;children:ReactNode}){
 const {s}=useUi();
 const auth=useAuthSessionKey();
 const [focused,setFocused]=useState(false);
 const [background,setBackground]=useState(false);
 const {data,loading,error,reload}=useProfessionalData(readJAdminAccess,false,true);
 const access=!loading&&!error&&data?.scope.session===auth?data:null;
 const allowed=access&&eligible(access,kind);
 const unlocked=!!allowed&&access.expiresAt>Date.now();
 useFocusEffect(useCallback(()=>{
  setBackground(false);setFocused(true);
  return ()=>setFocused(false);
 },[]));
 useEffect(()=>{
  if(!focused||!unlocked||!access)return;
  const timer=setTimeout(reload,Math.max(0,access.expiresAt-Date.now()));
  return ()=>clearTimeout(timer);
 },[focused,unlocked,access,reload]);
 useEffect(()=>{
  if(!focused)return;
  const subscription=AppState.addEventListener("change",state=>{
   if(state==="active"&&unlocked)reload();
   setBackground(state!=="active");
  });
  return ()=>subscription.remove();
 },[focused,unlocked,reload]);
 if(!focused)return null;
 if(allowed&&access&&!unlocked)return <Totp scope={access.scope} reload={reload}/>;
 if(unlocked&&!background)return <JAdminNavigationAccess.Provider value={access}>{children}</JAdminNavigationAccess.Provider>;
 if(!kind)return <JAdminMobile access={{status:loading||background?"loading":error?"error":"denied"}}
  actions={{}} summary={{alerts:null,pending:null}} onRetry={reload} onBack={leave}/>;
 const denied="Acceso restringido. Solo revisores autorizados pueden ver estos expedientes.";
 return <SafeAreaView style={s.screen}><AdminHeader title="JAdmin" onBack={leave}/><ScrollView contentContainerStyle={s.content}>
  <PageState kind={loading||background?"loading":error?"error":"info"}
   message={loading||background?"Comprobando permisos…":error?"No se pudo comprobar el acceso.":denied}
   actionLabel={!loading&&!background&&error?"Reintentar":undefined} onAction={reload}/>
 </ScrollView></SafeAreaView>;
}

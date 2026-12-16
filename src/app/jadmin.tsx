import {JAdminGuard} from "../components/JAdminGuard";
import {useCallback,useRef,useState} from "react";
import {router,useFocusEffect} from "expo-router";
import {ScrollView,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {JAdminMobile} from "../components/JAdminMobile";
import {Button,useUi} from "../components/ui";
import {SettingsMenuRow} from "../components/SettingsMenuRow";
import {useAuthSessionKey} from "../components/AuthGate";
import {openJAdmin} from "../lib/jadmin-api";
import type {Review} from "../lib/jadmin-core";
import {assertMessageScope} from "../lib/message-session";
import {useProfessionalData} from "../state/useProfessionalData";

type Section="verification"|"moderation";
async function dashboard(){
 const admin=await openJAdmin();
 return {admin,summary:await admin.summary()};
}

export default function JAdminScreen(){
 return <JAdminGuard><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s}=useUi(false);
 const auth=useAuthSessionKey();
 const resource=useProfessionalData(dashboard,false,true);
 const [section,setSection]=useState<Section|null>(null);
 const [error,setError]=useState(false);
 const revision=useRef(0);
 const busy=useRef(false);
 const [opening,setOpening]=useState(false);
 useFocusEffect(useCallback(()=>{
  revision.current++;setSection(null);setError(false);
  return()=>{revision.current++;};
 },[]));
 const scope=resource.scope;
 const admin=!resource.loading&&!resource.error&&scope?.session===auth?resource.data?.admin:null;
 const leave=()=>{if(router.canGoBack())router.back();else router.replace("/(tabs)/profile");};
 const retry=()=>{setError(false);setSection(null);resource.reload();};
 const fail=()=>{setError(true);setSection(null);};
 const mobile=admin?.mobile({verification:()=>setSection("verification"),moderation:()=>setSection("moderation")},fail);
 const visible=section&&mobile?.access.status==="ready"&&mobile.access.modules.includes(section)&&!error;
 async function review(kind:Review){
  if(!scope||!admin||busy.current)return;
  const current=revision.current;
  busy.current=true;setOpening(true);
  try{
   const fresh=await openJAdmin(scope,kind);
   await assertMessageScope(scope);
   if(current!==revision.current)return;
   if(fresh.permissions[kind]!=="granted"){retry();return;}
   if(kind==="identity")router.push("/identity-admin");
   else if(kind==="credentials")router.push("/credential-review");
   else router.push("/safety-review");
  }catch{if(current===revision.current)fail();}
  finally{busy.current=false;setOpening(false);}
 }
 if(visible&&admin)return <SafeAreaView style={s.screen}>
  <ScrollView contentContainerStyle={s.content}>
   <Button title="Volver a JAdmin" secondary onPress={()=>setSection(null)}/>
   <Text accessibilityRole="header" style={s.h3}>{section==="verification"?"Verificaciones":"Moderación"}</Text>
   {section==="verification"?<View style={s.panel}>
    {admin.permissions.identity==="granted"&&<SettingsMenuRow title="Verificación de identidad" icon="id-card-outline" disabled={opening} onPress={()=>void review("identity")}/>}
    {admin.permissions.credentials==="granted"&&<SettingsMenuRow title="Acreditaciones profesionales" icon="ribbon-outline" disabled={opening} onPress={()=>void review("credentials")}/>}
   </View>:<View style={s.panel}>
    <SettingsMenuRow title="Revisión de seguridad" icon="shield-checkmark-outline" disabled={opening} onPress={()=>void review("moderation")}/>
    <Text style={s.muted}>Denuncias de empleador, apelaciones y contenido retenido. Las operaciones audiovisuales dependen del servicio autorizado.</Text>
   </View>}
  </ScrollView>
 </SafeAreaView>;
 return <JAdminMobile access={error||resource.error?{status:"error"}:mobile?.access??{status:resource.loading?"loading":"denied"}}
  summary={admin&&!error?resource.data!.summary:{alerts:null,pending:null}} actions={mobile?.actions??{}} onBack={leave} onRetry={retry}/>;
}

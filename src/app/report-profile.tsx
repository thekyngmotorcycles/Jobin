import {useEffect,useRef,useState} from "react";
import {Pressable,Text,TextInput,View} from "react-native";
import {useLocalSearchParams,router,Stack} from "expo-router";
import {pickSecuredPhotos,uploadSecuredFile,watchAttachmentScope} from "../lib/private-attachment-android";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import type {PendingEvidence} from "../lib/private-attachment";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {Ionicons} from "@expo/vector-icons";
import {Button,PageFrame,useUi} from "../components/ui";
import {requireSupabase} from "../lib/supabase";
const reasons=["Acoso o amenazas","Suplantación de identidad","Estafa o publicidad engañosa","Contenido peligroso o ilegal","Discriminación u odio","Otro motivo"];
export default function ReportProfile(){
 const {user}=useLocalSearchParams<{user?:string}>();
 const {s,colors}=useUi();
 const [reason,setReason]=useState("");const [details,setDetails]=useState("");
 const [proof,setProof]=useState<PendingEvidence|null>(null);
 const [busy,setBusy]=useState(false);const [status,setStatus]=useState("");
 const origin=useRef<MessageScope|null>(null),picking=useRef(false);
 useEffect(()=>{
  const off=watchAttachmentScope(()=>origin.current,()=>{origin.current=null;setProof(null);setReason("");setDetails("");});
  return()=>{origin.current=null;off();};
 },[]);
 async function pick(){
  if(picking.current||busy)return;
  picking.current=true;
  try{
   const scope=await captureMessageScope(origin.current??undefined);
   origin.current=scope;
   const [file]=await pickSecuredPhotos(scope,"report-evidence",{quality:0.7,allowsEditing:false});
   await assertMessageScope(scope);
   if(file&&origin.current===scope)setProof({...file,name:"Fotografía privada",session:scope.session});
  }catch(e){setStatus(e instanceof Error?e.message:"No se pudo seleccionar la prueba.");}
  finally{picking.current=false;}
 }
 async function submit(){
  if(busy||picking.current)return;
  if(!user||!/^[-0-9a-f]{36}$/i.test(user)){setStatus("El perfil no es válido.");return;}
  if(!reason||details.trim().length<15){setStatus("Selecciona un motivo y explica qué ocurrió (mínimo 15 caracteres).");return;}
  setBusy(true);setStatus("");
  try{
   const scope=await captureMessageScope(origin.current??undefined),client=requireSupabase(),me={id:scope.owner};
   origin.current=scope;
   if(me.id===user)throw Error("No puedes denunciar tu propio perfil.");
   let evidence="";
   if(proof){
    const path=await uploadSecuredFile(scope,"report-evidence",proof,"profile-report-evidence");
    evidence="\nPrueba adjunta (almacenamiento privado): "+path;
   }
   await assertMessageScope(scope);
   const {error}=await client.from("reports").insert({reporter_id:me.id,subject_id:user,reason:reason+"\n"+details.trim().slice(0,1800)+evidence} as never);
   if(error)throw error;
   await assertMessageScope(scope);
   setStatus("Denuncia enviada para revisión. Gracias por aportar información.");setReason("");setDetails("");setProof(null);
  }catch(e){setStatus(e instanceof Error?e.message:"No se pudo enviar la denuncia.");}
  finally{setBusy(false);}
 }
 return <>
  <Stack.Screen options={{title:"Denunciar perfil"}}/>
  <PageFrame kind="form">
   <Text style={s.muted}>El equipo de seguridad revisará tu denuncia. Las pruebas se almacenan de forma privada.</Text>
   <Text accessibilityRole="header" style={s.h3}>¿Por qué denuncias este perfil?</Text>
   <View accessibilityRole="radiogroup" accessibilityLabel="Motivo de la denuncia" style={{gap:8}}>
    {reasons.map(item=>{
     const selected=reason===item;
     return <Pressable key={item} accessibilityRole="radio" accessibilityLabel={item} accessibilityState={{checked:selected}} aria-checked={selected}
      onPress={()=>setReason(item)}
      style={({pressed})=>[s.panel,{flexDirection:"row",alignItems:"center",minHeight:JOBEEN_CONTROL.touchTarget,padding:12},selected&&{borderColor:colors.ink},pressed&&s.pressed]}>
      <Ionicons name={selected?"radio-button-on":"radio-button-off"} size={JOBEEN_CONTROL.secondaryIcon} color={colors.ink}/>
      <Text style={[s.text,{flex:1}]}>{item}</Text>
     </Pressable>;
    })}
   </View>
   <View style={{gap:8}}>
    <Text style={s.formLabel}>Explica lo ocurrido</Text>
    <TextInput accessibilityLabel="Detalles de la denuncia" multiline value={details} onChangeText={setDetails} maxLength={1800} placeholder="Describe lo sucedido, fechas y cualquier información que ayude a verificarlo." placeholderTextColor={colors.muted} style={[s.formInput,{minHeight:135,textAlignVertical:"top"}]}/>
   </View>
   <Button secondary title={proof?"Prueba seleccionada: "+proof.name:"Adjuntar captura o fotografía (opcional)"} onPress={()=>void pick()}/>
   <Text style={s.muted}>No publiques datos privados de terceros. Solo se aceptan imágenes de hasta 2 MiB.</Text>
   {!!status&&<Text accessibilityLiveRegion="polite" style={s.text}>{status}</Text>}
   <Button title="Enviar denuncia" busy={busy} busyLabel="Enviando denuncia…" onPress={()=>void submit()}/>
   <Button title="Volver" variant="tertiary" onPress={()=>router.back()}/>
  </PageFrame>
 </>;
}

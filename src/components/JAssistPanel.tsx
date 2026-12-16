import {useState} from "react";
import {Text,View,TextInput,Pressable} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {router} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {Button,PageState,useUi} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {BottomSheet} from "./social-ui";
import {ProfilePreferenceSwitch} from "./ProfilePreferenceSwitch";
import {ProfileOptionsDrawer} from "./ProfileOptionsDrawer";
import {SettingsDrawerSection} from "./SettingsDrawerSurface";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {initialAssistSettings,selectedAssistChannels,ASSIST_SECTIONS,type AssistSection,type AssistDemoSettings} from "../lib/jassist-preview";
function Toggle({label,value,onChange,description,disabled=false}:{label:string;value:boolean;onChange:(v:boolean)=>void;description?:string;disabled?:boolean}){
 const {s}=useUi();
 return <View style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:JOBEEN_CONTROL.touchTarget}}>
  <View style={{flex:1,minWidth:0,gap:2}}><Text style={s.text}>{label}</Text>{!!description&&<Text style={s.muted}>{description}</Text>}</View>
  <ProfilePreferenceSwitch accessibilityLabel={label} disabled={disabled} value={value} onValueChange={onChange}/>
 </View>;
}
function Field({label,value,onChange,maxLength=160,numeric=false}:{label:string;value:string;onChange:(v:string)=>void;maxLength?:number;numeric?:boolean}){
 const {s}=useUi();
 return <View style={{gap:4}}><Text style={s.formLabel}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} maxLength={maxLength} keyboardType={numeric?"number-pad":"default"} style={s.formInput}/></View>;
}
export function JAssistPanel(){const focused=useIsFocused();return focused?<JAssistPanelPreview/>:null;}
function JAssistPanelPreview(){
 const {s,colors}=useUi();
 const [settings,setSettings]=useState<AssistDemoSettings>(initialAssistSettings);
 const [section,setSection]=useState<AssistSection|null>(null),[menu,setMenu]=useState(false);
 const [hours,setHours]=useState(""),[coverage,setCoverage]=useState(""),[faq,setFaq]=useState(""),[limit,setLimit]=useState("");
 const [collect,setCollect]=useState(true),[draft,setDraft]=useState(true);
 const channels=selectedAssistChannels(settings);
 const selected=ASSIST_SECTIONS.find(x=>x.id===section);
 function openInbox(pending=false){
  if(!channels)return;
  router.push({pathname:"/(tabs)/inbox",params:{assistPreview:channels,assistPending:pending?"1":"0"}});
 }
 function updateChannel(key:"services"|"jshop",value:boolean){setSettings(old=>{const next={...old,[key]:value};return {...next,enabled:!!selectedAssistChannels(next)&&next.enabled};});}
 function reset(){setSettings(initialAssistSettings());setHours("");setCoverage("");setFaq("");setLimit("");setCollect(true);setDraft(true);setMenu(false);}
 return <View style={{gap:12}}>
  <Text style={s.muted}>Vista previa privada. No se activa IA, no se guardan datos ni se envían respuestas.</Text>
  <View style={s.panel}>
   <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
    <Ionicons name="sparkles-outline" size={JOBEEN_CONTROL.icon} color={colors.primary}/>
    <View style={{flex:1,minWidth:0}}><Text style={s.h3}>JAssist</Text><Text style={s.muted}>{settings.enabled?"Activado · prueba":"Desactivado"}</Text></View>
    <Pressable accessibilityRole="button" accessibilityLabel="Opciones de JAssist" onPress={()=>setMenu(true)} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="ellipsis-horizontal" size={JOBEEN_CONTROL.icon} color={colors.ink}/></Pressable>
   </View>
   <Toggle label="Asistente" value={settings.enabled} disabled={!channels} onChange={enabled=>setSettings(old=>({...old,enabled:!!selectedAssistChannels(old)&&enabled}))} description="Activación de prueba"/>
   <Toggle label="Servicios" description="Consultas y presupuestos" value={settings.services} onChange={v=>updateChannel("services",v)}/>
   <Toggle label="JShop" description="Consultas de productos" value={settings.jshop} onChange={v=>updateChannel("jshop",v)}/>
   {!channels&&<Text style={s.muted}>Elige al menos un canal para probar el asistente.</Text>}
  </View>
  <View style={{flexDirection:"row",gap:8}}>
   {["Atendidas","Pendientes"].map((label,i)=><Pressable key={label} accessibilityRole="button" accessibilityLabel={label+" · abrir demostración"} accessibilityState={{disabled:!channels}} disabled={!channels} onPress={()=>openInbox(i===1)} style={[s.panel,{flex:1,minWidth:0,alignItems:"center",opacity:channels?1:0.65}]}><Text style={s.muted}>{label}</Text><Text style={s.h2}>—</Text></Pressable>)}
  </View>
  <View style={s.panel}>{ASSIST_SECTIONS.map(item=><SettingsMenuRow key={item.id} title={item.title} icon={item.icon} onPress={()=>setSection(item.id)}/>)}</View>
  <Button title="Probar" secondary disabled={!channels} onPress={()=>openInbox(false)}/>
  {selected&&<BottomSheet visible title={selected.title} onClose={()=>setSection(null)}><View style={{gap:12}}>
   <Text style={s.muted}>Configuración de ejemplo. No introduzcas datos reales de clientes.</Text>
   {section==="knowledge"&&<>
    <SettingsMenuRow title="Catálogo" icon="lock-closed-outline" description="Consultar estructura autorizada" onPress={()=>{setSection(null);router.push({pathname:"/panel-module",params:{module:"quotes",quote:"catalog"}});}}/>
    <SettingsMenuRow title="Plantillas JQuote" icon="documents-outline" onPress={()=>{setSection(null);router.push({pathname:"/panel-module",params:{module:"quotes",quote:"ai"}});}}/>
    <Field label="Pregunta frecuente de ejemplo" value={faq} onChange={setFaq} maxLength={240}/>
    <Text style={s.muted}>En la etapa funcional se usarán únicamente precios permitidos, catálogo autorizado y anuncios propios de JShop. No se copian datos ni se consulta el contenido real en esta prueba.</Text>
   </>}
   {section==="availability"&&<><Field label="Horario de ejemplo" value={hours} onChange={setHours}/><Field label="Cobertura de ejemplo" value={coverage} onChange={setCoverage}/><Text style={s.muted}>No confirma citas, entregas ni disponibilidad de productos.</Text></>}
   {section==="rules"&&<><Toggle label="Recopilar datos necesarios" value={collect} onChange={setCollect}/><Toggle label="Preparar borradores JQuote" value={draft} onChange={setDraft}/><Text style={s.muted}>Reglas obligatorias: no inventar precios, no divulgar precios ocultos, no confirmar ventas, reservas, descuentos, garantías ni presupuestos sin autorización. La revisión humana no puede desactivarse.</Text></>}
   {section==="usage"&&<><Field label="Límite de consultas de prueba" value={limit} onChange={v=>setLimit(v.replace(/[^0-9]/g,"").slice(0,5))} maxLength={5} numeric/><PageState kind="info" message="Sin proveedor conectado. No hay consumo, cuotas ni gastos reales."/></>}
   {section==="history"&&<PageState kind="info" title="Sin actividad real" message="El historial autorizado se habilitará en la etapa funcional."/>}
   <Button title="Listo" onPress={()=>setSection(null)}/>
  </View></BottomSheet>}
  <ProfileOptionsDrawer visible={menu} title="JAssist" dismissLabel="Cerrar opciones de JAssist" onClose={()=>setMenu(false)}>
   <SettingsDrawerSection><SettingsMenuRow title="Restablecer prueba" icon="refresh-outline" variant="action" onPress={reset}/><SettingsMenuRow title="Ver conversaciones" icon="chatbubbles-outline" variant="action" onPress={()=>{setMenu(false);openInbox(false);}}/></SettingsDrawerSection>
  </ProfileOptionsDrawer>
 </View>;
}

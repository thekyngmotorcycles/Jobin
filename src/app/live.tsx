import {useState,type ReactNode} from "react";
import {router,Stack,useLocalSearchParams} from "expo-router";
import {Pressable,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {Ionicons} from "@expo/vector-icons";
import {Button,Notice,PageFrame,useUi} from "../components/ui";
import {BottomSheet} from "../components/social-ui";
import {WorkRulesText} from "../components/WorkRulesFields";
import {MyWorkMedia} from "../components/MyWorkMedia";
import {LiveDevicePreview} from "../components/LiveDevicePreview";
import {loadSafety,loadWorkOptions,safetyMutation,WORK_ACTIVITIES,type SafetyStatus,type WorkOptions} from "../lib/safety-api";
import {loadWorkspace} from "../lib/professional-api";
import {livePreflight,liveVisibility,type LiveVisibility} from "../lib/live-preflight";
import {preferredLiveActivities,suggestedLiveActivity,suggestedLiveProfession} from "../lib/live-form-layout";
import {useScopedProfessionalAction,useProfessionalData} from "../state/useProfessionalData";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import type {MessageScope} from "../lib/message-session";

type Resource<T>={data:T|null;scope:MessageScope|null;loading:boolean;error:string;reload:()=>void};
type Sheet="profession"|"activity"|"visibility"|"employer"|"highlights"|"rules"|"availability";
const sheetTitles:Record<Sheet,string>={profession:"Profesión",activity:"Actividad",visibility:"Visibilidad",employer:"Representación",highlights:"Highlights automáticos",rules:"Reglas de transmisión",availability:"Disponibilidad"};
function sameScope(a:MessageScope|null,b:MessageScope|null):boolean{
 return !!a&&!!b&&a.owner===b.owner&&a.session===b.session;
}
function SettingRow({label,value,onPress,disabled=false}:{label:string;value:string;onPress:()=>void;disabled?:boolean}){
 const {s,colors}=useUi();
 return <Pressable accessibilityRole="button" accessibilityLabel={label+": "+value} disabled={disabled} accessibilityState={{disabled}} onPress={onPress}
  style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,paddingVertical:8,paddingHorizontal:8,flexDirection:"row",alignItems:"center",gap:8,borderBottomWidth:1,borderBottomColor:colors.line,opacity:disabled?.6:pressed?.7:1})}>
  <Text style={[s.text,{flex:1,minWidth:0}]}>{label}</Text>
  <Text style={[s.muted,{flex:1,minWidth:0,textAlign:"right"}]}>{value}</Text>
  <Ionicons name="chevron-forward" size={JOBEEN_CONTROL.secondaryIcon} color={colors.muted}/>
 </Pressable>;
}
function Choice({label,selected,onPress,disabled=false,detail}:{label:string;selected:boolean;onPress:()=>void;disabled?:boolean;detail?:string}){
 const {s,colors}=useUi();
 return <Pressable accessibilityRole="radio" aria-checked={selected} accessibilityState={{checked:selected,disabled}} accessibilityLabel={detail?label+". "+detail:label} disabled={disabled} onPress={onPress}
  style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:12,paddingVertical:10,paddingHorizontal:4,borderBottomWidth:1,borderBottomColor:colors.line,opacity:disabled?.5:pressed?.7:1})}>
  <View style={{flex:1,gap:3}}><Text style={s.text}>{label}</Text>{!!detail&&<Text style={s.muted}>{detail}</Text>}</View>
  <Ionicons name={selected?"radio-button-on":"radio-button-off"} size={JOBEEN_CONTROL.icon} color={colors.ink}/>
 </Pressable>;
}

/** Only one preparation form, one viewfinder and one publication request. */
function LivePreparation(){
 const safety=useProfessionalData(loadSafety,false,true);
 const options=useProfessionalData(loadWorkOptions,false,true);
 const matched=sameScope(safety.scope,options.scope);
 const scope=matched?safety.scope:null;
 // Never fetch the larger workspace for a single registered profession.
 const multiple=!!scope&&!options.error&&!options.loading&&(options.data?.professions.length??0)>1;
 const workspace=useProfessionalData(loadWorkspace,false,true,multiple);
 const registered=scope&&workspace.data&&sameScope(scope,workspace.scope)&&workspace.data.card.id===scope.owner&&!workspace.error&&!workspace.loading?workspace.data.professions:[];
 const suggested=suggestedLiveProfession(options.data?.professions??[],registered);
 return <LiveForm key={scope?scope.owner+":"+scope.session:"unverified"} safety={safety} options={options} scope={scope} suggested={suggested}/>;
}
function LiveForm({safety,options,scope,suggested}:{safety:Resource<SafetyStatus>;options:Resource<WorkOptions>;scope:MessageScope|null;suggested:string}){
 const {s,colors}=useUi();
 const [title,setTitle]=useState("");
 const [chosenProfession,setChosenProfession]=useState<string|null>(null);
 const [chosenActivity,setChosenActivity]=useState<string|null>(null);
 const [visibility,setVisibility]=useState<LiveVisibility>("public");
 const [employer,setEmployer]=useState<string|undefined>();
 const [consent,setConsent]=useState(false);
 const [sheet,setSheet]=useState<Sheet|null>(null);
 const [moreActivities,setMoreActivities]=useState(false);
 const action=useScopedProfessionalAction(safety.reload,scope);
 const verified=!!scope&&!options.error&&!options.loading&&!!options.data&&!safety.error&&!safety.loading&&!!safety.data;
 const professions=verified?options.data!.professions:[];
 const employers=verified?options.data!.employers:[];
 const profession=professions.some(p=>p.code===(chosenProfession??suggested))?(chosenProfession??suggested):"";
 const activity=profession?(chosenActivity??suggestedLiveActivity(profession)):"";
 const selectedVisibility=liveVisibility(activity,visibility);
 const blocked=!!(safety.data?.mediaBlocked||safety.data?.accountBlocked||safety.data?.permanent);
 const deviceScope=verified&&!blocked?scope:null;
 const readiness=livePreflight({
  safety:safety.data,options:options.data,safetyScope:safety.scope,optionsScope:options.scope,
  loading:safety.loading||options.loading,error:!!safety.error||!!options.error,title,profession,activity,employer,consent
 });
 const status=safety.loading||options.loading?"Comprobando…":!verified?"Sin verificar":blocked?"Cuenta restringida":safety.data?.providersReady?"Disponible para solicitud":"Servicio no disponible";
 const preferred=preferredLiveActivities(profession);
 const choose=(task:()=>void)=>{task();setSheet(null);};
 function openSheet(next:Sheet){setMoreActivities(false);setSheet(next);}
 function requestLive(){
  if(!readiness.ready||action.busy)return;
  const payload={title:title.trim(),profession,activity,employer,visibility:selectedVisibility,consent};
  void action.run(async(origin,check)=>{
   await check();
   await safetyMutation("jobin_request_work_live",payload,origin);
  },"Solicitud registrada. El estudio permanece privado hasta recibir supervisión válida.");
 }
 let sheetContent:ReactNode=null;
 if(sheet==="profession")sheetContent=<View>
  {professions.map(p=><Choice key={p.code} label={p.label} selected={profession===p.code} onPress={()=>choose(()=>{setChosenProfession(p.code);setChosenActivity(null);})}/>)}
  {!professions.length&&<><Text style={s.muted}>Registra una profesión en tu JCard. Las organizaciones necesitan un rubro preaprobado.</Text><Button secondary title="Ir a mi perfil" onPress={()=>{setSheet(null);router.push("/(tabs)/profile");}}/></>}
 </View>;
 if(sheet==="activity")sheetContent=<View>
  {!profession?<Text style={s.muted}>Selecciona primero tu profesión.</Text>:<>
   {WORK_ACTIVITIES.filter(a=>preferred.includes(a.value)).map(a=><Choice key={a.value} label={a.label} selected={activity===a.value} onPress={()=>choose(()=>setChosenActivity(a.value))}/>)}
   <Button secondary title={moreActivities?"Ocultar otras actividades":"Otras actividades"} onPress={()=>setMoreActivities(v=>!v)}/>
   {moreActivities&&WORK_ACTIVITIES.filter(a=>!preferred.includes(a.value)).map(a=><Choice key={a.value} label={a.label} selected={activity===a.value} onPress={()=>choose(()=>setChosenActivity(a.value))}/>)}
   <Text style={s.muted}>El servidor verifica si la actividad corresponde a tu profesión y tus permisos.</Text>
  </>}
 </View>;
 if(sheet==="visibility")sheetContent=<View>
  <Choice label="Público" selected={selectedVisibility==="public"} disabled={activity==="interview"} onPress={()=>choose(()=>setVisibility("public"))}/>
  <Choice label="Privado" selected={selectedVisibility==="private"} onPress={()=>choose(()=>setVisibility("private"))}/>
  {activity==="interview"&&<Text style={s.muted}>Las entrevistas siempre son privadas.</Text>}
 </View>;
 if(sheet==="employer")sheetContent=<View>
  <Choice label="Independiente o mi organización" selected={!employer} onPress={()=>choose(()=>setEmployer(undefined))}/>
  {employers.map(e=><Choice key={e.id} label={e.name} selected={employer===e.id} disabled={!e.approved||!e.representative} detail={!e.approved?"Empleo pendiente":!e.representative?"Sin permiso de representación":undefined} onPress={()=>choose(()=>setEmployer(e.id))}/>)}
 </View>;
 if(sheet==="highlights")sheetContent=<View style={{gap:12}}>
  <Text style={s.text}>En preparación</Text>
  <Text style={s.muted}>Opcionales. Solo se activarán con tu consentimiento. Podrás revisar los clips antes de publicarlos.</Text>
  <Text style={s.muted}>No se guardarán transmisiones completas.</Text>
 </View>;
 if(sheet==="rules")sheetContent=<View style={{gap:12}}>
  <WorkRulesText live/>
  <Button secondary title="Leer borrador de Términos" onPress={()=>{setSheet(null);router.push("/terms");}}/>
  <Button title="Volver" onPress={()=>setSheet(null)}/>
 </View>;
 if(sheet==="availability")sheetContent=<View style={{gap:12}}>
  <Text style={s.text}>{status}</Text>
  <Text style={s.muted}>{blocked?"Tu cuenta tiene una restricción de publicación.":!verified?"Verifica el acceso a tu cuenta y los requisitos.":safety.data?.providersReady?"La solicitud debe recibir supervisión válida antes de emitir.":"El servicio de video y moderación aún no está disponible. No se iniciará un Live sin supervisión."}</Text>
  {blocked?<Button secondary title="Ver mi sanción y apelaciones" onPress={()=>{setSheet(null);router.push("/safety");}}/>:<Button secondary title="Comprobar disponibilidad" onPress={()=>{setSheet(null);safety.reload();options.reload();}}/>}
 </View>;
 return <View style={{flex:1}}>
  <PageFrame kind="form">
   <LiveDevicePreview key={deviceScope?deviceScope.owner+":"+deviceScope.session:"unverified"} scope={deviceScope} presentation="compact" obscured={sheet!==null}/>
   <Pressable accessibilityRole="button" accessibilityLabel={"Disponibilidad: "+status} onPress={()=>openSheet("availability")} style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:8}}>
    <Ionicons name="information-circle-outline" size={JOBEEN_CONTROL.secondaryIcon} color={colors.muted}/>
    <Text style={[s.muted,{flex:1}]}>{status}</Text><Ionicons name="chevron-forward" size={JOBEEN_CONTROL.secondaryIcon} color={colors.muted}/>
   </Pressable>
   <View style={{gap:4}}><Text style={s.formLabel}>Título del Live</Text><TextInput accessibilityLabel="Título del Live" placeholder="¿En qué estás trabajando?" placeholderTextColor={colors.muted} value={title} onChangeText={setTitle} maxLength={160} editable={verified&&!action.busy} style={s.formInput}/></View>
   <View style={[s.panel,{padding:4,gap:0}]}>
    <SettingRow label="Profesión" value={professions.find(p=>p.code===profession)?.label??"Seleccionar"} disabled={!verified||action.busy} onPress={()=>openSheet("profession")}/>
    <SettingRow label="Actividad" value={WORK_ACTIVITIES.find(a=>a.value===activity)?.label??"Seleccionar"} disabled={!verified||action.busy} onPress={()=>openSheet("activity")}/>
    <SettingRow label="Visibilidad" value={selectedVisibility==="private"?"Privado":"Público"} disabled={!verified||action.busy} onPress={()=>openSheet("visibility")}/>
    <SettingRow label="Representación" value={employer?employers.find(e=>e.id===employer)?.name??"Verificar":"Independiente / mi organización"} disabled={!verified||action.busy} onPress={()=>openSheet("employer")}/>
    <SettingRow label="Highlights" value="En preparación" onPress={()=>openSheet("highlights")}/>
   </View>
   <View style={{gap:2}}>
    <Pressable accessibilityRole="checkbox" accessibilityState={{checked:consent,disabled:!verified||action.busy}} disabled={!verified||action.busy} accessibilityLabel="Acepto las reglas de contenido profesional" onPress={()=>setConsent(v=>!v)}
     style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:10,paddingVertical:6}}>
     <Ionicons name={consent?"checkbox":"square-outline"} color={colors.ink} size={JOBEEN_CONTROL.icon}/><Text style={[s.text,{flex:1}]}>Confirmo que mostraré mi trabajo y acepto las reglas.</Text>
    </Pressable>
    <Text style={s.muted}>Sin menores, desnudos, material sexual, sangre ni violencia.</Text>
    <Button variant="tertiary" title="Ver reglas completas" onPress={()=>openSheet("rules")}/>
   </View>
   {!!action.notice&&<Notice text={action.notice} onClose={()=>action.setNotice("")}/>}
  </PageFrame>
  <SafeAreaView edges={["bottom","left","right"]} style={{backgroundColor:colors.paper,borderTopWidth:1,borderTopColor:colors.line}}>
   <View style={{paddingHorizontal:16,paddingVertical:8,gap:4,maxWidth:720,width:"100%",alignSelf:"center"}}>
    {!readiness.ready&&<Text accessibilityLiveRegion="polite" style={[s.muted,{textAlign:"center"}]}>{!verified||blocked||!safety.data?.providersReady?status:readiness.reason}</Text>}
    <Button title={readiness.ready?"Solicitar transmisión":"Transmitir"} busy={action.busy} busyLabel="Preparando…" disabled={!readiness.ready} onPress={requestLive}/>
   </View>
  </SafeAreaView>
  {sheet!==null&&<BottomSheet visible onClose={()=>setSheet(null)} title={sheetTitles[sheet]}>{sheetContent}</BottomSheet>}
 </View>;
}
function LiveStudio({fromPreparation}:{fromPreparation:boolean}){
 return <PageFrame kind="management">
  <Button title="Preparar transmisión" onPress={()=>{if(fromPreparation&&router.canGoBack())router.back();else router.replace("/live");}}/>
  <MyWorkMedia kind="live" studio/>
 </PageFrame>;
}
export default function Live(){
 const {view,from}=useLocalSearchParams<{view?:string;from?:string}>();
 const {s}=useUi();
 const studio=view==="studio";
 return <>
  <Stack.Screen options={{title:studio?"Estudio":"Transmitir",headerRight:studio?undefined:()=>(
   <Pressable accessibilityRole="button" accessibilityLabel="Mis transmisiones, Estudio" onPress={()=>{if(view==="emitter"&&from==="studio"&&router.canGoBack())router.back();else router.push({pathname:"/live",params:{view:"studio",from:"prepare"}});}}
    style={{minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,justifyContent:"center",paddingHorizontal:8}}>
    <Text style={s.formLabel}>Estudio</Text>
   </Pressable>)}}/>
  {studio?<LiveStudio fromPreparation={from==="prepare"}/>:<LivePreparation/>}
 </>;
}

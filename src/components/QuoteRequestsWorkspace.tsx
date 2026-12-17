import {useEffect,useRef,useState} from "react";
import {CaseDetail,ServiceCaseInbox} from "./ServiceCaseInbox";
import {ProfilePreferenceSwitch} from "./ProfilePreferenceSwitch";
import {ClientRequestHub,type QuoteRecipient} from "./ClientRequestHub";
import type {ClientQuoteOverview} from "../lib/jquote-client-overview";
import type {CaseRole,CaseSummary,ServiceCaseRepository} from "../lib/service-case";
import {findProfessionals,type ProfessionalSearchResult} from "../lib/professional-api";
import type {MessageScope} from "../lib/message-session";
import {newJQuoteOperationId} from "../lib/jquote-local-config";
import type {QuoteVersionHistoryRepository} from "../lib/quote-version";
import type {CaseEditorAccess} from "./CaseDraftPicker";
import type {QuoteDecisionAccess} from "../lib/quote-decision-flow";
import {Text,TextInput,View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Ionicons} from "@expo/vector-icons";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {Button,PageState,useUi} from "./ui";
import {REQUEST_KINDS,REQUEST_FILTERS,REQUEST_FILTER_LABELS,CASE_SECTIONS,SOURCE_LABELS,requestKind,type QuoteSource,type RequestKind,type RequestFilter} from "../lib/quote-request-ui";
const filters=REQUEST_FILTERS.map(id=>({id,label:REQUEST_FILTER_LABELS[id]}));

type RequestAccess={scope:MessageScope;receive:(enabled?:boolean)=>Promise<boolean>;overview?:()=>Promise<ClientQuoteOverview>};
const directions=[{id:"recipient",label:"Recibidas"},{id:"requester",label:"Enviadas"}] as const;
type SubmitAccess=RequestAccess&{repository:ServiceCaseRepository;onCreated:()=>void};
/** The unconfigured routes remain preview-only; only the approved inbox/panel can bind a live target. */
export function QuoteRequestSheet({source,recipient,initialKind,initialDescription,onClose,access,initialTarget}:{source:QuoteSource;recipient?:string;initialKind?:RequestKind;initialDescription?:string;onClose:()=>void;access?:SubmitAccess;initialTarget?:QuoteRecipient}){
 const {s,colors}=useUi();
 const [kind,setKind]=useState<RequestKind|null>(initialKind??null);
 const [review,setReview]=useState(false);
 const [description,setDescription]=useState(initialDescription??"");
 const [area,setArea]=useState("");
 const [availability,setAvailability]=useState("");
 const live=(source==="panel"||source==="inbox")?access:undefined;
 const [query,setQuery]=useState(""),[matches,setMatches]=useState<ProfessionalSearchResult[]>([]);
 const [target,setTarget]=useState<QuoteRecipient|null>(initialTarget??null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(""),[searched,setSearched]=useState(false);
 const [uncertain,setUncertain]=useState(false);
 const pending=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function search(){
  if(!live||query.trim().length<2||pending.current)return;
  pending.current=true;setBusy(true);setError("");setMatches([]);
  try{
   const rows=await findProfessionals(query.trim(),"","","",live.scope);
   if(mounted.current){setMatches(rows.filter(row=>row.id!==live.scope.owner).slice(0,20));setSearched(true);}
  }catch{if(mounted.current)setError("No se pudo verificar la búsqueda.");}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 async function submit(){
  if(!live||!kind||!target||pending.current||uncertain||!description.trim())return;
  pending.current=true;setBusy(true);setError("");
  try{
   await live.repository.create({operationId:newJQuoteOperationId(),request:{recipientId:target.id,kind,source,description,area,availability}});
   if(mounted.current)live.onCreated();
  }catch{if(mounted.current){setUncertain(true);setError("No se pudo confirmar el envío. Revisa Solicitudes antes de volver a intentar.");}}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 const choice=requestKind(kind);
 function choose(next:RequestKind){
  setKind(next);setReview(false);setDescription(initialDescription??"");setArea("");setAvailability("");
 }
 return <BottomSheet visible title={review?"Revisar solicitud":choice?choice.title:"¿Qué necesitas?"} onClose={()=>{if(!pending.current)onClose();}}>
  <View style={{gap:12}}>
   <Text style={s.muted}>{live?"Solicitud privada. Confirma el destinatario antes de enviarla.":"Vista previa · "+SOURCE_LABELS[source]+". No se envía ni guarda información. Usa únicamente datos de ejemplo."}</Text>
   {!!error&&<Text accessibilityRole="alert" style={s.muted}>{error}</Text>}
   {!choice&&target&&<Text style={s.text}>Destinatario: {target.name}</Text>}
   {!choice?REQUEST_KINDS.map(item=><SettingsMenuRow key={item.id} title={item.title} description={item.description} icon={item.icon} onPress={()=>choose(item.id)}/>):review?<>
    <View style={s.panel}>
     <Text style={s.h3}>Destinatario</Text>
     <Text style={s.text}>{live?target?.name:recipient?recipient+" · demostración":"Profesional o empresa · demostración"}</Text>
     <Text style={s.h3}>Servicio</Text><Text style={s.text}>{choice.title}</Text>
     <Text style={s.h3}>Descripción</Text><Text style={s.text}>{description.trim()}</Text>
     <Text style={s.h3}>Zona aproximada</Text><Text style={s.text}>{area.trim()||"Sin indicar"}</Text>
     <Text style={s.h3}>Preferencia horaria</Text><Text style={s.text}>{availability.trim()||"Sin indicar"}</Text>
     <Text style={s.muted}>{choice.evaluation} No se ha confirmado ningún precio, visita ni contratación.</Text>
    </View>
    <Button title="Editar solicitud" secondary disabled={busy||uncertain} onPress={()=>setReview(false)}/>
    {live?<Button title="Enviar solicitud" disabled={busy||uncertain||!target} onPress={()=>void submit()}/>:<Button title="Enviar solicitud · En preparación" disabled onPress={()=>{}}/>}
    <Button title={live?"Cerrar":"Cerrar vista previa"} disabled={busy} secondary onPress={onClose}/>
   </>:<>
    <View style={s.panel}>
     {live&&<View style={{gap:8}}>
      <Text style={s.formLabel}>Destinatario</Text>
      {target?<SettingsMenuRow title={target.name} description={target.handle} icon="person-outline" onPress={()=>setTarget(null)}/>:<>
       <TextInput accessibilityLabel="Buscar profesional o empresa" value={query} maxLength={80} editable={!busy} onChangeText={v=>{setQuery(v);setSearched(false);setMatches([]);}} style={s.formInput}/>
       <Button title="Buscar" secondary disabled={busy||query.trim().length<2} onPress={()=>void search()}/>
       {searched&&matches.length===0&&<Text style={s.muted}>Sin resultados.</Text>}
       {matches.map(row=><SettingsMenuRow key={row.id} title={row.name} description={row.handle} icon="person-outline" onPress={()=>setTarget(row)}/>)}
      </>}
     </View>}
     <Text style={s.formLabel}>{choice.prompt}</Text>
     <TextInput accessibilityLabel={live?"Descripción del trabajo":"Descripción de ejemplo"} value={description} onChangeText={setDescription} placeholder="Describe el trabajo" placeholderTextColor={colors.muted} maxLength={1000} multiline style={[s.formInput,{minHeight:96,textAlignVertical:"top"}]}/>
     <Text style={s.muted}>{choice.evaluation} Las tarifas dependerán de las condiciones autorizadas del negocio.</Text>
     <Text style={s.formLabel}>Zona aproximada (opcional)</Text>
     <TextInput accessibilityLabel={live?"Zona aproximada":"Zona aproximada de ejemplo"} value={area} onChangeText={setArea} placeholder="Barrio o ciudad, sin dirección exacta" placeholderTextColor={colors.muted} maxLength={100} style={s.formInput}/>
     <Text style={s.formLabel}>Preferencia horaria (opcional)</Text>
     <TextInput accessibilityLabel={live?"Preferencia horaria":"Preferencia horaria de ejemplo"} value={availability} onChangeText={setAvailability} placeholder="Por ejemplo, por la mañana" placeholderTextColor={colors.muted} maxLength={100} style={s.formInput}/>
     <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
      <Ionicons name="images-outline" size={20} color={colors.muted}/>
      <Text style={[s.muted,{flex:1}]}>Fotografías opcionales · almacenamiento privado en preparación.</Text>
     </View>
    </View>
    <Button title="Revisar solicitud" disabled={busy||!description.trim()||(!!live&&!target)} onPress={()=>setReview(true)}/>
    <Button title="Cambiar tipo de servicio" secondary onPress={()=>{setKind(null);setDescription("");setArea("");setAvailability("");}}/>
   </>}
  </View>
 </BottomSheet>;
}
function QuoteCasePreview({onClose}:{onClose:()=>void}){
 const {s}=useUi();
 const [section,setSection]=useState<string|null>(null);
 const selected=CASE_SECTIONS.find(item=>item.id===section);
 return <BottomSheet visible title={selected?.title??"Expediente de servicio"} onClose={onClose}>
  <View style={{gap:12}}>
   <Text style={s.muted}>Estructura de vista previa · no corresponde a un expediente real.</Text>
   {selected?<><PageState kind="info" title="En preparación" message={selected.description}/><Button secondary title="Volver al expediente" onPress={()=>setSection(null)}/></>:CASE_SECTIONS.map(item=><SettingsMenuRow key={item.id} title={item.title} icon={item.icon} onPress={()=>setSection(item.id)}/>)}
  </View>
 </BottomSheet>;
}
/** Same list surface in Panel and Messages. Real case access requires server authorization. */
export function QuoteRequestsWorkspace({context,repository,quoteHistory,editorAccess,decisionAccess,requestAccess,initialCaseFilter}:{context:"panel"|"inbox";repository?:ServiceCaseRepository;quoteHistory?:QuoteVersionHistoryRepository;editorAccess?:CaseEditorAccess;decisionAccess?:QuoteDecisionAccess;requestAccess?:RequestAccess;initialCaseFilter?:RequestFilter}){
 const {s,colors}=useUi();
 const [filter,setFilter]=useState<RequestFilter>("all");
 const [preview,setPreview]=useState<"request"|"case"|null>(null);
 const [listEpoch,setListEpoch]=useState(0);
 const [direction,setDirection]=useState<CaseRole>("recipient");
 const [hub,setHub]=useState(false),[target,setTarget]=useState<QuoteRecipient|null>(null),[recent,setRecent]=useState<CaseSummary|null>(null);
 const focused=useIsFocused();
 useEffect(()=>{if(!focused){setPreview(null);setHub(false);setTarget(null);setRecent(null);}},[focused]);
 function selectDirection(value:CaseRole){setHub(false);setTarget(null);setRecent(null);setDirection(value);}
 if(repository)return focused?<View style={{gap:12}}>
  {hub&&requestAccess&&direction==="requester"?<>
   <ClientRequestHub scope={requestAccess.scope} overview={requestAccess.overview} refreshKey={listEpoch} onBack={()=>{setHub(false);setTarget(null);setRecent(null);}}
    onSelect={setTarget} onOpenRecent={setRecent}/>
   {target&&<QuoteRequestSheet key={target.id} source={context} initialTarget={target} onClose={()=>setTarget(null)}
    access={{...requestAccess,repository,onCreated:()=>{setTarget(null);setHub(false);setListEpoch(n=>n+1);}}}/>}
   {recent&&<CaseDetail key={recent.id} repository={repository} quoteHistory={quoteHistory} editorAccess={editorAccess} decisionAccess={decisionAccess}
    role="requester" id={recent.id} operationId={newJQuoteOperationId} onClose={()=>setRecent(null)} onDecisionReviewed={()=>setListEpoch(n=>n+1)}/>}
  </>:<>
   <ProfileSegmentedSelector<CaseRole> options={directions} value={direction} onSelect={selectDirection} label="Contexto de solicitudes" testID="quote-request-direction"/>
   {requestAccess&&context==="panel"&&direction==="recipient"&&<ReceivingControl receive={requestAccess.receive}/>}
   {requestAccess&&direction==="requester"&&<Button title="Solicitar presupuesto" secondary onPress={()=>setHub(true)}/>}
   <View key={direction}>
    <ServiceCaseInbox key={listEpoch} initialFilter={initialCaseFilter} role={direction} context={context} repository={repository} quoteHistory={quoteHistory} editorAccess={editorAccess} decisionAccess={decisionAccess} operationId={requestAccess?newJQuoteOperationId:undefined}/>
   </View>
  </>}
 </View>:null;
 return <View style={{gap:12}}>
  <ProfileSegmentedSelector<RequestFilter> options={filters} value={filter} onSelect={setFilter} label="Estado de las solicitudes" testID={"quote-requests-"+context}/>
  <View style={s.panel}>
   <Ionicons name="mail-unread-outline" size={28} color={colors.muted} style={{alignSelf:"center"}}/>
   <PageState kind="info" title="En preparación" message={"Las solicitudes "+(filter==="all"?"de servicios":REQUEST_FILTER_LABELS[filter].toLowerCase())+" estarán disponibles aquí cuando se habilite el expediente compartido."}/>
  </View>
  <Text style={s.muted}>Vista previa de las herramientas. No hay solicitudes reales disponibles.</Text>
  <Button title="Vista previa de solicitud" secondary onPress={()=>setPreview("request")}/>
  <Button title="Ver estructura del expediente" secondary onPress={()=>setPreview("case")}/>
  {focused&&preview==="request"&&<QuoteRequestSheet source={context} onClose={()=>setPreview(null)}/>}
  {focused&&preview==="case"&&<QuoteCasePreview onClose={()=>setPreview(null)}/>}
 </View>;
}

function ReceivingControl({receive}:{receive:RequestAccess["receive"]}){
 const {s}=useUi();
 const [value,setValue]=useState<boolean|null>(null),[busy,setBusy]=useState(true),[error,setError]=useState(false),[retry,setRetry]=useState(0);
 const pending=useRef(false),generation=useRef(0);
 useEffect(()=>{
  const current=++generation.current;
  pending.current=true;setBusy(true);setValue(null);setError(false);
  // Automatic read on entry; a read must never implicitly grant consent.
  void receive().then(result=>{if(generation.current===current)setValue(result);},()=>{if(generation.current===current)setError(true);})
   .finally(()=>{if(generation.current===current){pending.current=false;setBusy(false);}});
  return()=>{generation.current++;pending.current=false;};
 },[receive,retry]);
 async function update(next:boolean){
  if(pending.current||value===null||next===value)return;
  const current=generation.current;
  pending.current=true;setBusy(true);setError(false);
  try{const result=await receive(next);if(generation.current===current)setValue(result);}
  catch{if(generation.current===current){setValue(null);setError(true);}}
  finally{if(generation.current===current){pending.current=false;setBusy(false);}}
 }
 return <View style={{gap:6}}>
  <View style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:48}}>
   <Text style={[s.text,{flex:1}]}>Recibir solicitudes</Text>
   {value===null?<Text accessibilityLiveRegion="polite" style={s.muted}>{busy?"Verificando…":"No disponible"}</Text>:
    <ProfilePreferenceSwitch accessibilityLabel="Recibir solicitudes" value={value} disabled={busy} onValueChange={next=>void update(next)}/>}
  </View>
  {error&&<PageState kind="error" message="No se pudo confirmar la recepción. Comprueba el estado antes de cambiarlo." actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>}
 </View>;
}

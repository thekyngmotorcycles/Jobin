import {useEffect,useRef,useState} from "react";
import {ServiceCaseInbox} from "./ServiceCaseInbox";
import type {ServiceCaseRepository} from "../lib/service-case";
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

type RequestAccess={scope:MessageScope;receive:(enabled?:boolean)=>Promise<boolean>};
type SubmitAccess=RequestAccess&{repository:ServiceCaseRepository;onCreated:()=>void};
/** The unconfigured routes remain preview-only; only the approved inbox/panel can bind a live target. */
export function QuoteRequestSheet({source,recipient,initialKind,initialDescription,onClose,access}:{source:QuoteSource;recipient?:string;initialKind?:RequestKind;initialDescription?:string;onClose:()=>void;access?:SubmitAccess}){
 const {s,colors}=useUi();
 const [kind,setKind]=useState<RequestKind|null>(initialKind??null);
 const [review,setReview]=useState(false);
 const [description,setDescription]=useState(initialDescription??"");
 const [area,setArea]=useState("");
 const [availability,setAvailability]=useState("");
 const live=(source==="panel"||source==="inbox")?access:undefined;
 const [query,setQuery]=useState(""),[matches,setMatches]=useState<ProfessionalSearchResult[]>([]);
 const [target,setTarget]=useState<ProfessionalSearchResult|null>(null);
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
     <TextInput accessibilityLabel="Descripción de ejemplo" value={description} onChangeText={setDescription} placeholder="Describe el trabajo" placeholderTextColor={colors.muted} maxLength={1000} multiline style={[s.formInput,{minHeight:96,textAlignVertical:"top"}]}/>
     <Text style={s.muted}>{choice.evaluation} Las tarifas dependerán de las condiciones autorizadas del negocio.</Text>
     <Text style={s.formLabel}>Zona aproximada (opcional)</Text>
     <TextInput accessibilityLabel="Zona aproximada de ejemplo" value={area} onChangeText={setArea} placeholder="Barrio o ciudad, sin dirección exacta" placeholderTextColor={colors.muted} maxLength={100} style={s.formInput}/>
     <Text style={s.formLabel}>Preferencia horaria (opcional)</Text>
     <TextInput accessibilityLabel="Preferencia horaria de ejemplo" value={availability} onChangeText={setAvailability} placeholder="Por ejemplo, por la mañana" placeholderTextColor={colors.muted} maxLength={100} style={s.formInput}/>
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
export function QuoteRequestsWorkspace({context,repository,quoteHistory,editorAccess,decisionAccess,requestAccess}:{context:"panel"|"inbox";repository?:ServiceCaseRepository;quoteHistory?:QuoteVersionHistoryRepository;editorAccess?:CaseEditorAccess;decisionAccess?:QuoteDecisionAccess;requestAccess?:RequestAccess}){
 const {s,colors}=useUi();
 const [filter,setFilter]=useState<RequestFilter>("all");
 const [preview,setPreview]=useState<"request"|"case"|null>(null);
 const [listEpoch,setListEpoch]=useState(0);
 const focused=useIsFocused();
 useEffect(()=>{if(!focused)setPreview(null);},[focused]);
 if(repository)return focused?<View style={{gap:12}}>
  {requestAccess&&<Button title="Nueva solicitud" secondary onPress={()=>setPreview("request")}/>}
  {requestAccess&&context==="panel"&&<ReceivingControl receive={requestAccess.receive}/>}
  <ServiceCaseInbox key={listEpoch} context={context} repository={repository} quoteHistory={quoteHistory} editorAccess={editorAccess} decisionAccess={decisionAccess} operationId={requestAccess?newJQuoteOperationId:undefined}/>
  {preview==="request"&&requestAccess&&<QuoteRequestSheet source={context} onClose={()=>setPreview(null)}
   access={{...requestAccess,repository,onCreated:()=>{setPreview(null);setListEpoch(n=>n+1);}}}/>}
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
 const [value,setValue]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState(false);
 const pending=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 async function update(next?:boolean){
  if(pending.current)return;
  pending.current=true;setBusy(true);setError(false);
  try{const result=await receive(next);if(mounted.current)setValue(result);}
  catch{if(mounted.current){setValue(null);setError(true);}}
  finally{pending.current=false;if(mounted.current)setBusy(false);}
 }
 return value===null?<Button title={error?"Reintentar recepción":"Configurar recepción de solicitudes"} secondary disabled={busy} onPress={()=>void update()}/>
 :<Button title={value?"Desactivar recepción de solicitudes":"Activar recepción de solicitudes"} secondary disabled={busy} onPress={()=>void update(!value)}/>;
}

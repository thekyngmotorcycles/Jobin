import {useEffect,useRef,useState} from "react";
import {Platform,Text,TextInput,View} from "react-native";
import {findProfessionals,type ProfessionalSearchResult} from "../lib/professional-api";
import {myContacts,type ContactPerson} from "../lib/professional-contacts";
import type {MessageScope} from "../lib/message-session";
import type {CaseSummary} from "../lib/service-case";
import type {ClientQuoteOverview} from "../lib/jquote-client-overview";
import {requestKind,REQUEST_STATUS} from "../lib/quote-request-ui";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {Button,PageState,useUi} from "./ui";

export type QuoteRecipient={id:string;name:string;handle?:string};
type Props={scope:MessageScope;overview?:()=>Promise<ClientQuoteOverview>;refreshKey:number;onBack:()=>void;onSelect:(target:QuoteRecipient)=>void;onOpenRecent:(row:CaseSummary)=>void};
const sources=[{id:"contacts",label:"Mis contactos"},{id:"general",label:"Profesionales"}] as const;
/** One client workspace, mounted on demand. Contacts use the existing private
 * network and the general search uses the existing professional search.
 * Neither a contact nor a search result grants service eligibility. */
export function ClientRequestHub({scope,overview,refreshKey,onBack,onSelect,onOpenRecent}:Props){
 const {s,colors}=useUi();
 const [width,setWidth]=useState(0);
 const wide=Platform.OS==="web"&&width>=720;
 const [source,setSource]=useState<"contacts"|"general">("contacts");
 const [query,setQuery]=useState("");
 const [contacts,setContacts]=useState<ContactPerson[]|null>(null),[contactError,setContactError]=useState(false),[contactRetry,setContactRetry]=useState(0);
 const [matches,setMatches]=useState<ProfessionalSearchResult[]|null>(null),[searchError,setSearchError]=useState(false),[searchBusy,setSearchBusy]=useState(false);
 const [summary,setSummary]=useState<ClientQuoteOverview|null>(null),[summaryError,setSummaryError]=useState(false),[summaryRetry,setSummaryRetry]=useState(0);
 const searchGeneration=useRef(0),searchPending=useRef(false);
 useEffect(()=>{
  let active=true;setContacts(null);setContactError(false);
  void myContacts(scope).then(rows=>{if(active)setContacts(rows.filter(row=>row.direction==="accepted"&&row.status==="accepted"&&row.id!==scope.owner));},()=>{if(active)setContactError(true);});
  return()=>{active=false;};
 },[scope,contactRetry]);
 useEffect(()=>{
  let active=true;setSummary(null);setSummaryError(false);
  if(overview)void overview().then(data=>{if(active)setSummary(data);},()=>{if(active)setSummaryError(true);});
  return()=>{active=false;};
 },[overview,refreshKey,summaryRetry]);
 useEffect(()=>()=>{searchGeneration.current++;searchPending.current=false;},[scope]);
 function resetSearch(){
  searchGeneration.current++;searchPending.current=false;setSearchBusy(false);setMatches(null);setSearchError(false);
 }
 function changeSource(next:"contacts"|"general"){resetSearch();setSource(next);setQuery("");}
 async function search(){
  if(source!=="general"||query.trim().length<2||searchPending.current)return;
  const generation=++searchGeneration.current;searchPending.current=true;setSearchBusy(true);setSearchError(false);setMatches(null);
  try{const rows=await findProfessionals(query.trim(),"","","",scope);if(searchGeneration.current===generation)setMatches(rows.filter(row=>row.id!==scope.owner).slice(0,20));}
  catch{if(searchGeneration.current===generation)setSearchError(true);}
  finally{if(searchGeneration.current===generation){searchPending.current=false;setSearchBusy(false);}}
 }
 const visible=(contacts??[]).filter(row=>row.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const results:QuoteRecipient[]=source==="contacts"?visible:matches??[];
 const searching=source==="contacts"?contacts===null&&!contactError:searchBusy;
 const failed=source==="contacts"?contactError:searchError;
 const stats=summary&&[{label:"Solicitudes",value:summary.requested},{label:"Presupuestos recibidos",value:summary.quoted},{label:"Pendientes",value:summary.pending},{label:"Aceptados",value:summary.accepted},{label:"Rechazados",value:summary.rejected}];
 return <View style={{gap:12}} onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
  <SettingsMenuRow title="Volver a enviadas" icon="arrow-back-outline" variant="action" onPress={onBack}/>
  <Text accessibilityRole="header" style={s.h2}>Solicitar presupuesto</Text>
  <View style={{flexDirection:wide?"row":"column",alignItems:"stretch",gap:12}}>
   <View style={{flex:wide?1:undefined,minWidth:0,gap:12}}>
    <ProfileSegmentedSelector options={sources} value={source} onSelect={changeSource} label="Buscar destinatario" testID="quote-target-source"/>
    <TextInput accessibilityLabel={source==="contacts"?"Buscar contacto":"Buscar profesional o empresa"} value={query} placeholder={source==="contacts"?"Buscar contacto":"Buscar profesional o empresa"} placeholderTextColor={colors.muted} maxLength={80}
     onChangeText={value=>{resetSearch();setQuery(value);}} onSubmitEditing={()=>void search()} style={s.formInput}/>
    {source==="general"&&<Button title="Buscar" secondary disabled={searchBusy||query.trim().length<2} onPress={()=>void search()}/>}
    <View style={s.panel}>
     <Text accessibilityRole="header" style={s.h3}>{source==="contacts"?"Mis contactos":"Profesionales y empresas"}</Text>
     <Text style={s.muted}>La solicitud se enviará solo si el destinatario está autorizado y admite solicitudes.</Text>
     {searching?<PageState kind="loading"/>:failed?<PageState kind="error" message="No se pudo verificar la búsqueda." actionLabel="Reintentar" onAction={()=>source==="contacts"?setContactRetry(n=>n+1):void search()}/>:results.length?results.map(row=><SettingsMenuRow key={row.id} title={row.name} description={row.handle} icon="person-outline" onPress={()=>onSelect(row)}/>):<PageState kind="info" message={source==="general"&&matches===null?"Busca un profesional por nombre o especialidad.":source==="contacts"?"No hay contactos que coincidan.":"Sin resultados."}/>}
     {source==="contacts"&&contacts!==null&&contacts.length>=300&&<Text style={s.muted}>Mostrando hasta 300 relaciones. Usa la búsqueda general para otros profesionales.</Text>}
    </View>
   </View>
   <View style={{flex:wide?1:undefined,minWidth:0,gap:12}}>
    <View style={s.panel}>
     <Text accessibilityRole="header" style={s.h3}>Resumen</Text>
     {!overview?<PageState kind="info" message="Resumen no disponible."/>:summaryError?<PageState kind="error" message="No se pudo verificar el resumen." actionLabel="Reintentar" onAction={()=>setSummaryRetry(n=>n+1)}/>:!stats?<PageState kind="loading"/>:
      <View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>{stats.map(item=><View key={item.label} style={{minWidth:90,flexBasis:"42%",flexGrow:1,gap:3}}><Text style={s.muted}>{item.label}</Text><Text style={s.h2}>{item.value}</Text></View>)}</View>}
     <Text style={s.muted}>Cada expediente se cuenta una vez; no representa pagos.</Text>
    </View>
    <View style={s.panel}>
     <Text accessibilityRole="header" style={s.h3}>Presupuestos recientes</Text>
     {summary?summary.recent.length?summary.recent.map(row=><SettingsMenuRow key={row.id} title={requestKind(row.kind)?.title??"Presupuesto"} value={REQUEST_STATUS[row.status]} description={new Date(row.updatedAt).toLocaleDateString()} icon="document-text-outline" onPress={()=>onOpenRecent(row)}/>):<PageState kind="info" message="Sin presupuestos recientes."/>:<Text style={s.muted}>Historial no disponible hasta verificar el resumen.</Text>}
    </View>
   </View>
  </View>
 </View>;
}

import {useCallback,useState} from "react";
import {Text,View,Pressable,TextInput} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {useIsFocused} from "@react-navigation/native";
import {Button,PageState,useUi} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {BottomSheet} from "./social-ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {getEmployerLinks,type EmployerLink} from "../lib/employer-links";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {useProfessionalData} from "../state/useProfessionalData";
import {companyTeamLinks,teamSummary,teamRows,TEAM_SECTIONS,TEAM_ROLES,EXAMPLE_CANDIDATES,assignmentReadiness,confirmExampleAssignment,type TeamSection} from "../lib/jteam-workspace";
const STATUS={pending:"Solicitud pendiente",approved:"Vínculo verificado",ended:"Vínculo finalizado",rejected:"Solicitud rechazada",withdrawn:"Solicitud retirada"} as const;
const TITLES:Record<TeamSection,string>={members:"Integrantes",requests:"Solicitudes",jobs:"Trabajos",skills:"Aptitudes y acreditaciones",performance:"Rendimiento",roles:"Roles y permisos",history:"Historial laboral"};
/** Presentation blocks can be composed into mobile sheets or a future approved desktop detail pane. */
export function TeamMemberDetail({member,onPublicCard}:{member:EmployerLink;onPublicCard:()=>void}){
 const {s,colors}=useUi();
 const [detail,setDetail]=useState<string|null>(null);
 return <View style={{gap:12}}>
  <View style={{alignItems:"center",gap:8}}>
   <Ionicons name="person-circle-outline" size={56} color={colors.muted}/>
   <Text style={s.h3}>{member.worker_name}</Text><Text style={s.muted}>{STATUS[member.status]}</Text>
  </View>
  <View style={s.panel}>
   <SettingsMenuRow title="Ver JCard" icon="id-card-outline" onPress={onPublicCard}/>
   {["Aptitudes","Certificaciones","Trabajos realizados","Permisos"].map(title=><SettingsMenuRow key={title} title={title} value="En preparación" icon="lock-closed-outline" onPress={()=>setDetail(detail===title?null:title)}/>)}
   {!!detail&&<PageState kind="info" title={detail} message="Los datos autorizados estarán disponibles cuando se habilite este módulo. No se infieren aptitudes, roles ni resultados del vínculo laboral."/>}
  </View>
 </View>;
}
export function TeamAssignmentPreview(){
 const {s}=useUi();
 const [selected,setSelected]=useState<string|null>(null),[confirmed,setConfirmed]=useState<string|null>(null);
 return <View style={{gap:12}}>
  <Text style={s.muted}>Demostración ficticia · no crea trabajos ni asignaciones reales.</Text>
  <View style={s.panel}><Text style={s.h3}>Instalación de equipo HVAC · Ejemplo</Text><Text style={s.text}>Requisitos: aptitud de instalación acreditada y disponibilidad confirmada.</Text></View>
  {EXAMPLE_CANDIDATES.map(row=>{const readiness=assignmentReadiness(row);return <Pressable key={row.id} accessibilityRole="radio" accessibilityLabel={row.name+", "+readiness.qualification+", "+readiness.availability} accessibilityState={{checked:selected===row.id,disabled:!readiness.selectable}} disabled={!readiness.selectable} onPress={()=>{setSelected(row.id);setConfirmed(null);}} style={[s.panel,{gap:6}]}>
   <Text style={s.h3}>{selected===row.id?"✓ ":""}{row.name}</Text>
   <Text style={s.text}>{readiness.qualification}</Text><Text style={s.muted}>{readiness.availability}</Text>
   {!readiness.selectable&&<Text style={s.muted}>Requiere revisión antes de asignar.</Text>}
  </Pressable>;})}
  <Button title="Confirmar ejemplo" disabled={!confirmExampleAssignment(selected)||!!confirmed} onPress={()=>setConfirmed(confirmExampleAssignment(selected))}/>
  {confirmed&&<PageState kind="info" message="Asignación de ejemplo confirmada. No se ha enviado ni guardado información."/>}
 </View>;
}
function TeamList({rows,section,onMember}:{rows:readonly EmployerLink[];section:"members"|"requests"|"history";onMember:(row:EmployerLink)=>void}){
 const {s,colors}=useUi();
 const [query,setQuery]=useState(""),[limit,setLimit]=useState(20);
 const filtered=teamRows(rows,section,query);
 return <View style={{gap:12}}>
  <TextInput value={query} onChangeText={value=>{setQuery(value);setLimit(20);}} placeholder="Buscar integrante" placeholderTextColor={colors.muted} accessibilityLabel="Buscar integrante" maxLength={100} style={s.formInput}/>
  <View style={s.panel}>
   {filtered.slice(0,limit).map(row=>section==="members"?<SettingsMenuRow key={row.id} title={row.worker_name} value={STATUS[row.status]} icon="person-outline" onPress={()=>onMember(row)}/>:<View key={row.id} style={{gap:4,paddingVertical:8}}><Text style={s.text}>{row.worker_name}</Text><Text style={s.muted}>{STATUS[row.status]}</Text></View>)}
   {filtered.length===0&&<PageState kind="info" message="No hay vínculos para esta búsqueda."/>}
  </View>
  {filtered.length>limit&&<Button secondary title="Ver más" onPress={()=>setLimit(n=>n+20)}/>}
  <Button secondary title="Gestionar vínculos" onPress={()=>router.push("/employer-links")}/>
 </View>;
}
export function JTeamWorkspace({scope,companyName}:{scope:MessageScope;companyName:string}){
 const focused=useIsFocused();
 return focused?<TeamOverview scope={scope} companyName={companyName}/>:null;
}
function TeamOverview({scope,companyName}:{scope:MessageScope;companyName:string}){
 const {s,colors}=useUi();
 const [section,setSection]=useState<TeamSection|null>(null),[memberId,setMemberId]=useState<string|null>(null),[assignment,setAssignment]=useState(false);
 const {owner,session}=scope;
 const loader=useCallback(async()=>{
  const origin=await captureMessageScope({owner,session});
  const rows=await getEmployerLinks(origin);
  await assertMessageScope(origin);
  return companyTeamLinks(rows,owner);
 },[owner,session]);
 const resource=useProfessionalData(loader,false,true);
 const verified=resource.scope?.owner===owner&&resource.scope.session===session&&!resource.loading&&!resource.error;
 const rows=verified?resource.data:null;
 const totals=rows?teamSummary(rows):null;
 const member=rows?.find(row=>row.id===memberId&&row.status==="approved");
 function open(next:TeamSection){setMemberId(null);setAssignment(false);setSection(next);}
 function close(){setMemberId(null);setAssignment(false);setSection(null);}
 return <View style={{gap:12}}>
  <View style={[s.panel,{flexDirection:"row",alignItems:"center"}]}>
   <Ionicons name="business-outline" size={28} color={colors.primary}/><View style={{flex:1,minWidth:0}}><Text style={s.h3}>{companyName}</Text><Text style={s.muted}>Administración privada</Text></View>
  </View>
  <View style={{flexDirection:"row",gap:8}}>
   {([{id:"members",title:"Integrantes",value:totals?.members},{id:"requests",title:"Solicitudes",value:totals?.requests}] as const).map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.title+", "+(item.value??"no disponible")} onPress={()=>open(item.id)} style={[s.panel,{flex:1,minWidth:0,alignItems:"center"}]}><Text style={s.muted}>{item.title}</Text><Text style={s.h2}>{item.value??"—"}</Text></Pressable>)}
  </View>
  {!!resource.error&&<PageState kind="error" message={resource.error} actionLabel="Reintentar" onAction={resource.reload}/>}
  {resource.loading&&<PageState kind="loading" message="Comprobando vínculos…"/>}
  <View style={s.panel}>{TEAM_SECTIONS.map(item=><SettingsMenuRow key={item.id} title={item.title} icon={item.icon} onPress={()=>open(item.id)}/>)}</View>
  <Text style={s.muted}>Los vínculos laborales conservan su funcionamiento actual. Las nuevas herramientas están en preparación.</Text>
  {section&&<BottomSheet visible title={member?"Integrante":assignment?"Asignar trabajo":TITLES[section]} onClose={close}><View style={{gap:12}}>
   {member?<><TeamMemberDetail member={member} onPublicCard={()=>{close();router.push({pathname:"/jcard",params:{user:member.worker_id}});}}/><Button secondary title="Volver a integrantes" onPress={()=>setMemberId(null)}/></>:section==="members"||section==="requests"||section==="history"?rows?<TeamList key={section} rows={rows} section={section} onMember={row=>setMemberId(row.id)}/>:<PageState kind={resource.loading?"loading":"info"} message="Vínculos todavía no verificados. Vuelve a cargar." actionLabel="Reintentar" onAction={resource.reload}/>:section==="jobs"?assignment?<><TeamAssignmentPreview/><Button secondary title="Volver a trabajos" onPress={()=>setAssignment(false)}/></>:<><PageState kind="info" title="En preparación" message="Los trabajos y asignaciones reales se habilitarán con permisos de servidor."/><Button secondary title="Probar asignación" onPress={()=>setAssignment(true)}/></>:section==="roles"?<><Text style={s.muted}>Estructura propuesta · no otorga permisos ni modifica roles existentes.</Text>{TEAM_ROLES.map(role=><View key={role.title} style={s.panel}><Text style={s.h3}>{role.title}</Text><Text style={s.muted}>{role.description}</Text></View>)}</>:section==="skills"?<PageState kind="info" title="En preparación" message="Aptitudes declaradas, acreditaciones verificadas y certificaciones vigentes. Las credenciales portables son del trabajador; las evaluaciones internas se mantienen privadas."/>:<PageState kind="info" title="En preparación" message="Se mostrarán trabajos confirmados y resultados pertinentes, sin rankings, puntuaciones arbitrarias ni vigilancia. Datos insuficientes no equivalen a bajo rendimiento."/>}
  </View></BottomSheet>}
 </View>;
}

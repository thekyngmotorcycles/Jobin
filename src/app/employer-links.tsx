import {useCallback,useEffect,useRef,useState} from "react";
import {Text,TextInput,View} from "react-native";
import {Stack,useFocusEffect} from "expo-router";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {Button,Notice,PageFrame,PageState,useUi} from "../components/ui";
import {decideEmployer,endEmployer,getEmployerLinks,requestEmployer,searchEmployers,type EmployerLink,type EmployerOption} from "../lib/employer-links";
import {loadWorkspace} from "../lib/professional-api";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
export default function EmployerLinks(){
 const {s,colors}=useUi();
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0),actionRunning=useRef(false);
 const [scope,setScope]=useState<MessageScope|null>(null);
 const [account,setAccount]=useState<"personal"|"company"|null>(null);
 const [term,setTerm]=useState("");const [results,setResults]=useState<EmployerOption[]>([]);
 const [links,setLinks]=useState<EmployerLink[]>([]);const [busy,setBusy]=useState(false);const [notice,setNotice]=useState("");
 const [confirmation,setConfirmation]=useState<{title:string;description:string;confirmLabel:string;onConfirm:()=>void}|null>(null);
 const [loading,setLoading]=useState(true);
 const refresh=useCallback(async(expected?:MessageScope)=>{
  const generation=++revision.current;
  setConfirmation(null);setLoading(true);
  scopeRef.current=null;setScope(null);setLinks([]);setResults([]);setAccount(null);
  try{
   const origin=await captureMessageScope(expected);
   const [w,items]=await Promise.all([loadWorkspace(),getEmployerLinks(origin)]);
   await assertMessageScope(origin);
   if(!w||w.card.id!==origin.owner)throw Error("La cuenta cambió.");
   if(revision.current!==generation)return;
   scopeRef.current=origin;setScope(origin);setAccount(w.card.accountType);
   setLinks(items.filter(row=>row.worker_id===origin.owner||row.company_id===origin.owner));
  }catch(e){if(revision.current===generation)setNotice(e instanceof Error?e.message:"No se pudieron cargar los vínculos.");}
  finally{if(revision.current===generation)setLoading(false);}
 },[]);
 useFocusEffect(useCallback(()=>{
  setNotice("");setTerm("");void refresh();
  return()=>{revision.current++;setConfirmation(null);scopeRef.current=null;setScope(null);setAccount(null);setLinks([]);setResults([]);setTerm("");};
 },[refresh]));
 useEffect(()=>{
  setResults([]);
  if(!scope||account!=="personal"||term.trim().length<2)return;
  let live=true;
  const t=setTimeout(()=>void searchEmployers(term.trim(),scope).then(rows=>{
   if(live&&scopeRef.current===scope)setResults(rows);
  }).catch(()=>{if(live&&scopeRef.current===scope)setResults([]);}),300);
  return()=>{live=false;clearTimeout(t);};
 },[term,scope,account]);
 async function perform(origin:MessageScope,task:()=>Promise<unknown>,success:string){
  if(actionRunning.current||scopeRef.current!==origin)return;
  actionRunning.current=true;setBusy(true);
  try{
   await captureMessageScope(origin);
   if(scopeRef.current!==origin)return;
   await task();
   await assertMessageScope(origin);
   if(scopeRef.current===origin){setNotice(success);await refresh(origin);}
  }catch(e){if(scopeRef.current===origin)setNotice(e instanceof Error?e.message:"No se pudo completar la operación.");}
  finally{actionRunning.current=false;setBusy(false);}
 }
 const current=links.find(l=>l.worker_id===scope?.owner&&l.worker_id!==l.company_id&&["pending","approved"].includes(l.status)&&account==="personal");
 return <PageFrame kind="management">
  <Stack.Screen options={{title:"Vínculos laborales"}}/>
  <Text style={s.muted}>Relaciones laborales confirmadas por empresas</Text>
  {loading&&<PageState kind="loading" message="Cargando vínculos…"/>}
  {!!notice&&<Notice text={notice} onClose={()=>setNotice("")}/>}
  {scope&&account==="personal"&&<View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>Mi empresa actual</Text>
   {current?<View style={{gap:10}}><Text style={s.text}>{current.name} · @{current.handle}</Text><Text style={s.muted}>{current.status==="approved"?"Vínculo verificado por la empresa.":"Solicitud pendiente de aprobación. Todavía no aparecerá en tu JCard."}</Text><Button secondary title={current.status==="pending"?"Retirar solicitud":"Finalizar relación laboral"} onPress={()=>setConfirmation({
     title:"Confirmar",description:"¿Quieres retirar o finalizar este vínculo?",confirmLabel:"Confirmar",
     onConfirm:()=>void perform(scope,()=>endEmployer(current.id,scope),"Vínculo finalizado.")
    })}/></View>:<>
    <Text style={s.muted}>Busca una empresa por nombre legal o @usuario. La empresa deberá aprobar tu solicitud antes de aparecer en tu JCard. Puedes vincular tu propia empresa si está registrada.</Text>
    <Text style={s.formLabel}>Buscar empresa</Text>
    <TextInput accessibilityLabel="Buscar empresa" placeholder="Nombre o @usuario de empresa" placeholderTextColor={colors.muted} value={term} onChangeText={setTerm} style={s.formInput}/>
    {results.map(item=><Button key={item.id} secondary disabled={busy} title={item.name+" · @"+item.handle+" · Solicitar aprobación"} onPress={()=>setConfirmation({
     title:"Solicitar vínculo",description:"¿Enviar una solicitud a "+item.name+"?",confirmLabel:"Solicitar",
     onConfirm:()=>void perform(scope,()=>requestEmployer(item.id,scope),"Solicitud enviada a la empresa.")
    })}/>)}
   </>}
  </View>}
  {scope&&account==="company"&&<View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>Solicitudes de trabajadores</Text>
   <Text style={s.muted}>Solo tu empresa puede aprobar o rechazar los vínculos. Un rechazo impide que el nombre de la empresa aparezca en la JCard del solicitante.</Text>
   {links.filter(l=>l.company_id===scope.owner&&l.status==="pending").length===0&&<PageState kind="empty" message="No hay solicitudes pendientes."/>}
   {links.filter(l=>l.company_id===scope.owner&&l.status==="pending").map(l=><View key={l.id} style={{gap:8,paddingVertical:12}}><Text style={s.text}>{l.worker_name}</Text><Button title="Aprobar vínculo" onPress={()=>void perform(scope,()=>decideEmployer(l.id,"approved",scope),"Vínculo aprobado.")}/><Button secondary title="Rechazar solicitud" onPress={()=>void perform(scope,()=>decideEmployer(l.id,"rejected",scope),"Solicitud rechazada.")}/></View>)}
   <Text accessibilityRole="header" style={s.h3}>Trabajadores vinculados</Text>
   {links.filter(l=>l.company_id===scope.owner&&l.status==="approved").map(l=><View key={l.id} style={{gap:8,paddingVertical:12}}><Text style={s.text}>{l.worker_name}</Text><Button secondary title="Finalizar vínculo" onPress={()=>void perform(scope,()=>endEmployer(l.id,scope),"Vínculo finalizado.")}/></View>)}
  </View>}
  {scope&&account==="personal"&&links.some(l=>l.worker_id===scope.owner&&["rejected","ended","withdrawn"].includes(l.status))&&<View style={s.panel}><Text accessibilityRole="header" style={s.h3}>Historial de solicitudes</Text>{links.filter(l=>l.worker_id===scope.owner&&["rejected","ended","withdrawn"].includes(l.status)).slice(0,10).map(l=><Text key={l.id} style={s.muted}>{l.name} · {l.status==="rejected"?"Rechazada":l.status==="ended"?"Finalizada":"Retirada"}</Text>)}</View>}
  {confirmation&&<JobeenNoticeDialog visible title={confirmation.title} description={confirmation.description} confirmLabel={confirmation.confirmLabel}
   onCancel={()=>setConfirmation(null)} onConfirm={()=>{setConfirmation(null);confirmation.onConfirm();}}/>}
 </PageFrame>;
}

import {useEffect,useRef,useState} from "react";
import {isPendingQuoteDecision,type QuoteDecisionAccess} from "../lib/quote-decision-flow";
import {Text,View} from "react-native";
import {Button,PageState,useUi} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import type {QuoteVersion,QuoteVersionSummary,QuoteVersionHistoryRepository,QuoteVersionStatus} from "../lib/quote-version";
const labels:Record<QuoteVersionStatus,string>={sent:"Enviada",accepted:"Aceptada",rejected:"Rechazada",expired:"Vencida",superseded:"Sustituida"};
const PAGE_SIZE=20;
type Props={repository:QuoteVersionHistoryRepository;caseId:string;decisionAccess?:QuoteDecisionAccess;onDecisionReviewed?:()=>void};
function VersionDetail({repository,caseId,id,decisionAccess,onBack}:{repository:QuoteVersionHistoryRepository;caseId:string;id:string;decisionAccess?:QuoteDecisionAccess;onBack:(refresh:boolean)=>void}){
 const {s}=useUi();
 const [state,setState]=useState<{repository:QuoteVersionHistoryRepository;caseId:string;id:string;value:QuoteVersion|null;error:boolean}|null>(null);
 const [retry,setRetry]=useState(0);
 const [choice,setChoice]=useState<"accept"|"reject"|null>(null),[busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[changed,setChanged]=useState(false);
 const pending=useRef(false),blocked=useRef(false),alive=useRef(true);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
 useEffect(()=>{
  let active=true;setState(null);
  void repository.read(caseId,id).then(value=>{if(active)setState({repository,caseId,id,value,error:false});},()=>{if(active)setState({repository,caseId,id,value:null,error:true});});
  return ()=>{active=false;};
 },[repository,caseId,id,retry]);
 const current=state?.repository===repository&&state.caseId===caseId&&state.id===id?state:null;
 const v=current?.value,customer=v?.customer;
 const canDecide=!!decisionAccess&&!!v&&isPendingQuoteDecision(v,new Date().toISOString())&&!uncertain&&!changed;
 async function confirm(){
  if(!decisionAccess||!v||!choice||pending.current||blocked.current||!isPendingQuoteDecision(v,new Date().toISOString()))return;
  pending.current=true;setBusy(true);
  try{
   const confirmed=await decisionAccess.flow.decide(v,choice,decisionAccess.operationId(),new Date().toISOString());
   blocked.current=true;if(alive.current){setState({repository,caseId,id,value:confirmed,error:false});setChanged(true);setChoice(null);}
  }catch{blocked.current=true;if(alive.current){setUncertain(true);setChoice(null);}}
  finally{pending.current=false;if(alive.current)setBusy(false);}
 }
 return <View style={{gap:12}}>
  {!current?<PageState kind="loading"/>:current.error?<PageState kind="error" message="No se pudo verificar el presupuesto." actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>:!v||!customer?<PageState kind="info" message="Presupuesto no disponible."/>:<View style={s.panel}>
   <Text style={s.h3}>Versión {v.version} · {labels[v.status]}</Text>
   <Text style={s.muted}>Vence: {v.expiresAt.slice(0,16).replace("T"," ")} UTC</Text>
   {customer.lines.map(line=><View key={line.id} style={{gap:4}}><Text style={s.text}>{line.description}</Text><Text style={s.muted}>{line.quantity+" "+line.unit}{line.unitPrice!==undefined?" × "+line.unitPrice+" · "+line.amount:""}</Text></View>)}
   {!!customer.breakdown&&<><Text style={s.muted}>Subtotal: {customer.breakdown.subtotal}</Text><Text style={s.muted}>Descuento: {customer.breakdown.discount}</Text><Text style={s.muted}>Impuestos: {customer.breakdown.tax}</Text></>}
   <Text style={s.h3}>Total</Text><Text style={s.h2}>{customer.total}</Text>
   <Text style={s.h3}>Garantía</Text><Text style={s.text}>{customer.warranty||"No indicada"}</Text>
   <Text style={s.h3}>Condiciones</Text><Text style={s.text}>{customer.conditions||"No indicadas"}</Text>
   <Text style={s.h3}>Vigencia</Text><Text style={s.text}>{customer.validity||"No indicada"}</Text>
  </View>}
  {canDecide&&!choice&&<><Button title="Aceptar presupuesto" onPress={()=>setChoice("accept")}/><Button title="Rechazar presupuesto" secondary onPress={()=>setChoice("reject")}/></>}
  {canDecide&&choice&&<View style={s.panel}>
   <Text style={s.h3}>{choice==="accept"?"Confirmar aceptación":"Confirmar rechazo"}</Text>
   <Text style={s.text}>Versión {v?.version} · {customer?.total}. {choice==="accept"?"Confirmas las condiciones de esta versión.":"Rechazas únicamente esta versión."}</Text>
   <Button title={busy?"Verificando…":choice==="accept"?"Confirmar aceptación":"Confirmar rechazo"} disabled={busy} onPress={()=>{void confirm();}}/>
   <Button title="Cancelar" secondary disabled={busy} onPress={()=>setChoice(null)}/>
  </View>}
  {uncertain&&<PageState kind="info" message="No se pudo confirmar la decisión. Vuelve al expediente y comprueba el estado antes de intentar otra operación."/>}
  {changed&&<PageState kind="info" message="Decisión confirmada. El historial conserva esta versión."/>}
  <Button title="Volver a versiones" secondary disabled={busy} onPress={()=>onBack(changed||uncertain)}/>
 </View>;
}
type Request={repository:QuoteVersionHistoryRepository;caseId:string;cursor:number|null;retry:number};
type Result={repository:QuoteVersionHistoryRepository;caseId:string;rows:QuoteVersionSummary[];nextCursor:number|null;loading:boolean;error:boolean};
export function QuoteVersionHistory({repository,caseId,decisionAccess,onDecisionReviewed}:Props){
 const [request,setRequest]=useState<Request|null>(null);
 const [result,setResult]=useState<Result|null>(null),[opened,setOpened]=useState<{repository:QuoteVersionHistoryRepository;caseId:string;id:string}|null>(null);
 const validRequest=request?.repository===repository&&request.caseId===caseId?request:null;
 const cursor=validRequest?.cursor??null,retry=validRequest?.retry??0;
 useEffect(()=>{
  let active=true;
  setResult(old=>({repository,caseId,rows:cursor!==null&&old?.repository===repository&&old.caseId===caseId?old.rows:[],nextCursor:null,loading:true,error:false}));
  void repository.list(caseId,cursor,PAGE_SIZE).then(page=>{
   if(active)setResult(old=>{
    const rows=cursor!==null&&old?.repository===repository&&old.caseId===caseId?old.rows:[];
    const merged=new Map(rows.map(row=>[row.id,row]));
    for(const row of page.items)merged.set(row.id,row);
    return {repository,caseId,rows:[...merged.values()],nextCursor:page.nextCursor,loading:false,error:false};
   });
  },()=>{if(active)setResult({repository,caseId,rows:[],nextCursor:null,loading:false,error:true});});
  return ()=>{active=false;};
 },[repository,caseId,cursor,retry]);
 const current=result?.repository===repository&&result.caseId===caseId?result:null;
 const detail=opened?.repository===repository&&opened.caseId===caseId?opened:null;
 if(detail)return <VersionDetail key={detail.id} repository={repository} caseId={caseId} id={detail.id} decisionAccess={current?.rows[0]?.id===detail.id?decisionAccess:undefined} onBack={refresh=>{setOpened(null);if(refresh){setRequest({repository,caseId,cursor:null,retry:retry+1});onDecisionReviewed?.();}}}/>;
 return <View style={{gap:12}}>
  {!current?<PageState kind="loading"/>:current.error?<PageState kind="error" message="No se pudo verificar el historial." actionLabel="Reintentar" onAction={()=>setRequest({repository,caseId,cursor:null,retry:retry+1})}/>:<>
   {current.rows.map(row=><SettingsMenuRow key={row.id} title={"Versión "+row.version} value={labels[row.status]} description={row.sentAt.slice(0,10)} icon="document-text-outline" onPress={()=>setOpened({repository,caseId,id:row.id})}/>)}
   {current.loading?<PageState kind="loading"/>:current.rows.length===0?<PageState kind="info" message="No hay presupuestos enviados."/>:null}
   {!current.loading&&current.nextCursor!==null&&<Button title="Cargar más" secondary onPress={()=>setRequest({repository,caseId,cursor:current.nextCursor,retry})}/>}
  </>}
 </View>;
}

import {useEffect,useRef,useState} from "react";
import {Text,View} from "react-native";
import {BottomSheet} from "./social-ui";
import {QuoteVersionHistory} from "./QuoteVersionHistory";
import type {QuoteDecisionAccess} from "../lib/quote-decision-flow";
import {CaseDraftPicker,type CaseEditorAccess} from "./CaseDraftPicker";
import type {QuoteVersionHistoryRepository} from "../lib/quote-version";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {Button,PageState,useUi} from "./ui";
import {CASE_SECTIONS,REQUEST_FILTERS,REQUEST_FILTER_LABELS,REQUEST_STATUS,requestKind,type RequestFilter} from "../lib/quote-request-ui";
import {nextServiceCaseStatus,type RequestTransition,type ServiceCase,type CaseSummary,type ServiceCaseRepository,type CaseRole} from "../lib/service-case";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {loadServiceCasePage,mergeServiceCasePage} from "../lib/service-case-inbox";
const filters=REQUEST_FILTERS.map(id=>({id,label:REQUEST_FILTER_LABELS[id]}));
type Props={initialFilter?:RequestFilter;showFilters?:boolean;context:"panel"|"inbox";role?:CaseRole;repository:ServiceCaseRepository;quoteHistory?:QuoteVersionHistoryRepository;editorAccess?:CaseEditorAccess;decisionAccess?:QuoteDecisionAccess;operationId?:()=>string};
type PageStateValue={repository:ServiceCaseRepository;rows:CaseSummary[];nextCursor:string|null;loading:boolean;error:boolean};
export function CaseDetail({repository,quoteHistory,editorAccess,decisionAccess,role,id,onClose,onDecisionReviewed,operationId}:{repository:ServiceCaseRepository;quoteHistory?:QuoteVersionHistoryRepository;editorAccess?:CaseEditorAccess;decisionAccess?:QuoteDecisionAccess;role:CaseSummary["role"];id:string;onClose:()=>void;onDecisionReviewed:()=>void;operationId?:()=>string}){
 const {s}=useUi();
 const [result,setResult]=useState<{repository:ServiceCaseRepository;id:string;value:ServiceCase|null;error:boolean}|null>(null);
 const [section,setSection]=useState<string|null>(null),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;setResult(null);setSection(null);
  void repository.read(id).then(value=>{if(active)setResult({repository,id,value,error:false});},()=>{if(active)setResult({repository,id,value:null,error:true});});
  return ()=>{active=false;};
 },[repository,id,retry]);
 const [pending,setPending]=useState<RequestTransition["action"]|null>(null),[error,setError]=useState("");
 const busy=useRef(false),mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const current=result?.repository===repository&&result.id===id?result:null;
 const selected=CASE_SECTIONS.find(item=>item.id===section);
 const value=current?.value;
 const canEdit=!!editorAccess&&role==="recipient"&&!!value&&["review","sent","accepted","rejected","expired"].includes(value.status);
 const editing=section==="drafts"&&canEdit;
 const changedActions=([["begin_review","Iniciar revisión"],["request_information","Solicitar información"],["provide_information","Marcar información completada"],["cancel","Cancelar solicitud"]] as const);
 async function transition(){
  if(!pending||!operationId||!value||busy.current||!nextServiceCaseStatus(value.status,role,pending))return;
  busy.current=true;setPending(null);setError("");
  try{
   const confirmed=await repository.transition({caseId:value.id,expectedRevision:value.revision,operationId:operationId(),action:pending});
   if(mounted.current){setResult({repository,id,value:confirmed,error:false});onDecisionReviewed();}
  }catch{if(mounted.current){setError("No se confirmó el cambio. Verifica el estado antes de volver a intentarlo.");setRetry(n=>n+1);}}
  finally{busy.current=false;}
 }
 return <BottomSheet visible title={editing?"Borradores":selected?.title??"Expediente de servicio"} onClose={editing?()=>{}:onClose}><View style={{gap:12}}>
  {!current?<PageState kind="loading"/>:current.error?<PageState kind="error" message="No se pudo verificar el expediente." actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>:!value?<PageState kind="info" message="Expediente no disponible."/>:<>
   <Text style={s.muted}>{REQUEST_STATUS[value.status]}</Text>
   {!!error&&<Text accessibilityRole="alert" style={s.muted}>{error}</Text>}
   {!selected&&operationId&&changedActions.filter(([action])=>nextServiceCaseStatus(value.status,role,action)).map(([action,label])=>
    <Button key={action} title={label} secondary onPress={()=>{if(!busy.current)setPending(action);}}/>)}
   {selected?.id==="quotes"&&canEdit&&<Button title="Borradores" secondary onPress={()=>setSection("drafts")}/>}
   {editing&&editorAccess?<CaseDraftPicker access={editorAccess} caseRecord={value} onClose={()=>setSection("quotes")}/>:selected?.id==="details"?<View style={s.panel}>
    <Text style={s.h3}>Servicio</Text><Text style={s.text}>{requestKind(value.request.kind)?.title}</Text>
    <Text style={s.h3}>Descripción</Text><Text style={s.text}>{value.request.description}</Text>
    <Text style={s.h3}>Zona aproximada</Text><Text style={s.text}>{value.request.area||"Sin indicar"}</Text>
    <Text style={s.h3}>Preferencia horaria</Text><Text style={s.text}>{value.request.availability||"Sin indicar"}</Text>
   </View>:selected?.id==="quotes"&&quoteHistory?<QuoteVersionHistory repository={quoteHistory} caseId={value.id} decisionAccess={role==="requester"&&value.status==="sent"?decisionAccess:undefined} onDecisionReviewed={()=>{setRetry(n=>n+1);onDecisionReviewed();}}/>:selected?<PageState kind="info" title="En preparación" message={selected.description}/>:CASE_SECTIONS.map(item=><SettingsMenuRow key={item.id} title={item.title} icon={item.icon} onPress={()=>setSection(item.id)}/>)}
   {!editing&&!!selected&&<Button title="Volver al expediente" secondary onPress={()=>setSection(null)}/>}
  </>}
  {!editing&&<Button title="Cerrar" secondary onPress={onClose}/>}
 </View>{pending&&<JobeenNoticeDialog visible title={changedActions.find(x=>x[0]===pending)?.[1]??"Actualizar expediente"}
  description="Se actualizará el estado de este expediente. No implica contratación ni cobro." confirmLabel="Confirmar" onConfirm={()=>void transition()} onCancel={()=>setPending(null)}/>}</BottomSheet>;
}
function CaseList({repository,quoteHistory,editorAccess,decisionAccess,filter,operationId,role,compact}:{repository:ServiceCaseRepository;role?:CaseRole;quoteHistory?:QuoteVersionHistoryRepository;editorAccess?:CaseEditorAccess;decisionAccess?:QuoteDecisionAccess;filter:RequestFilter;operationId?:()=>string;compact:boolean}){
 const [cursor,setCursor]=useState<string|null>(null),[retry,setRetry]=useState(0);
 const [state,setState]=useState<PageStateValue|null>(null),[opened,setOpened]=useState<{repository:ServiceCaseRepository;id:string;role:CaseSummary["role"]}|null>(null);
 useEffect(()=>{
  let active=true;
  setState(old=>({repository,rows:cursor!==null&&old?.repository===repository?old.rows:[],nextCursor:null,loading:true,error:false}));
  void loadServiceCasePage(repository,filter,cursor,role).then(page=>{
   if(active)setState(old=>({repository,rows:mergeServiceCasePage(cursor!==null&&old?.repository===repository?old.rows:[],page.items,filter),nextCursor:page.nextCursor,loading:false,error:false}));
  },()=>{if(active)setState(old=>({repository,rows:old?.repository===repository?old.rows:[],nextCursor:null,loading:false,error:true}));});
  return ()=>{active=false;};
 },[repository,filter,cursor,retry,role]);
 // Parent resets CaseList on filter changes; no old repository rows are rendered.
 const current=state?.repository===repository?state:null;
 return <View style={{gap:12}}>
  {!current?<PageState kind="loading"/>:<>
   {current.rows.map(row=>{
    const direction=row.role==="requester"?"Enviada":"Recibida";
    const status=row.status==="sent"?(row.role==="requester"?"Presupuesto recibido":"Presupuesto enviado"):REQUEST_STATUS[row.status];
    return <SettingsMenuRow key={row.id} title={requestKind(row.kind)?.title??"Solicitud"}
     value={compact?"Solicitud "+direction.toLowerCase()+" · "+status:REQUEST_STATUS[row.status]}
     description={compact?undefined:direction} icon="document-text-outline"
     onPress={()=>setOpened({repository,id:row.id,role:row.role})}/>;
   })}
   {current.loading?<PageState kind="loading"/>:current.error?<PageState kind="error" message="No se pudieron verificar las solicitudes." actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>:current.rows.length===0?<PageState kind="info" message="No hay solicitudes en esta sección."/>:null}
   {!current.loading&&!current.error&&current.nextCursor!==null&&<Button title="Cargar más" secondary onPress={()=>setCursor(current.nextCursor)}/>}
  </>}
  {opened?.repository===repository&&<CaseDetail key={opened.id} repository={repository} quoteHistory={quoteHistory} editorAccess={editorAccess} decisionAccess={decisionAccess} role={opened.role} id={opened.id} operationId={operationId} onClose={()=>setOpened(null)} onDecisionReviewed={()=>{setCursor(null);setRetry(n=>n+1);}}/>}
 </View>;
}
/** Existing segmented selector and rows for both entry points. Optional decision capability requires the same verified session. */
export function ServiceCaseInbox({context,repository,quoteHistory,editorAccess,decisionAccess,operationId,role,initialFilter="all",showFilters=true}:Props){
 const {s}=useUi();
 const [filter,setFilter]=useState<RequestFilter>(initialFilter);
 const activeFilter=showFilters?filter:"all";
 return <View style={{gap:12}}>
  {showFilters&&<ProfileSegmentedSelector<RequestFilter> options={filters} value={filter} onSelect={setFilter} label="Estado de las solicitudes" testID={"quote-requests-"+context}/>}
  <View style={s.panel}><CaseList key={activeFilter} compact={!showFilters} role={role} repository={repository} quoteHistory={quoteHistory} editorAccess={editorAccess} decisionAccess={decisionAccess} filter={filter} operationId={operationId}/></View>
 </View>;
}

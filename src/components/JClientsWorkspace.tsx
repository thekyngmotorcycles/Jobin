import {useCallback,useEffect,useRef,useState,type ReactNode} from "react";
import {AppState,Platform,Text,TextInput,View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {useAuthSessionKey} from "./AuthGate";
import {Button,Chips,PageState,useUi} from "./ui";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {BottomSheet} from "./social-ui";
import {useDesktopMode} from "./DesktopShell";
import {desktopSplit} from "../lib/desktop-layout";
import {clientsConfigured,loadClientsRepository} from "../lib/jclients-runtime";
import {CLIENT_EVENTS,CLIENT_LABELS,CLIENT_STATES,clientCommand,localClientDay,shiftClientDay,validClientFields,validTaskFields,
 type ClientAction,type ClientCommand,type ClientDetail,type ClientFields,type ClientFilter,type ClientPage,type ClientState,type ClientSummary,type ClientsRepository,type ClientTask,type AgendaTask,type TaskFields,type LinkedCase,type ClientEvent} from "../lib/jclients";
import type {MessageScope} from "../lib/message-session";
import {newJQuoteOperationId} from "../lib/jquote-local-config";
import {JQuoteEntry} from "./JQuoteEntry";
import {CaseDetail} from "./ServiceCaseInbox";
import type {JQuoteWorkspace} from "../lib/jquote-workspace";
import type {CaseSummary,ServiceCase} from "../lib/service-case";
import {REQUEST_STATUS,requestKind} from "../lib/quote-request-ui";

const VIEWS=[{id:"clients",label:"Clientes"},{id:"agenda",label:"Agenda"}] as const;
const SECTIONS=[{id:"summary",label:"Resumen"},{id:"history",label:"Historial"},{id:"tasks",label:"Seguimiento"},{id:"quotes",label:"Presupuestos"}] as const;
type Section=typeof SECTIONS[number]["id"];
const filters=["all",...CLIENT_STATES] as const;
const stateLabels:Record<ClientState,string>={prospect:"Prospecto",client:"Cliente",archived:"Archivado"};
const stateOptions=CLIENT_STATES.map(id=>({id,label:stateLabels[id]}));
const errorText=(e:unknown)=>e instanceof Error?e.message:"No se pudo confirmar la operación.";
const dateLabel=(date:string)=>date.slice(0,10).split("-").reverse().join("/");
const taskLabel=(t:ClientTask)=>t.completed?"Completado":t.dueDay?dateLabel(t.dueDay):"Sin fecha";

export function JClientsWorkspace({scope}:{scope:MessageScope}){
 const focused=useIsFocused(),session=useAuthSessionKey();
 if(!clientsConfigured)return <PageState kind="info" title="Clientes en preparación" message="Cartera y agenda privadas. La activación del servidor todavía no está disponible."/>;
 if(!focused||session!==scope.session)return null;
 return <ClientsGate key={scope.owner+":"+scope.session} scope={scope}/>;
}
function ClientsGate({scope}:{scope:MessageScope}){
 const {owner,session}=scope;
 const [repo,setRepo]=useState<ClientsRepository|null>(null);
 const [status,setStatus]=useState<"loading"|"off"|"error">("loading"),[attempt,setAttempt]=useState(0);
 useEffect(()=>{
  let foreground=false,alive=true,request:AbortController|undefined;
  let timer:ReturnType<typeof setTimeout>|undefined;
  function update(active:boolean){
   if(!alive||active===foreground)return;
   foreground=active;request?.abort();clearTimeout(timer);setRepo(null);
   if(!active){setStatus("off");return;}
   setStatus("loading");
   const controller=new AbortController();request=controller;
   const live=()=>alive&&foreground&&!controller.signal.aborted&&request===controller;
   const denied=()=>{if(live()){setRepo(null);setStatus("off");controller.abort();clearTimeout(timer);}};
   timer=setTimeout(()=>{if(live()){setRepo(null);setStatus("error");controller.abort();}},10000);
   void loadClientsRepository({owner,session},denied,controller.signal).then(result=>{
    if(!live())return;
    clearTimeout(timer);
    if(result?.matches({owner,session}))setRepo(result);else setStatus("off");
   },()=>{if(live()){clearTimeout(timer);setStatus("error");}});
  }
  let unsubscribe:()=>void;
  if(Platform.OS==="web"&&typeof document!=="undefined"){
   const sync=()=>update(document.visibilityState==="visible"&&document.hasFocus());
   window.addEventListener("focus",sync);window.addEventListener("blur",sync);document.addEventListener("visibilitychange",sync);sync();
   unsubscribe=()=>{window.removeEventListener("focus",sync);window.removeEventListener("blur",sync);document.removeEventListener("visibilitychange",sync);};
  }else{
   const subscription=AppState.addEventListener("change",state=>update(state==="active"));
   update(AppState.currentState===null||AppState.currentState==="active");unsubscribe=()=>subscription.remove();
  }
  return ()=>{alive=false;request?.abort();clearTimeout(timer);unsubscribe();};
 },[owner,session,attempt]);
 return repo?<ClientsHome repo={repo}/>:<PageState kind={status==="loading"?"loading":status==="error"?"error":"info"}
  title={status==="off"?"Clientes no habilitado":undefined}
  message={status==="error"?"No se pudo verificar el acceso a Clientes.":status==="off"?"Tu cuenta todavía no dispone de acceso autorizado.":undefined}
  actionLabel="Reintentar" onAction={()=>setAttempt(n=>n+1)}/>;
}

// One page per explicit query. Keep only current query's rows; discard late responses.
function PagedRows<T extends {id:string}>({load,render,empty}:{load:(cursor:string|null)=>Promise<ClientPage<T>>;render:(row:T)=>ReactNode;empty:string}){
 const [state,setState]=useState<{source:typeof load;rows:T[];cursor:string|null;busy:boolean;error:string}|null>(null);
 const [retry,setRetry]=useState(0);
 const generation=useRef(0),pending=useRef(false);
 useEffect(()=>{
  const stamp=++generation.current;pending.current=true;
  setState({source:load,rows:[],cursor:null,busy:true,error:""});
  void load(null).then(page=>{
   if(generation.current===stamp)setState({source:load,rows:page.items,cursor:page.nextCursor,busy:false,error:""});
  },cause=>{if(generation.current===stamp)setState({source:load,rows:[],cursor:null,busy:false,error:errorText(cause)});})
   .finally(()=>{if(generation.current===stamp)pending.current=false;});
  return ()=>{generation.current++;pending.current=false;};
 },[load,retry]);
 const current=state?.source===load?state:null;
 async function more(){
  if(!current?.cursor||pending.current)return;
  const stamp=generation.current;pending.current=true;
  setState({...current,busy:true,error:""});
  try{
   const result=await load(current.cursor);
   if(generation.current===stamp){
    const seen=new Set(current.rows.map(row=>row.id));
    if(result.items.some(row=>seen.has(row.id)))throw Error("La lista cambió. Vuelve a cargarla.");
    setState({source:load,rows:[...current.rows,...result.items],cursor:result.nextCursor,busy:false,error:""});
   }
  }catch(e){if(generation.current===stamp)setState({source:load,rows:[],cursor:null,busy:false,error:errorText(e)});}
  finally{if(generation.current===stamp)pending.current=false;}
 }
 if(!current||(current.busy&&!current.rows.length))return <PageState kind="loading"/>;
 if(current.error)return <PageState kind="error" message={current.error} actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>;
 return <>{current.rows.length?current.rows.map(render):<PageState kind="empty" message={empty}/>}
  {current.cursor&&<Button secondary title="Cargar más" busy={current.busy} onPress={()=>void more()}/>}</>;
}

// Same target/operation on retry of identical input. No optimistic write or fake success.
function useWrite(repo:ClientsRepository){
 const live=useRef(false),locked=useRef(false),last=useRef<{key:string;command:ClientCommand}|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState("");
 useEffect(()=>{live.current=true;return()=>{live.current=false;};},[]);
 async function run(action:ClientAction,target:string,client:string,expected:number|null,payload:ClientCommand["payload"],done:()=>void){
  if(locked.current)return;
  const key=JSON.stringify([action,target,client,expected,payload]);
  if(last.current?.key!==key)last.current={key,command:clientCommand(action,target,client,expected,payload)};
  const command=last.current.command;locked.current=true;setBusy(true);setError("");
  try{await repo.write(command);if(live.current){last.current=null;done();}}
  catch(cause){if(live.current)setError(errorText(cause));}
  finally{locked.current=false;if(live.current)setBusy(false);}
 }
 return {run,busy,error};
}
function WriteError({error}:{error:string}){
 return error?<PageState kind="error" message={error}/>:null;
}

function ClientsHome({repo}:{repo:ClientsRepository}){
 const {s,colors}=useUi(),mode=useDesktopMode();
 const [view,setView]=useState<"clients"|"agenda">("clients"),[width,setWidth]=useState(0);
 const [filter,setFilter]=useState<ClientFilter>("all"),[draft,setDraft]=useState(""),[search,setSearch]=useState("");
 const [selected,setSelected]=useState<string|null>(null),[creating,setCreating]=useState(false),[epoch,setEpoch]=useState(0);
 const split=desktopSplit(mode,width);
 const refresh=useCallback(()=>setEpoch(n=>n+1),[]);
 const load=useCallback((cursor:string|null)=>repo.list(filter,search,cursor),[repo,filter,search]);
 function open(id:string){setSelected(id);setView("clients");}
 function chooseView(value:"clients"|"agenda"){setSelected(null);setCreating(false);setView(value);}
 function created(id:string){setCreating(false);setFilter("all");setDraft("");setSearch("");refresh();open(id);}
 const list=<View style={{gap:12,flex:split?1:undefined,minWidth:0,display:!split&&selected?"none":"flex"}}>
  <View style={{gap:8}}>
   <TextInput accessibilityLabel="Buscar cliente" value={draft} onChangeText={setDraft} maxLength={120} placeholder="Buscar cliente" placeholderTextColor={colors.muted}
    returnKeyType="search" onSubmitEditing={()=>setSearch(draft.trim())} style={s.formInput}/>
   <Button secondary title="Buscar" onPress={()=>setSearch(draft.trim())}/>
   <Chips<ClientFilter> values={filters} value={filter} onChange={value=>{setFilter(value);setSelected(null);}} label="Estado de cartera" getLabel={value=>CLIENT_LABELS[value]}/>
   <Button title="Nuevo cliente" onPress={()=>setCreating(true)}/>
  </View>
  <View style={s.panel}>
   <PagedRows<ClientSummary> key={epoch} load={load} empty="No hay clientes en esta vista." render={row=><SettingsMenuRow key={row.id} title={row.name} value={stateLabels[row.state]} icon="person-outline" selected={selected===row.id} onPress={()=>open(row.id)}/>}/>
  </View>
 </View>;
 return <View style={{gap:16}} onLayout={mode==="desktop"?event=>setWidth(event.nativeEvent.layout.width):undefined}>
  <ProfileSegmentedSelector options={VIEWS} value={view} onSelect={chooseView} label="Clientes y agenda" testID="jclients-view"/>
  {view==="clients"?<View style={{flexDirection:split?"row":"column",alignItems:"stretch",gap:16}}>
   {list}
   {split||selected?<View style={{flex:split?1.35:undefined,minWidth:0,gap:12}}>
    {selected?<ClientRecord key={selected+":"+epoch} repo={repo} id={selected} onClose={()=>setSelected(null)} onChanged={refresh} onDeleted={()=>{setSelected(null);refresh();}}/>:
     <PageState kind="info" message="Selecciona un cliente para abrir su expediente."/>}
   </View>:null}
  </View>:<Agenda repo={repo} onOpen={open}/>}
  {creating&&<ClientForm repo={repo} onClose={()=>setCreating(false)} onSaved={created}/>}
 </View>;
}
function ClientForm({repo,record,onClose,onSaved}:{repo:ClientsRepository;record?:ClientDetail;onClose:()=>void;onSaved:(id:string)=>void}){
 const {s,colors}=useUi(),write=useWrite(repo);
 const [id]=useState(()=>record?.id??newJQuoteOperationId());
 const [fields,setFields]=useState<ClientFields>(()=>record?{name:record.name,contact:record.contact,state:record.state}:{name:"",contact:"",state:"prospect"});
 const options=record?stateOptions:stateOptions.filter(x=>x.id!=="archived");
 function save(){if(!validClientFields(fields))return;void write.run(record?"update":"create",id,id,record?.revision??null,{...fields,name:fields.name.trim(),contact:fields.contact.trim()},()=>onSaved(id));}
 return <BottomSheet visible title={record?"Editar cliente":"Nuevo cliente"} onClose={()=>{if(!write.busy)onClose();}}>
  <View style={{gap:12}}>
   <Text style={s.formLabel}>Nombre</Text>
   <TextInput accessibilityLabel="Nombre del cliente" value={fields.name} onChangeText={name=>setFields(p=>({...p,name}))} editable={!write.busy} maxLength={120} style={s.formInput}/>
   <Text style={s.formLabel}>Contacto (opcional)</Text>
   <TextInput accessibilityLabel="Contacto del cliente" value={fields.contact} onChangeText={contact=>setFields(p=>({...p,contact}))} editable={!write.busy} autoCapitalize="none" maxLength={160} placeholder="Teléfono o correo" placeholderTextColor={colors.muted} style={s.formInput}/>
   <ProfileSegmentedSelector options={options} value={fields.state} onSelect={state=>{if(!write.busy)setFields(p=>({...p,state}));}} label="Estado comercial" testID="jclients-state"/>
   <Text style={s.muted}>Guarda únicamente datos necesarios y autorizados para tu relación comercial. No se envía ningún mensaje.</Text>
   <WriteError error={write.error}/>
   <Button title="Guardar cliente" disabled={!validClientFields(fields)} busy={write.busy} onPress={save}/>
   <Button secondary title="Cancelar" disabled={write.busy} onPress={onClose}/>
  </View>
 </BottomSheet>;
}
function ClientRecord({repo,id,onClose,onChanged,onDeleted}:{repo:ClientsRepository;id:string;onClose:()=>void;onChanged:()=>void;onDeleted:()=>void}){
 const {s}=useUi(),write=useWrite(repo);
 const [result,setResult]=useState<{value:ClientDetail|null;error:string}|null>(null),[retry,setRetry]=useState(0);
 const [section,setSection]=useState<Section>("summary"),[edit,setEdit]=useState(false),[deleting,setDeleting]=useState(false);
 useEffect(()=>{
  let active=true;setResult(null);
  void repo.detail(id).then(value=>{if(active)setResult({value,error:""});},error=>{if(active)setResult({value:null,error:errorText(error)});});
  return()=>{active=false;};
 },[repo,id,retry]);
 const row=result?.value;
 return <View style={{gap:12}}>
  <Button secondary title="Volver a clientes" onPress={onClose}/>
  {!result?<PageState kind="loading"/>:result.error?<PageState kind="error" message={result.error} actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>:!row?<PageState kind="info" message="El cliente ya no está disponible."/>:<>
   <View style={s.panel}><Text accessibilityRole="header" style={s.h2}>{row.name}</Text><Text style={s.muted}>{stateLabels[row.state]}</Text></View>
   <ProfileSegmentedSelector options={SECTIONS} value={section} onSelect={setSection} label="Expediente del cliente" testID="jclients-detail-tabs"/>
   {section==="summary"?<View style={s.panel}>
    <Text style={s.formLabel}>Contacto</Text><Text style={s.text}>{row.contact||"Sin indicar"}</Text>
    <Text style={s.formLabel}>Procedencia</Text><Text style={s.muted}>{row.source==="manual"?"Registro manual":"Solicitud de servicio vinculada"}</Text>
    <Button secondary title="Editar cliente" onPress={()=>setEdit(true)}/>
    <Button variant="danger" title="Eliminar relación" onPress={()=>setDeleting(true)}/>
    <WriteError error={write.error}/>
   </View>:section==="history"?<ClientHistory repo={repo} id={id}/>:section==="tasks"?<ClientTasks repo={repo} record={row}/>:<ClientQuotes repo={repo} record={row} onChanged={onChanged}/>}
   {edit&&<ClientForm repo={repo} record={row} onClose={()=>setEdit(false)} onSaved={()=>{setEdit(false);onChanged();}}/>}
   {deleting&&<JobeenNoticeDialog visible title="Eliminar relación" description={write.error||"Se eliminarán el cliente, sus seguimientos y vínculos de JClients. Los expedientes y presupuestos originales no se eliminan."}
    tone="danger" confirmLabel="Eliminar" busy={write.busy} onCancel={()=>{if(!write.busy)setDeleting(false);}}
    onConfirm={()=>void write.run("delete",id,id,row.revision,{},()=>{setDeleting(false);onDeleted();})}/>}
  </>}
 </View>;
}
function ClientHistory({repo,id}:{repo:ClientsRepository;id:string}){
 const {s}=useUi();
 const load=useCallback((cursor:string|null)=>repo.history(id,cursor),[repo,id]);
 return <View style={s.panel}><PagedRows<ClientEvent> load={load} empty="Sin actividad registrada." render={event=><View key={event.id} style={{gap:4}}><Text style={s.formLabel}>{CLIENT_EVENTS[event.action]}</Text><Text style={s.muted}>{dateLabel(event.createdAt)}</Text></View>}/></View>;
}
function TaskForm({repo,recordId,task,onClose,onSaved}:{repo:ClientsRepository;recordId:string;task?:ClientTask;onClose:()=>void;onSaved:()=>void}){
 const {s,colors}=useUi(),write=useWrite(repo),[id]=useState(()=>task?.id??newJQuoteOperationId());
 const [title,setTitle]=useState(task?.title??""),[date,setDate]=useState(task?.dueDay??""),[completed,setCompleted]=useState(task?.completed??false);
 const fields:TaskFields={title:title.trim(),dueDay:date.trim()||null,completed};
 return <BottomSheet visible title={task?"Editar seguimiento":"Nuevo seguimiento"} onClose={()=>{if(!write.busy)onClose();}}>
  <View style={{gap:12}}>
   <Text style={s.formLabel}>Acción</Text>
   <TextInput accessibilityLabel="Acción de seguimiento" value={title} onChangeText={setTitle} editable={!write.busy} maxLength={160} style={s.formInput}/>
   <Text style={s.formLabel}>Fecha (opcional)</Text>
   <TextInput accessibilityLabel="Fecha de seguimiento" value={date} onChangeText={setDate} editable={!write.busy} placeholder="AAAA-MM-DD" placeholderTextColor={colors.muted} maxLength={10} style={s.formInput}/>
   <Button secondary title="Hoy" disabled={write.busy} onPress={()=>setDate(localClientDay())}/>
   <Button secondary title="Sin fecha" disabled={write.busy} onPress={()=>setDate("")}/>
   {task&&<Button secondary title={completed?"Marcar pendiente":"Marcar completado"} disabled={write.busy} onPress={()=>setCompleted(v=>!v)}/>}
   {task&&<Text style={s.muted}>{completed?"Completado":"Pendiente"}</Text>}
   <Text style={s.muted}>Seguimiento interno. No reserva una visita ni notifica al cliente.</Text>
   <WriteError error={write.error}/>
   <Button title="Guardar seguimiento" busy={write.busy} disabled={!validTaskFields(fields)} onPress={()=>void write.run(task?"task_update":"task_create",id,recordId,task?.revision??null,fields,onSaved)}/>
   <Button secondary title="Cancelar" disabled={write.busy} onPress={onClose}/>
  </View>
 </BottomSheet>;
}
function ClientTasks({repo,record}:{repo:ClientsRepository;record:ClientDetail}){
 const {s}=useUi();
 const [edit,setEdit]=useState<ClientTask|"new"|null>(null),[epoch,setEpoch]=useState(0);
 const load=useCallback((cursor:string|null)=>repo.tasks(record.id,cursor),[repo,record.id]);
 const archived=record.state==="archived";
 return <View style={{gap:12}}>
  {!archived&&<Button title="Nuevo seguimiento" onPress={()=>setEdit("new")}/>}
  <View style={s.panel}><PagedRows<ClientTask> key={epoch} load={load} empty="Sin seguimientos registrados." render={task=><SettingsMenuRow key={task.id} title={task.title} value={taskLabel(task)} icon="calendar-outline" disabled={archived} onPress={()=>setEdit(task)}/>}/></View>
  {edit&&<TaskForm repo={repo} recordId={record.id} task={edit==="new"?undefined:edit} onClose={()=>setEdit(null)} onSaved={()=>{setEdit(null);setEpoch(n=>n+1);}}/>}
 </View>;
}
function Agenda({repo,onOpen}:{repo:ClientsRepository;onOpen:(id:string)=>void}){
 const {s}=useUi();
 const [from,setFrom]=useState(localClientDay),[undated,setUndated]=useState(false),[edit,setEdit]=useState<AgendaTask|null>(null),[epoch,setEpoch]=useState(0);
 const to=shiftClientDay(from,6);
 const load=useCallback((cursor:string|null)=>repo.agenda(from,to,undated,cursor),[repo,from,to,undated]);
 return <View style={{gap:12}}>
  <ProfileSegmentedSelector options={[{id:"week",label:"Por fecha"},{id:"undated",label:"Sin fecha"}] as const} value={undated?"undated":"week"} onSelect={v=>setUndated(v==="undated")} label="Vista de agenda" testID="jclients-agenda-view"/>
  {!undated&&<View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>{dateLabel(from)} – {dateLabel(to)}</Text>
   <Button secondary title="Semana anterior" onPress={()=>setFrom(day=>shiftClientDay(day,-7))}/>
   <Button secondary title="Semana actual" onPress={()=>setFrom(localClientDay())}/>
   <Button secondary title="Semana siguiente" onPress={()=>setFrom(day=>shiftClientDay(day,7))}/>
  </View>}
  <View style={s.panel}><PagedRows<AgendaTask> key={epoch} load={load} empty="No hay seguimientos pendientes en esta vista." render={task=><View key={task.id} style={{gap:4}}>
   <SettingsMenuRow title={task.title} value={taskLabel(task)} description={task.clientName} icon="calendar-outline" onPress={()=>setEdit(task)}/>
   <Button secondary title="Abrir cliente" label={"Abrir cliente "+task.clientName} onPress={()=>onOpen(task.clientId)}/>
  </View>}/></View>
  {edit&&<TaskForm repo={repo} recordId={edit.clientId} task={edit} onClose={()=>setEdit(null)} onSaved={()=>{setEdit(null);setEpoch(n=>n+1);}}/>}
 </View>;
}
function ClientQuotes({repo,record,onChanged}:{repo:ClientsRepository;record:ClientDetail;onChanged:()=>void}){
 return <JQuoteEntry preview={<PageState kind="info" title="Presupuestos no disponibles" message="Los vínculos de JQuote requieren acceso autorizado. Tu cartera y agenda siguen independientes."/>}>
  {(workspace,access)=>repo.matches(access.scope)?<AuthorizedQuotes repo={repo} record={record} workspace={workspace} onChanged={onChanged}/>:<PageState kind="info" message="No se pudo verificar el ámbito de Presupuestos."/>}
 </JQuoteEntry>;
}
function AuthorizedQuotes({repo,record,workspace,onChanged}:{repo:ClientsRepository;record:ClientDetail;workspace:JQuoteWorkspace;onChanged:()=>void}){
 const {s}=useUi(),write=useWrite(repo);
 const [selecting,setSelecting]=useState(false),[candidate,setCandidate]=useState<string|null>(null),[opened,setOpened]=useState<string|null>(null),[epoch,setEpoch]=useState(0);
 const load=useCallback((cursor:string|null)=>repo.cases(record.id,cursor),[repo,record.id]);
 const received=useCallback((cursor:string|null)=>workspace.requests.repository.list("all",cursor,20,"recipient"),[workspace]);
 return <View style={{gap:12}}>
  <View style={s.panel}><PagedRows<LinkedCase> key={epoch} load={load} empty="No hay solicitudes vinculadas." render={row=><SettingsMenuRow key={row.id} title={requestKind(row.kind)?.title??"Solicitud"} value={REQUEST_STATUS[row.status]} description={dateLabel(row.updatedAt)} icon="document-text-outline" onPress={()=>setOpened(row.id)}/>}/></View>
  {record.state!=="archived"&&<Button title="Vincular solicitud recibida" onPress={()=>setSelecting(true)}/>}
  {selecting&&<BottomSheet visible title="Seleccionar solicitud" onClose={()=>{if(!write.busy){setSelecting(false);setCandidate(null);}}}>
   <View style={{gap:12}}>
    {candidate?<CaseLinkReview key={candidate} workspace={workspace} owner={repo.scope.owner} id={candidate} busy={write.busy} onBack={()=>setCandidate(null)}
     onConfirm={()=>void write.run("case_link",candidate,record.id,record.revision,{},()=>{setSelecting(false);setCandidate(null);onChanged();})}/>:<PagedRows<CaseSummary> load={received} empty="No hay solicitudes recibidas disponibles." render={row=><SettingsMenuRow key={row.id} title={requestKind(row.kind)?.title??"Solicitud"} value={REQUEST_STATUS[row.status]} description={dateLabel(row.createdAt)+" · "+row.id.slice(-8)} icon="document-text-outline" disabled={row.role!=="recipient"} onPress={()=>setCandidate(row.id)}/>}/>}
    <WriteError error={write.error}/>
   </View>
  </BottomSheet>}
  {opened&&<CaseDetail repository={workspace.requests.repository} quoteHistory={workspace.requests.quoteHistory} role="recipient" id={opened} onClose={()=>{setOpened(null);setEpoch(n=>n+1);}} onDecisionReviewed={()=>setEpoch(n=>n+1)}/>}
 </View>;
}
function CaseLinkReview({workspace,owner,id,busy,onBack,onConfirm}:{workspace:JQuoteWorkspace;owner:string;id:string;busy:boolean;onBack:()=>void;onConfirm:()=>void}){
 const {s}=useUi(),[result,setResult]=useState<{value:ServiceCase|null;error:boolean}|null>(null);
 useEffect(()=>{let active=true;void workspace.requests.repository.read(id).then(value=>{if(active)setResult({value,error:false});},()=>{if(active)setResult({value:null,error:true});});return()=>{active=false;};},[workspace,id]);
 const value=result?.value;
 return <View style={{gap:12}}>
  {!result?<PageState kind="loading"/>:result.error||!value||value.request.recipientId!==owner?<PageState kind="info" message="No se pudo verificar esta solicitud recibida."/>:<>
   <Text style={s.h3}>{requestKind(value.request.kind)?.title}</Text>
   <Text style={s.text}>{value.request.description}</Text>
   <Text style={s.muted}>{dateLabel(value.createdAt)} · {value.id.slice(-8)}</Text>
   <Text style={s.muted}>Confirma que esta solicitud pertenece al cliente seleccionado. No se copiarán mensajes ni importes.</Text>
   <Button title="Confirmar vínculo" busy={busy} onPress={onConfirm}/>
  </>}
  <Button secondary title="Volver a solicitudes" disabled={busy} onPress={onBack}/>
 </View>;
}

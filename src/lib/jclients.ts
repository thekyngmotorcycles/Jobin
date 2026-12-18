import type {MessageScope} from "./session-continuity.ts";
import {REQUEST_STATUS,requestKind,type RequestKind} from "./quote-request-ui.ts";
import {newJQuoteOperationId} from "./jquote-local-config.ts";
export const CLIENT_STATES=["prospect","client","archived"] as const;
export type ClientState=typeof CLIENT_STATES[number];
export type ClientFilter=ClientState|"all";
export const CLIENT_LABELS:Record<ClientFilter,string>={all:"Todos",prospect:"Prospectos",client:"Clientes",archived:"Archivados"};
export type ClientSummary={id:string;name:string;state:ClientState;revision:number};
export type ClientDetail=ClientSummary&{contact:string;createdAt:string;source:"manual"|"service_case"};
export type ClientTask={id:string;clientId:string;title:string;dueDay:string|null;completed:boolean;revision:number};
export type AgendaTask=ClientTask&{clientName:string};
export type ClientEvent={id:string;action:ClientAction;createdAt:string};
export type LinkedCase={id:string;kind:RequestKind;status:keyof typeof REQUEST_STATUS;updatedAt:string};
export type ClientAction="create"|"update"|"delete"|"task_create"|"task_update"|"case_link";
export type ClientPage<T>={items:T[];nextCursor:string|null};
export type ClientFields={name:string;contact:string;state:ClientState};
export type TaskFields={title:string;dueDay:string|null;completed:boolean};
export type ClientCommand={action:ClientAction;op:string;target:string;clientId:string;expected:number|null;payload:ClientFields|TaskFields|Record<string,never>};
export const CLIENT_EVENTS:Record<ClientAction,string>={create:"Relación creada",update:"Ficha actualizada",delete:"Relación eliminada",task_create:"Seguimiento creado",task_update:"Seguimiento actualizado",case_link:"Solicitud vinculada"};
const record=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export const clientId=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const rev=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const bounded=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const instant=(v:unknown):v is string=>typeof v==="string"&&Number.isFinite(Date.parse(v));
export function validClientDay(value:unknown):value is string{
 if(typeof value!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false;
 const date=new Date(value+"T00:00:00Z");
 return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value&&value.slice(0,4)!=="0000";
}
export function localClientDay(date=new Date()){
 return String(date.getFullYear()).padStart(4,"0")+"-"+String(date.getMonth()+1).padStart(2,"0")+"-"+String(date.getDate()).padStart(2,"0");
}
export function shiftClientDay(day:string,amount:number){
 if(!validClientDay(day)||!Number.isSafeInteger(amount))throw Error("Fecha no válida.");
 const date=new Date(day+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+amount);
 return date.toISOString().slice(0,10);
}
export function validClientFields(v:unknown):v is ClientFields{
 return record(v)&&bounded(v.name,120)&&!!v.name.trim()&&bounded(v.contact,160)&&CLIENT_STATES.includes(v.state as ClientState);
}
export function validTaskFields(v:unknown):v is TaskFields{
 return record(v)&&bounded(v.title,160)&&!!v.title.trim()&&(v.dueDay===null||validClientDay(v.dueDay))&&typeof v.completed==="boolean";
}
function summary(v:unknown):ClientSummary|null{
 if(!record(v)||!clientId(v.id)||!bounded(v.name,120)||!v.name.trim()||!CLIENT_STATES.includes(v.state as ClientState)||!rev(v.revision))return null;
 return {id:v.id,name:v.name,state:v.state as ClientState,revision:v.revision};
}
function detail(v:unknown):ClientDetail|null{
 const s=summary(v);
 if(!s||!record(v)||!bounded(v.contact,160)||!instant(v.createdAt)||(v.source!=="manual"&&v.source!=="service_case"))return null;
 return {...s,contact:v.contact,createdAt:v.createdAt,source:v.source};
}
function task(v:unknown):ClientTask|null{
 if(!record(v))return null;
 const {id,clientId:client,revision}=v;
 if(!clientId(id)||!clientId(client)||!rev(revision)||!validTaskFields(v))return null;
 return {id,clientId:client,revision,title:v.title,dueDay:v.dueDay,completed:v.completed};
}
function agenda(v:unknown):AgendaTask|null{
 const t=task(v);return t&&record(v)&&bounded(v.clientName,120)?{...t,clientName:v.clientName}:null;
}
function event(v:unknown):ClientEvent|null{
 if(!record(v)||!clientId(v.id)||!instant(v.createdAt)||typeof v.action!=="string"||!Object.prototype.hasOwnProperty.call(CLIENT_EVENTS,v.action))return null;
 return {id:v.id,action:v.action as ClientAction,createdAt:v.createdAt};
}
function linked(v:unknown):LinkedCase|null{
 if(!record(v)||!clientId(v.id)||!requestKind(v.kind)||!instant(v.updatedAt)||typeof v.status!=="string"||!Object.prototype.hasOwnProperty.call(REQUEST_STATUS,v.status))return null;
 return {id:v.id,kind:v.kind as RequestKind,status:v.status as LinkedCase["status"],updatedAt:v.updatedAt};
}
function page<T extends {id:string}>(value:unknown,parse:(v:unknown)=>T|null,limit:number,cursor:string|null):ClientPage<T>{
 if(!record(value)||!Array.isArray(value.items)||value.items.length>limit||!(value.nextCursor===null||clientId(value.nextCursor)))throw Error("Respuesta de Clientes no válida.");
 const rows=value.items.map(parse);
 if(rows.some(x=>x===null))throw Error("Respuesta de Clientes no válida.");
 const items=rows as T[];
 if(new Set(items.map(x=>x.id)).size!==items.length||items.some(x=>x.id===cursor)||
 (value.nextCursor!==null&&(items.length!==limit||items.at(-1)?.id!==value.nextCursor)))throw Error("Paginación de Clientes no válida.");
 return {items,nextCursor:value.nextCursor};
}
export type ClientsRpcName="jobin_clients_available"|"jobin_clients_read"|"jobin_clients_write";
type Result={data:unknown;error:unknown};
export type ClientsRpc=(name:ClientsRpcName,args:Record<string,unknown>)=>PromiseLike<Result>;
const same=(a:Readonly<MessageScope>,b:Readonly<MessageScope>)=>a.owner===b.owner&&a.session===b.session;
export function createClientsRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,rpc:ClientsRpc,onDenied:()=>void=()=>{}){
 const captured=Object.freeze({...scope});
 let denied=false;const deny=()=>{denied=true;onDenied();};
 if(!captured.owner||!captured.session)throw Error("Sesión no disponible.");
 async function guard(){
  if(denied)throw Error("La sesión cambió.");
  try{await verify(captured);}catch{deny();throw Error("La sesión cambió.");}
 }
 async function call(name:ClientsRpcName,args:Record<string,unknown>){
  await guard();
  let response:Result;
  try{response=await rpc(name,args);}catch{await guard();throw Error("No se confirmó la operación. Vuelve a consultar antes de repetirla.");}
  await guard();
  if(response.error!=null){
   const code=record(response.error)?response.error.code:null;
   if(code==="42501"){
    let capability:Result|null=null;
    try{capability=await rpc("jobin_clients_available",{});}catch{/* Deny until verified again. */}
    await guard();
    if(!capability||capability.error||capability.data!==true)deny();
   }
   throw Error(code==="23505"?"Ya existe una coincidencia en esta cartera. Revisa el registro existente.":code==="40001"?"El registro cambió. Vuelve a cargarlo.":"No se confirmó la operación de Clientes.");
  }
  return response.data;
 }
 async function query(query_name:string,target:string|null,after_id:string|null,page_size:number,search_text="",status_filter="all",from_day:string|null=null,to_day:string|null=null){
  if((target!==null&&!clientId(target))||(after_id!==null&&!clientId(after_id)))throw Error("Referencia no válida.");
  return call("jobin_clients_read",{query_name,target,after_id,page_size,search_text,status_filter,from_day,to_day});
 }
 async function sub<T extends {id:string}>(kind:string,id:string,cursor:string|null,parse:(value:unknown)=>T|null){
  return page(await query(kind,id,cursor,20),parse,20,cursor);
 }
 return {
  scope:captured,
  matches:(expected:Readonly<MessageScope>)=>same(captured,expected),
  async available(){return (await call("jobin_clients_available",{}))===true;},
  async list(filter:ClientFilter,search:string,cursor:string|null){
   if(!Object.prototype.hasOwnProperty.call(CLIENT_LABELS,filter)||search.length>120)throw Error("Búsqueda no válida.");
   return page(await query("list",null,cursor,25,search,filter),summary,25,cursor);
  },
  async detail(id:string){
   const value=await query("detail",id,null,20);
   if(value===null)return null;
   const result=detail(value);
   if(!result||result.id!==id)throw Error("Ficha no válida.");
   return result;
  },
  async tasks(id:string,cursor:string|null){const p=await sub("tasks",id,cursor,task);if(p.items.some(t=>t.clientId!==id))throw Error("Seguimiento no válido.");return p;},
  history:(id:string,cursor:string|null)=>sub("history",id,cursor,event),
  cases:(id:string,cursor:string|null)=>sub("cases",id,cursor,linked),
  async agenda(from:string,to:string,undated:boolean,cursor:string|null){
   if(!validClientDay(from)||!validClientDay(to)||to<from||to>shiftClientDay(from,30))throw Error("Ventana de agenda no válida.");
   const p=page(await query("agenda",null,cursor,20,"",undated?"undated":"dated",from,to),agenda,20,cursor);
   if(p.items.some(t=>t.completed||(undated?t.dueDay!==null:t.dueDay===null||t.dueDay<from||t.dueDay>to)))throw Error("Agenda no válida.");
   return p;
  },
  async write(command:ClientCommand){
   if(!clientId(command.op)||!clientId(command.target)||!clientId(command.clientId)||!Object.prototype.hasOwnProperty.call(CLIENT_EVENTS,command.action))throw Error("Operación no válida.");
   const isNew=command.action==="create"||command.action==="task_create";
   if(isNew?command.expected!==null:!rev(command.expected))throw Error("Revisión no válida.");
   const clientEdit=command.action==="create"||command.action==="update";
   const taskEdit=command.action==="task_create"||command.action==="task_update";
   if(clientEdit?!validClientFields(command.payload):taskEdit?!validTaskFields(command.payload):Object.keys(command.payload).length!==0)throw Error("Datos no válidos.");
   const value=await call("jobin_clients_write",{action_name:command.action,operation_id:command.op,target:command.target,client_id:command.clientId,expected:command.expected,payload:command.payload});
   if(!record(value)||value.id!==command.target||!rev(value.revision))throw Error("No se confirmó la operación.");
   return {id:command.target,revision:value.revision};
  }
 };
}
export type ClientsRepository=ReturnType<typeof createClientsRepository>;
/** One target and operation per confirmed action; callers retain the operation across retries. */
export function clientCommand(action:ClientAction,target:string,client:string,expected:number|null,payload:ClientCommand["payload"]):ClientCommand{
 return {action,op:newJQuoteOperationId(),target,clientId:client,expected,payload};
}

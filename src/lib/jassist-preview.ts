/** UI-only JAssist preview. Route values never confer commercial access or enable automation. */
export type AssistChannel="services"|"jshop";
export type AssistFilter=AssistChannel|"all";
export type AssistStatus="attending"|"pending"|"manual";
export type AssistDemoSettings={enabled:boolean;services:boolean;jshop:boolean};
export const initialAssistSettings=():AssistDemoSettings=>({enabled:false,services:false,jshop:false});
export function assistChannelFilter(value:unknown):AssistFilter|null{return value==="all"||value==="services"||value==="jshop"?value:null;}
export function selectedAssistChannels(settings:AssistDemoSettings):AssistFilter|null{
 return settings.services&&settings.jshop?"all":settings.services?"services":settings.jshop?"jshop":null;
}
export const ASSIST_SECTIONS=[
 {id:"knowledge",title:"Conocimiento",icon:"book-outline"},
 {id:"availability",title:"Disponibilidad",icon:"time-outline"},
 {id:"rules",title:"Reglas",icon:"shield-checkmark-outline"},
 {id:"usage",title:"Consumo",icon:"speedometer-outline"},
 {id:"history",title:"Historial",icon:"list-outline"}
] as const;
export type AssistSection=typeof ASSIST_SECTIONS[number]["id"];
export type AssistExample={id:string;name:string;channel:AssistChannel;status:AssistStatus;subject:string;question:string;reply:string;followup:string};
export const ASSIST_STATUS:Record<AssistStatus,string>={attending:"Atendiendo",pending:"Revisión pendiente",manual:"Control manual"};
export const ASSIST_CHANNEL:Record<AssistChannel,string>={services:"Servicios",jshop:"JShop"};
export function assistExamples():AssistExample[]{
 return [
  {id:"example-service",name:"Carlos · Ejemplo",channel:"services",status:"attending",subject:"Instalación de aire acondicionado",question:"¿Cuánto cuesta instalar un aire acondicionado?",reply:"¿Qué capacidad tiene el equipo? El precio requiere confirmar las condiciones de instalación.",followup:"12.000 BTU."},
  {id:"example-shop",name:"María · Ejemplo",channel:"jshop",status:"attending",subject:"Disponibilidad de producto",question:"¿Todavía está disponible el producto?",reply:"El vendedor debe confirmar la disponibilidad actual antes de reservarlo.",followup:"¿Se puede retirar en persona?"},
  {id:"example-review",name:"Daniel · Ejemplo",channel:"jshop",status:"pending",subject:"Compatibilidad y entrega",question:"¿Es compatible con mi equipo y cuánto cuesta el envío?",reply:"Faltan datos de compatibilidad y entrega. El vendedor revisará la consulta.",followup:"Necesito confirmarlo antes de comprar."},
  {id:"example-quote",name:"Laura · Ejemplo",channel:"services",status:"pending",subject:"Presupuesto de mantenimiento",question:"¿Me pueden hacer un presupuesto de mantenimiento?",reply:"El profesional debe confirmar el equipo, el alcance y los precios antes de enviar un presupuesto.",followup:"Tengo dos equipos."}
 ];
}
export function assistVisibleExamples(rows:readonly AssistExample[],enabled:AssistFilter,filter:AssistFilter,pending=false){
 return rows.filter(row=>(enabled==="all"||row.channel===enabled)&&(filter==="all"||row.channel===filter)&&(!pending||row.status==="pending"));
}
/** Only changes a fictional example. Real handoff requires authorized atomic server operations. */
export function toggleAssistExample(rows:readonly AssistExample[],id:string):AssistExample[]{
 return rows.map(row=>row.id===id?{...row,status:row.status==="manual"?"attending":"manual"}:row);
}

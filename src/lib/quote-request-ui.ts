/** UI-only contract. No recipient eligibility, storage or price inferred locally. */
export const REQUEST_KINDS=[
 {id:"repair",title:"Reparación",icon:"construct-outline",description:"Describe el problema.",prompt:"¿Qué falla o síntoma observas?",evaluation:"Podría requerir un diagnóstico previo."},
 {id:"replacement",title:"Instalación o reemplazo",icon:"settings-outline",description:"Indica qué necesitas instalar o reemplazar.",prompt:"¿Qué quieres instalar o sustituir?",evaluation:"Podría requerir una evaluación presencial para definir el alcance."},
 {id:"maintenance",title:"Mantenimiento",icon:"clipboard-outline",description:"Explica qué mantenimiento necesitas.",prompt:"¿Qué equipo o instalación necesita mantenimiento?",evaluation:"El profesional deberá confirmar el alcance."},
 {id:"other",title:"Otra consulta",icon:"chatbubble-ellipses-outline",description:"Cuéntanos qué servicio buscas.",prompt:"¿Qué trabajo necesitas?",evaluation:"El profesional deberá revisar tu consulta."}
] as const;
export type RequestKind=typeof REQUEST_KINDS[number]["id"];
export type QuoteSource="panel"|"inbox"|"profile"|"flash"|"live";
export const REQUEST_FILTERS=["all","new","active","closed"] as const;
export type RequestFilter=typeof REQUEST_FILTERS[number];
export const REQUEST_FILTER_LABELS:Record<RequestFilter,string>={all:"Todo",new:"Nuevas",active:"En curso",closed:"Cerradas"};
export const REQUEST_STATUS={new:"Nueva",information:"Información pendiente",review:"Revisión humana",sent:"Enviada",accepted:"Aceptada",rejected:"Rechazada",expired:"Vencida",cancelled:"Cancelada"} as const;
export const CASE_SECTIONS=[
 {id:"details",title:"Información de la solicitud",icon:"document-text-outline",description:"Tipo de trabajo, destinatario, descripción, zona aproximada y disponibilidad."},
 {id:"conversation",title:"Conversación",icon:"chatbubbles-outline",description:"Intercambio privado entre las partes autorizadas."},
 {id:"files",title:"Archivos y fotografías",icon:"images-outline",description:"Archivos privados del expediente, cuando esté habilitado su almacenamiento."},
 {id:"quotes",title:"Presupuestos",icon:"documents-outline",description:"Versiones y condiciones; una nueva versión requerirá nueva aceptación."},
 {id:"history",title:"Historial de actividad",icon:"time-outline",description:"Cambios de estado y actividad autorizada del expediente."}
] as const;
export function requestKind(value:unknown){return typeof value==="string"?REQUEST_KINDS.find(kind=>kind.id===value)??null:null;}
export function requestFilterMatches(status:unknown,filter:RequestFilter){
 if(typeof status!=="string"||!Object.prototype.hasOwnProperty.call(REQUEST_STATUS,status))return false;
 if(filter==="all")return true;
 if(filter==="new")return status==="new";
 if(filter==="active")return ["information","review","sent"].includes(status);
 return ["accepted","rejected","expired","cancelled"].includes(status);
}
export const SOURCE_LABELS:Record<QuoteSource,string>={panel:"Panel",inbox:"Mensajes",profile:"Perfil",flash:"Flash",live:"Live"};

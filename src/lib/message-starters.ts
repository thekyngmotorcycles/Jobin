/** UI intent is explicit; a string never grants commercial send permissions. */
export const MESSAGE_STARTERS=[
 {id:"greeting",kind:"personal",title:"Saludar",text:"Hola, me gustaría conversar contigo.",icon:"chatbubble-outline"},
 {id:"quote",kind:"commercial",title:"Solicitar presupuesto",text:"Hola, quisiera solicitar un presupuesto.",requestKind:undefined,icon:"document-text-outline"},
 {id:"diagnosis",kind:"commercial",title:"Solicitar diagnóstico",text:"Hola, necesito solicitar un diagnóstico.",requestKind:"repair",icon:"construct-outline"},
 {id:"service",kind:"commercial",title:"Consultar un servicio",text:"Hola, quisiera consultar sobre tus servicios.",requestKind:"other",icon:"briefcase-outline"},
 {id:"availability",kind:"commercial",title:"Consultar disponibilidad",text:"Hola, quisiera consultar tu disponibilidad.",requestKind:"other",icon:"calendar-outline"}
] as const;
export type MessageStarterId=typeof MESSAGE_STARTERS[number]["id"];

/** Visual destinations only. No pricing, quote data, or authorization inferred from route params. */
export const QUOTE_MENU=[
 {id:"requests",title:"Solicitudes",icon:"mail-unread-outline",description:"Solicitudes de servicio, diagnósticos, evaluaciones y expedientes de clientes."},
 {id:"quotes",title:"Mis presupuestos",icon:"documents-outline",description:"Consulta y organiza tus presupuestos y sus estados cuando se habilite el sistema."},
 {id:"catalog",title:"Catálogo privado y precios",icon:"lock-closed-outline",description:"Catálogo adaptable por categoría con módulos y campos personalizables."},
 {id:"published",title:"Servicios publicados",icon:"eye-outline",description:"Controla qué servicios y ofertas decides mostrar públicamente; el catálogo interno seguirá siendo privado."},
 {id:"ai",title:"Presupuesto con IA",icon:"sparkles-outline",description:"Plantillas reutilizables y preparación de borradores asistidos, con revisión humana. IA y captura en preparación."},
 {id:"new",title:"Nuevo presupuesto",icon:"add-circle-outline",description:"Vista previa del editor manual de partidas y condiciones. Sin guardar ni enviar presupuestos reales."}
] as const;
export type QuoteDestinationId=typeof QUOTE_MENU[number]["id"];
export function quoteDestination(value:unknown){
 return typeof value==="string"?QUOTE_MENU.find(entry=>entry.id===value)??null:null;
}

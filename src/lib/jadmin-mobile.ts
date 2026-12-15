// Presentation contract only. The host must supply server-verified capabilities;
// these values never authorize a database operation.
export const JADMIN_MODULES = [
 {id:"users",title:"Usuarios",subtitle:"Cuentas y empresas",icon:"people-outline"},
 {id:"verification",title:"Verificaciones",subtitle:"Identidad y acreditaciones",icon:"shield-checkmark-outline"},
 {id:"moderation",title:"Moderación",subtitle:"Denuncias y apelaciones",icon:"flag-outline"},
 {id:"finance",title:"Finanzas",subtitle:"Ingresos y movimientos",icon:"wallet-outline"},
 {id:"infrastructure",title:"Infraestructura",subtitle:"Servicios y consumo",icon:"server-outline"},
 {id:"administrators",title:"Administradores",subtitle:"Roles y permisos",icon:"key-outline"},
] as const;
export type JAdminModuleId = typeof JADMIN_MODULES[number]["id"];
export type JAdminAccess =
 | {status:"loading"|"denied"|"error"}
 | {status:"ready"; modules:readonly JAdminModuleId[]};
export type JAdminSummary = { alerts:number|null; pending:number|null };
export function displayJAdminCount(value:number|null):string {
 return value!==null&&Number.isSafeInteger(value)&&value>=0?String(value):"—";
}
export function jadminModuleRows(access:JAdminAccess,available:readonly JAdminModuleId[]) {
 if(access.status!=="ready")return [];
 return JADMIN_MODULES.filter(module=>access.modules.includes(module.id))
  .map(module=>({...module,enabled:available.includes(module.id)}));
}

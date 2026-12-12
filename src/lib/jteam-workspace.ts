/** Shared team view model, independent of screen composition. No new permissions. */
export type TeamLink={id:string;worker_id:string;company_id:string;status:"pending"|"approved"|"rejected"|"withdrawn"|"ended";worker_name:string;requested_at:string};
export type TeamSection="members"|"requests"|"jobs"|"live"|"skills"|"performance"|"roles"|"history";
export const TEAM_SECTIONS=[
 {id:"jobs",title:"Trabajos",icon:"briefcase-outline"},
 {id:"live",title:"Actividad Live",icon:"videocam-outline"},
 {id:"skills",title:"Aptitudes y acreditaciones",icon:"ribbon-outline"},
 {id:"performance",title:"Rendimiento",icon:"stats-chart-outline"},
 {id:"roles",title:"Roles y permisos",icon:"shield-checkmark-outline"},
 {id:"history",title:"Historial laboral",icon:"time-outline"}
] as const;
export function companyTeamLinks<T extends TeamLink>(rows:readonly T[],owner:string):T[]{
 if(!owner)return [];
 return rows.filter(row=>row.company_id===owner&&row.worker_id!==owner);
}
export function teamSummary(rows:readonly TeamLink[]){
 return {members:rows.filter(row=>row.status==="approved").length,requests:rows.filter(row=>row.status==="pending").length};
}
export function teamRows<T extends TeamLink>(rows:readonly T[],section:"members"|"requests"|"history",query=""):T[]{
 const term=query.trim().toLocaleLowerCase();
 return rows.filter(row=>(section==="members"?row.status==="approved":section==="requests"?row.status==="pending":row.status==="ended"||row.status==="rejected"||row.status==="withdrawn")&&(!term||row.worker_name.toLocaleLowerCase().includes(term)));
}
export const TEAM_ROLES=[
 {title:"Propietario",description:"Administración empresarial y autorizaciones de alto impacto."},
 {title:"Administrador",description:"Gestión operativa según permisos explícitos."},
 {title:"Supervisor",description:"Coordinar trabajos y confirmar asignaciones."},
 {title:"Ventas",description:"Atención comercial y presupuestos autorizados."},
 {title:"Técnico",description:"Consultar y gestionar sus propios trabajos asignados."}
] as const;
export type ExampleCandidate={id:string;name:string;qualification:"confirmed"|"unknown"|"missing";availability:"confirmed"|"unknown"|"unavailable"};
export const EXAMPLE_CANDIDATES:readonly ExampleCandidate[]=[
 {id:"example-miguel",name:"Miguel · Ejemplo",qualification:"confirmed",availability:"confirmed"},
 {id:"example-carlos",name:"Carlos · Ejemplo",qualification:"confirmed",availability:"unknown"},
 {id:"example-daniel",name:"Daniel · Ejemplo",qualification:"unknown",availability:"unknown"}
];
export function assignmentReadiness(candidate:ExampleCandidate){
 const qualification=candidate.qualification==="confirmed"?"Aptitud requerida confirmada":candidate.qualification==="missing"?"No cumple el requisito":"Aptitud sin verificar";
 const availability=candidate.availability==="confirmed"?"Disponibilidad confirmada":candidate.availability==="unavailable"?"No disponible":"Disponibilidad por confirmar";
 return {qualification,availability,selectable:candidate.qualification==="confirmed"&&candidate.availability==="confirmed"};
}
export function confirmExampleAssignment(id:unknown){
 const row=EXAMPLE_CANDIDATES.find(candidate=>candidate.id===id);
 return row&&assignmentReadiness(row).selectable?row.id:null;
}

/** Visual phase only. Missing authorized activity is not an offline state or a zero. */
export const TEAM_LIVE_UNAVAILABLE = {
 status:"unavailable",activeCount:null,startedAt:null,endedAt:null,durationSeconds:null,mode:null,
 history:null,totalSeconds:null
} as const;
export const TEAM_LIVE_PERIODS=["day","week","month"] as const;
export type TeamLivePeriod=typeof TEAM_LIVE_PERIODS[number];
export const TEAM_LIVE_PERIOD_LABELS:Record<TeamLivePeriod,string>={day:"Día",week:"Semana",month:"Mes"};
export const TEAM_LIVE_MEMBER_LABEL="Live empresarial: no disponible";

export type LegacyBusinessSourceKind="company-account"|"business-card";
export type LegacyBusinessSource={kind:LegacyBusinessSourceKind;name:string;handle:string|null};
export type LegacyBusinessPlan={sourceKind:LegacyBusinessSourceKind;companyId:string;sourceName:string;sourceHandle:string|null;targetHandle:string;state:"planned"|"cancelled";revision:number;sourceChanged:boolean;targetChanged:boolean};
export type LegacyBusinessInventory={sources:LegacyBusinessSource[];plans:LegacyBusinessPlan[];dataRemainsOnAccount:true;accountData:Record<"posts"|"videos"|"listings"|"followers"|"credentials"|"conversations",boolean>};
const kinds=["company-account","business-card"];
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function parseLegacyBusinessInventory(value:unknown):LegacyBusinessInventory|null{
 if(!value||typeof value!=="object")return null;
 const v=value as LegacyBusinessInventory;
 if(v.dataRemainsOnAccount!==true||!Array.isArray(v.sources)||!Array.isArray(v.plans)||!v.accountData||
 !["posts","videos","listings","followers","credentials","conversations"].every(k=>typeof (v.accountData as Record<string,unknown>)[k]==="boolean"))return null;
 if(v.sources.some(s=>!s||!kinds.includes(s.kind)||typeof s.name!=="string"||(s.handle!==null&&typeof s.handle!=="string"))||
 v.plans.some(p=>!p||!kinds.includes(p.sourceKind)||typeof p.companyId!=="string"||!uuid.test(p.companyId)||typeof p.sourceName!=="string"||
 (p.sourceHandle!==null&&typeof p.sourceHandle!=="string")||typeof p.targetHandle!=="string"||
 !["planned","cancelled"].includes(p.state)||!Number.isSafeInteger(p.revision)||p.revision<1||
 typeof p.sourceChanged!=="boolean"||typeof p.targetChanged!=="boolean"))return null;
 if(new Set(v.sources.map(s=>s.kind)).size!==v.sources.length||new Set(v.plans.map(p=>p.sourceKind)).size!==v.plans.length)return null;
 return v;
}
/** A plan never authorizes operating access, migration or publication. */
export function legacyPlanRequiresReview(plan:LegacyBusinessPlan){
 return plan.state==="planned";
}

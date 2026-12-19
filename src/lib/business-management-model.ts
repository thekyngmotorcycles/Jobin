import type {WorkspaceRole} from "./workspace-context.ts";
export type ManagedBusiness={id:string;name:string;handle:string;bio:string;city:string|null;region:string|null;industry:string|null;status:"draft"|"active";role:WorkspaceRole;state:"active";membership_revision:number;profile_revision:number};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const roles=["owner","admin","supervisor","sales","member"];
export function parseManagedBusiness(raw:unknown):ManagedBusiness|null{
 if(!raw||typeof raw!=="object"||Array.isArray(raw))return null;
 const r=raw as Record<string,unknown>;
 if(typeof r.id!=="string"||!uuid.test(r.id)||typeof r.name!=="string"||!r.name.trim()||typeof r.handle!=="string"||!/^[a-z][a-z0-9_]{2,29}$/.test(r.handle)||typeof r.bio!=="string"||
 ![r.city,r.region,r.industry].every(v=>v===null||typeof v==="string")||!roles.includes(String(r.role))||r.state!=="active"||
 (r.status!=="draft"&&r.status!=="active")||(r.status==="draft"&&r.role!=="owner"&&r.role!=="admin")||
 ![r.membership_revision,r.profile_revision].every(v=>typeof v==="number"&&Number.isSafeInteger(v)&&v>=1))return null;
 return r as ManagedBusiness;
}
export function businessManagementActions(business:ManagedBusiness){
 return {edit:business.role==="owner"||business.role==="admin",select:business.status==="active",requestPublication:business.status==="draft"&&business.role==="owner"};
}

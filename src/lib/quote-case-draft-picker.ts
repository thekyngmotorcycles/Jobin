import {parseServiceCase,caseRole,type ServiceCase} from "./service-case.ts";
import type {MessageScope} from "./session-continuity.ts";
export type CaseDraftSummary={id:string;revision:number;updatedAt:string;binding:"unbound"|"case"};
export type CaseDraftPage={items:CaseDraftSummary[];nextCursor:string|null};
export interface CaseDraftPickerRepository{
 list(caseRecord:ServiceCase,cursor:string|null,limit:number):Promise<CaseDraftPage>;
}
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
/** Server authorizes eligible drafts. Client checks continuity and exact case
 * projection; no client-selected owner, draft contents, caches or writes. */
export function createCaseDraftPickerRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,transport:{list(caseId:string,after:string|null,limit:number):Promise<unknown>}):CaseDraftPickerRepository{
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid draft picker scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 return {async list(caseRecord,cursor,limit){
  const c=parseServiceCase(caseRecord);
  if(!c||caseRole(c,captured.owner)!=="recipient"||!["review","sent","accepted","rejected","expired"].includes(c.status)
  ||(cursor!==null&&!uuid(cursor))||!Number.isSafeInteger(limit)||limit<1||limit>50)throw Error("Draft picker unavailable");
  const after=cursor===null?null:cursor.toLowerCase();
  await verify(captured);let raw:unknown;
  try{raw=await transport.list(c.id,after,limit);}catch(error){await verify(captured);throw error;}
  await verify(captured);
  if(!Array.isArray(raw)||raw.length>limit)throw Error("Invalid draft picker response");
  const items:CaseDraftSummary[]=[];let previous=after;
  for(const row of raw){
   if(!record(row)||row.caseId!==c.id||!uuid(row.id)||typeof row.revision!=="number"||!Number.isSafeInteger(row.revision)||row.revision<1
   ||typeof row.updatedAt!=="string"||!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(row.updatedAt)||!Number.isFinite(Date.parse(row.updatedAt))
   ||(row.binding!=="unbound"&&row.binding!=="case"))throw Error("Invalid draft picker response");
   const id=row.id.toLowerCase();
   if(previous!==null&&id<=previous)throw Error("Invalid draft picker response");
   items.push({id,revision:row.revision,updatedAt:row.updatedAt,binding:row.binding});previous=id;
  }
  return {items,nextCursor:items.length===limit?previous:null};
 }};
}

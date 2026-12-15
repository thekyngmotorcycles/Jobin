export type DraftListRow={id:string;revision:number;updatedAt:string};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const id=(s:unknown):s is string=>typeof s==="string"&&uuid.test(s)&&s!=="00000000-0000-0000-0000-000000000000";
export const draftListCursor=(cursor:string|null)=>cursor===null||id(cursor);
export function parseDraftList(value:unknown,cursor:string|null,limit:number){
 if(!draftListCursor(cursor)||!Number.isSafeInteger(limit)||limit<1||limit>50||!Array.isArray(value)||value.length>limit)
  throw Error("Lista de borradores no válida.");
 let previous=cursor?.toLowerCase()??"";
 const items:DraftListRow[]=value.map(row=>{
  if(!row||!id(row.id)||row.id.toLowerCase()<=previous||!Number.isSafeInteger(row.revision)||row.revision<1||
   typeof row.updatedAt!=="string"||!Number.isFinite(Date.parse(row.updatedAt)))throw Error("Lista de borradores no válida.");
  previous=row.id.toLowerCase();
  return {id:previous,revision:row.revision,updatedAt:row.updatedAt};
 });
 return {items,nextCursor:items.length===limit?previous:null};
}

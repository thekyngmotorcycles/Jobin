import {parseQuoteVersionSummary,parseQuoteVersion,type QuoteVersionHistoryRepository,type QuoteVersionSummary} from "./quote-version.ts";
import type {MessageScope} from "./session-continuity.ts";
type Transport={
 list(caseId:string,beforeVersion:number|null,limit:number):Promise<unknown>;
 read(caseId:string,versionId:string):Promise<unknown>;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const invalid=()=>Error("Invalid quote history response");
/** Read-only adapter. Server verifies both participants; no client owner parameter,
 * background reads, retries, persistent cache or write operation.
 */
export function createQuoteVersionHistoryRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,transport:Transport):QuoteVersionHistoryRepository{
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid quote history scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function run<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);let result:T;
  try{result=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);return result;
 }
 return {
  async list(caseId,cursor,limit){
   if(!uuid(caseId)||!Number.isSafeInteger(limit)||limit<1||limit>50||(cursor!==null&&(!Number.isSafeInteger(cursor)||cursor<1)))throw Error("Invalid quote history page");
   const target=caseId.toLowerCase(),raw=await run(()=>transport.list(target,cursor,limit));
   if(!Array.isArray(raw)||raw.length>limit)throw invalid();
   const items:QuoteVersionSummary[]=[],ids=new Set<string>();let previous=cursor;
   for(const value of raw){
    const row=parseQuoteVersionSummary(value);
    if(!row||row.caseId!==target||ids.has(row.id)||(previous!==null&&row.version>=previous))throw invalid();
    ids.add(row.id);items.push(row);previous=row.version;
   }
   return {items,nextCursor:items.length===limit&&previous!==1?previous:null};
  },
  async read(caseId,versionId){
   if(!uuid(caseId)||!uuid(versionId))throw Error("Invalid quote history reference");
   const target=caseId.toLowerCase(),version=versionId.toLowerCase(),raw=await run(()=>transport.read(target,version));
   if(raw===null)return null;
   const result=parseQuoteVersion(raw);
   if(!result||result.caseId!==target||result.id!==version)throw invalid();
   return result;
  }
 };
}

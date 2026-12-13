import {parseQuoteDraft,parseSaveQuoteDraft,type QuoteDraftRepository,type SaveQuoteDraft,type StoredQuoteDraft} from "./quote-draft.ts";
import type {MessageScope} from "./session-continuity.ts";

type DraftTransport={
 read(id:string):Promise<unknown>;
 save(command:SaveQuoteDraft):Promise<unknown>;
};
type VerifyScope=(expected:Readonly<MessageScope>)=>Promise<void>;
const isId=(value:unknown):value is string=>typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)&&value!=="00000000-0000-0000-0000-000000000000";

export function parseStoredQuoteDraft(value:unknown):StoredQuoteDraft|null{
 if(typeof value!=="object"||value===null||Array.isArray(value))return null;
 const row=value as Record<string,unknown>;
 if(!isId(row.id)||typeof row.revision!=="number"||!Number.isSafeInteger(row.revision)||row.revision<1)return null;
 const draft=parseQuoteDraft(row.draft);
 return draft?{id:row.id.toLowerCase(),revision:row.revision,draft}:null;
}

/** Transport must be bound to the captured credential and authorize every operation
 * on the server. A session check is only a continuity guard, never a permission.
 * This module has no live transport, cache, subscriptions, or automatic retries.
 */
export function createQuoteDraftRepository(
 scope:Readonly<MessageScope>,verify:VerifyScope,transport:DraftTransport
):QuoteDraftRepository{
 if(!scope.owner||!scope.session)throw Error("Invalid draft scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function run<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);
  let result:T;
  try{result=await action();}
  catch(error){await verify(captured);throw error;}
  await verify(captured);
  return result;
 }
 return {
  async read(id){
   if(!isId(id))throw Error("Invalid draft ID");
   const target=id.toLowerCase();
   const value=await run(()=>transport.read(target));
   if(value===null)return null;
   const stored=parseStoredQuoteDraft(value);
   if(!stored||stored.id!==target)throw Error("Invalid draft response");
   return stored;
  },
  async save(command){
   const clean=parseSaveQuoteDraft(command);
   if(!clean)throw Error("Invalid draft command");
   const expectedDraft=JSON.stringify(clean.draft);
   const expectedRevision=clean.kind==="create"?1:clean.expectedRevision+1;
   const expectedId=clean.kind==="update"?clean.id:null;
   const value=await run(()=>transport.save(clean));
   const stored=parseStoredQuoteDraft(value);
   if(!stored||stored.revision!==expectedRevision||(expectedId!==null&&stored.id!==expectedId)
    ||JSON.stringify(stored.draft)!==expectedDraft)throw Error("Invalid saved draft response");
   return stored;
  }
 };
}

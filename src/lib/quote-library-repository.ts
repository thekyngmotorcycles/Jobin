import {parsePrivateCatalog,parsePrivateTemplate,parseLibrarySettings,type CatalogModuleSummary,type LibraryWrite,type LibraryDelete,type WritablePrivateQuoteLibraryRepository,type VersionedLibraryItem,type LibraryPage} from "./quote-library.ts";
import type {CatalogModule} from "./adaptive-catalog.ts";
import type {QuoteTemplate} from "./quote-templates.ts";
import type {MessageScope} from "./session-continuity.ts";
type Kind=LibraryWrite["kind"];
type Transport={
 read(kind:Kind,item:string):Promise<unknown>;
 list(kind:"module"|"template",cursor:string|null,limit:number):Promise<unknown>;
 save(command:LibraryWrite):Promise<unknown>;
 remove(command:LibraryDelete):Promise<unknown>;
};
const obj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const int=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v);
const validModuleId=(id:unknown):id is number=>int(id)&&id>0;
const templateId=(id:unknown):id is string=>typeof id==="string"&&id.trim().length>0&&id.length<=80;
const moduleKey=(id:unknown):id is string=>typeof id==="string"&&validModuleId(Number(id))&&String(Number(id))===id;
const operation=(id:unknown):id is string=>typeof id==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)&&id!=="00000000-0000-0000-0000-000000000000";
const keyValid=(kind:Kind,key:unknown)=>kind==="settings"?key==="settings":kind==="module"?moduleKey(key):kind==="template"?templateId(key):false;
function module(value:unknown):CatalogModule|null{
 return parsePrivateCatalog({enabled:true,rules:"",modules:[value]})?.modules[0]??null;
}
function versioned<T>(raw:unknown,parse:(v:unknown)=>T|null):VersionedLibraryItem<T>{
 if(!obj(raw)||!int(raw.revision)||raw.revision<1)throw Error("Invalid library response");
 const value=parse(raw.value);
 if(!value)throw Error("Invalid library response");
 return {revision:raw.revision,value};
}
function summary(raw:unknown):CatalogModuleSummary|null{
 if(!obj(raw)||!int(raw.revision)||raw.revision<1||!int(raw.entryCount)||raw.entryCount<0||raw.entryCount>40)return null;
 const m=module({...raw,entries:[]});if(!m)return null;
 const {entries:_,...metadata}=m;
 return {...metadata,entryCount:raw.entryCount,revision:raw.revision};
}
function templateSummary(raw:unknown):Pick<QuoteTemplate,"id"|"name">|null{
 return obj(raw)&&templateId(raw.id)&&typeof raw.name==="string"&&raw.name.trim()&&raw.name.length<=64?{id:raw.id,name:raw.name.trim()}:null;
}
// JSONB may return object keys in a different order. Compare recursively, not raw JSON order.
function stable(v:unknown):string{
 if(Array.isArray(v))return "["+v.map(stable).join(",")+"]";
 if(obj(v))return "{"+Object.keys(v).sort().map(k=>JSON.stringify(k)+":"+stable(v[k])).join(",")+"}";
 return JSON.stringify(v)??"null";
}
function parseWrite(input:LibraryWrite):LibraryWrite{
 if(!obj(input)||!keyValid(input.kind,input.item)||!operation(input.operationId)||!int(input.expectedRevision)||input.expectedRevision<0||input.expectedRevision>=Number.MAX_SAFE_INTEGER)throw Error("Invalid library command");
 const common={expectedRevision:input.expectedRevision,operationId:input.operationId.toLowerCase()};
 if(input.kind==="settings"){
  const value=parseLibrarySettings(input.value);if(!value)throw Error("Invalid library command");
  return {...common,kind:"settings",item:"settings",value};
 }
 if(input.kind==="module"){
  const value=module(input.value);if(!value||String(value.id)!==input.item)throw Error("Invalid library command");
  return {...common,kind:"module",item:input.item,value};
 }
 const value=parsePrivateTemplate(input.value);if(!value||value.id!==input.item)throw Error("Invalid library command");
 return {...common,kind:"template",item:input.item,value};
}
/** Captured transport is only a boundary. Server remains the authority; never send owner IDs.
 * No automatic reads, persistent cache, subscriptions or retries.
 */
export function createPrivateQuoteLibraryRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,transport:Transport):WritablePrivateQuoteLibraryRepository{
 if(!scope.owner||!scope.session)throw Error("Invalid library scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 async function run<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);let result:T;
  try{result=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);return result;
 }
 async function read<T>(kind:Kind,key:string,parse:(v:unknown)=>T|null):Promise<VersionedLibraryItem<T>|null>{
  if(!keyValid(kind,key))throw Error("Invalid library key");
  const raw=await run(()=>transport.read(kind,key));
  return raw===null?null:versioned(raw,parse);
 }
 async function page<T>(kind:"module"|"template",cursor:string|null,limit:number,parse:(v:unknown)=>T|null,key:(v:T)=>string):Promise<LibraryPage<T>>{
  if(!int(limit)||limit<1||limit>32||(cursor!==null&&!keyValid(kind,cursor)))throw Error("Invalid library page");
  const raw=await run(()=>transport.list(kind,cursor,limit));
  if(!Array.isArray(raw)||raw.length>limit)throw Error("Invalid library page response");
  const items:T[]=[],keys=new Set<string>();
  for(const value of raw){
   const item=parse(value);
   if(!item||keys.has(key(item))||key(item)===cursor)throw Error("Invalid library page response");
   keys.add(key(item));items.push(item);
  }
  return {items,nextCursor:items.length===limit?key(items[items.length-1]):null};
 }
 return {
  async readSettings(){return (await read("settings","settings",parseLibrarySettings))??{revision:0,value:{enabled:false,rules:"",moduleOrder:[]}};},
  readModule(id){
   if(!validModuleId(id))return Promise.reject(Error("Invalid library key"));
   return read("module",String(id),v=>{const m=module(v);return m?.id===id?m:null;});
  },
  readTemplate(id){return read("template",id,v=>{const t=parsePrivateTemplate(v);return t?.id===id?t:null;});},
  listModules(cursor,limit){return page("module",cursor,limit,summary,v=>String(v.id));},
  listTemplates(cursor,limit){return page("template",cursor,limit,templateSummary,v=>v.id);},
  async save(input){
   const command=parseWrite(input),expected=stable(command.value);
   const raw=await run(()=>transport.save(command));
   const result=versioned<LibraryWrite["value"]>(raw,v=>command.kind==="settings"?parseLibrarySettings(v):command.kind==="module"?module(v):parsePrivateTemplate(v));
   if(result.revision!==command.expectedRevision+1||stable(result.value)!==expected)throw Error("Invalid library acknowledgement");
   return result;
  },
  async remove(input){
   if((input.kind!=="module"&&input.kind!=="template")||!keyValid(input.kind,input.item)||!int(input.expectedRevision)||input.expectedRevision<1||input.expectedRevision>=Number.MAX_SAFE_INTEGER||!operation(input.operationId))throw Error("Invalid library delete");
   const clean:LibraryDelete={kind:input.kind,item:input.item,expectedRevision:input.expectedRevision,operationId:input.operationId.toLowerCase()};
   const raw=await run(()=>transport.remove(clean));if(typeof raw!=="boolean")throw Error("Invalid library delete response");return raw;
  }
 };
}

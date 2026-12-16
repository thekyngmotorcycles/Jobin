import {caseRole,parseServiceCase,parseCreateServiceRequest,parseRequestTransition,parseCaseSummary,type ServiceCase,type CaseSummary,type CaseRole,type CreateServiceRequest,type RequestTransition,type ServiceCaseRepository} from "./service-case.ts";
import {REQUEST_FILTERS,requestFilterMatches,type RequestFilter} from "./quote-request-ui.ts";
import type {MessageScope} from "./session-continuity.ts";
type Transport={
 create(command:CreateServiceRequest):Promise<unknown>;
 read(id:string):Promise<unknown>;
 list(filter:RequestFilter,cursor:string|null,limit:number,role?:CaseRole):Promise<unknown>;
 transition(command:RequestTransition):Promise<unknown>;
};
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const invalid=()=>Error("Invalid service case response");
/** Transport must be bound to verified credentials. This adapter does not establish
 * permissions; the server must enforce participants, eligibility, block and session.
 * No persistent state, background reads, auto-submissions or retries.
 */
export function createServiceCaseRepository(scope:Readonly<MessageScope>,verify:(scope:Readonly<MessageScope>)=>Promise<void>,transport:Transport):ServiceCaseRepository{
 if(!uuid(scope.owner)||!scope.session)throw Error("Invalid case scope");
 const captured=Object.freeze({owner:scope.owner,session:scope.session});
 const actor=scope.owner.toLowerCase();
 async function run<T>(action:()=>Promise<T>):Promise<T>{
  await verify(captured);
  let result:T;
  try{result=await action();}catch(error){await verify(captured);throw error;}
  await verify(captured);
  return result;
 }
 function ownCase(raw:unknown,id?:string):ServiceCase{
  const c=parseServiceCase(raw);
  if(!c||!caseRole(c,actor)||(id!==undefined&&c.id!==id))throw invalid();
  return c;
 }
 return {
  async create(input){
   const command=parseCreateServiceRequest(input);
   if(!command||command.request.recipientId===actor||!["panel","inbox"].includes(command.request.source))throw Error("Invalid or unavailable case request");
   // Snapshot before dispatch; the transport may not mutate the acknowledgement expectation.
   const expected=JSON.stringify(command.request);
   const raw=await run(()=>transport.create(command));
   const c=ownCase(raw);
   if(c.requesterId!==actor||c.revision!==1||c.status!=="new"||JSON.stringify(c.request)!==expected)throw invalid();
   return c;
  },
  async read(id){
   if(!uuid(id))throw Error("Invalid case ID");
   const target=id.toLowerCase();
   const raw=await run(()=>transport.read(target));
   return raw===null?null:ownCase(raw,target);
  },
  async list(filter,cursor,limit,role){
   if((role!==undefined&&role!=="requester"&&role!=="recipient")||!REQUEST_FILTERS.includes(filter)||!Number.isSafeInteger(limit)||limit<1||limit>50||(cursor!==null&&!uuid(cursor)))throw Error("Invalid case page");
   const after=cursor===null?null:cursor.toLowerCase();
   const raw=await run(()=>role===undefined?transport.list(filter,after,limit):transport.list(filter,after,limit,role));
   if(!Array.isArray(raw)||raw.length>limit)throw invalid();
   const items:CaseSummary[]=[];
   let previous=after;
   for(const value of raw){
    const row=parseCaseSummary(value);
    if(!row||(role!==undefined&&row.role!==role)||row.counterpartyId===actor||!requestFilterMatches(row.status,filter)||(previous!==null&&row.id<=previous))throw invalid();
    items.push(row);previous=row.id;
   }
   return {items,nextCursor:items.length===limit?previous:null};
  },
  async transition(input){
   const command=parseRequestTransition(input);
   // No state-only response to an information request until a real message is linked.
   if(!command||command.action==="provide_information")throw Error("Invalid or unavailable case action");
   const id=command.caseId,expected=command.expectedRevision+1,action=command.action;
   const raw=await run(()=>transport.transition(command));
   const c=ownCase(raw,id);
   const role=caseRole(c,actor);
   const correct=action==="cancel"?role==="requester"&&c.status==="cancelled":role==="recipient"&&c.status===(action==="begin_review"?"review":"information");
   if(c.revision!==expected||!correct)throw invalid();
   return c;
  }
 };
}

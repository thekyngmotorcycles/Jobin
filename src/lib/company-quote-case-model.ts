import {sameWorkspaceContext,type WorkspaceContext} from "./workspace-context.ts";
import {parseCaseSummary,parseServiceCase,parseRequestTransition,type RequestTransition} from "./service-case.ts";
import {REQUEST_FILTERS,requestFilterMatches,type RequestFilter} from "./quote-request-ui.ts";
export function captureCompanyQuoteScope(context:WorkspaceContext){
 if(context.space.kind!=="shared"||!context.identity.owner||!context.identity.session||!context.space.id)throw Error("Selecciona una empresa autorizada.");
 return Object.freeze({identity:Object.freeze({...context.identity}),space:Object.freeze({kind:"shared" as const,id:context.space.id})});
}
export function companyQuoteResponseStillCurrent(captured:WorkspaceContext,current:WorkspaceContext){
 if(!sameWorkspaceContext(captured,current))throw Error("El contexto empresarial cambió.");
}
export function decodeCompanyQuoteCase(raw:unknown,company:string,id:string,actor:string){
 const result=parseServiceCase(raw);
 if(!result||result.id!==id||result.request.recipientId!==company||result.requesterId===actor)throw Error("Expediente empresarial no válido.");
 return result;
}
export function decodeCompanyQuotePage(raw:unknown,after:string|null,limit:number,filter:RequestFilter,actor:string){
 if(!REQUEST_FILTERS.includes(filter)||!Array.isArray(raw)||raw.length>limit)throw Error("Bandeja empresarial no válida.");
 let previous=after;
 const items=raw.map(value=>{
  const row=parseCaseSummary(value);
  if(!row||row.role!=="recipient"||row.counterpartyId===actor||!requestFilterMatches(row.status,filter)||(previous!==null&&row.id<=previous))throw Error("Bandeja empresarial no válida.");
  previous=row.id;return row;
 });
 return {items,nextCursor:items.length===limit?previous:null};
}
export function parseCompanyQuoteTransition(value:RequestTransition){
 const c=parseRequestTransition(value);
 if(!c||(c.action!=="begin_review"&&c.action!=="request_information"))throw Error("Acción empresarial no disponible.");
 return c;
}

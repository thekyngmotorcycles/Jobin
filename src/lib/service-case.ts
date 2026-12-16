import {requestKind,REQUEST_STATUS,type RequestKind,type QuoteSource,requestFilterMatches,type RequestFilter} from "./quote-request-ui.ts";

export type ServiceRequestStatus=keyof typeof REQUEST_STATUS;
/** F03 private request. The server must derive the requester and verify recipient eligibility. */
export type ServiceRequestInput={recipientId:string;kind:RequestKind;source:QuoteSource;description:string;area:string;availability:string};
export type CreateServiceRequest={operationId:string;request:ServiceRequestInput};
export type ServiceCase={id:string;revision:number;requesterId:string;request:ServiceRequestInput;status:ServiceRequestStatus;createdAt:string;updatedAt:string};
export type CaseRole="requester"|"recipient";
export type CaseSummary=Pick<ServiceCase,"id"|"revision"|"status"|"createdAt"|"updatedAt">&{kind:RequestKind;role:CaseRole;counterpartyId:string};
export type RequestTransition={caseId:string;expectedRevision:number;operationId:string;action:"request_information"|"provide_information"|"begin_review"|"cancel"};
const record=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const text=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const revision=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const time=(v:unknown):v is string=>typeof v==="string"&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(v)&&Number.isFinite(Date.parse(v));
const sources:readonly QuoteSource[]=["panel","inbox","live","message"];
export function parseServiceRequestInput(v:unknown):ServiceRequestInput|null{
 if(!record(v)||!uuid(v.recipientId)||!requestKind(v.kind)||typeof v.source!=="string"||!sources.includes(v.source as QuoteSource)
 ||!text(v.description,1000)||!v.description.trim()||!text(v.area,100)||!text(v.availability,100))return null;
 return {recipientId:v.recipientId.toLowerCase(),kind:v.kind as RequestKind,source:v.source as QuoteSource,description:v.description.trim(),area:v.area.trim(),availability:v.availability.trim()};
}
export function parseCreateServiceRequest(v:unknown):CreateServiceRequest|null{
 if(!record(v)||!uuid(v.operationId))return null;
 const request=parseServiceRequestInput(v.request);
 return request?{operationId:v.operationId.toLowerCase(),request}:null;
}
/** UI identity and source labels are not authorization. Eligibility, blocking, membership and
 * actual contextual origin must be checked by server before any real request is accepted.
 */
export function parseServiceCase(v:unknown):ServiceCase|null{
 if(!record(v)||!uuid(v.id)||!revision(v.revision)||!uuid(v.requesterId)||typeof v.status!=="string"||!Object.prototype.hasOwnProperty.call(REQUEST_STATUS,v.status)||!time(v.createdAt)||!time(v.updatedAt)||Date.parse(v.updatedAt)<Date.parse(v.createdAt))return null;
 const request=parseServiceRequestInput(v.request),requesterId=v.requesterId.toLowerCase();
 if(!request||request.recipientId===requesterId)return null;
 return {id:v.id.toLowerCase(),revision:v.revision,requesterId,request,status:v.status as ServiceRequestStatus,createdAt:v.createdAt,updatedAt:v.updatedAt};
}
export function caseRole(caseRecord:ServiceCase,actorId:string):CaseRole|null{
 if(!uuid(actorId))return null;
 const actor=actorId.toLowerCase();
 return actor===caseRecord.requesterId?"requester":actor===caseRecord.request.recipientId?"recipient":null;
}
export function summarizeCase(caseRecord:ServiceCase,actorId:string):CaseSummary|null{
 const role=caseRole(caseRecord,actorId);
 if(!role)return null;
 return {id:caseRecord.id,revision:caseRecord.revision,status:caseRecord.status,createdAt:caseRecord.createdAt,updatedAt:caseRecord.updatedAt,kind:caseRecord.request.kind,role,counterpartyId:role==="requester"?caseRecord.request.recipientId:caseRecord.requesterId};
}
export function parseRequestTransition(v:unknown):RequestTransition|null{
 if(!record(v)||!uuid(v.caseId)||!uuid(v.operationId)||!revision(v.expectedRevision)||v.expectedRevision>=Number.MAX_SAFE_INTEGER||typeof v.action!=="string"||!["request_information","provide_information","begin_review","cancel"].includes(v.action))return null;
 return {caseId:v.caseId.toLowerCase(),operationId:v.operationId.toLowerCase(),expectedRevision:v.expectedRevision,action:v.action as RequestTransition["action"]};
}
/** F03 transitions only. Sending, accepting, rejecting and expiry require F04.
 * A cancellation does not create a charge, contract, or financial commitment.
 * This pure function is not an authorization gate or a database write.
 */
export function nextServiceCaseStatus(current:ServiceRequestStatus,role:CaseRole,action:RequestTransition["action"]):ServiceRequestStatus|null{
 if(role!=="requester"&&role!=="recipient")return null;
 if(!["new","information","review"].includes(current))return null;
 if(action==="cancel")return role==="requester"?"cancelled":null;
 if(action==="request_information"&&role==="recipient"&&(current==="new"||current==="review"))return "information";
 if(action==="provide_information"&&role==="requester"&&current==="information")return "review";
 if(action==="begin_review"&&role==="recipient"&&current==="new")return "review";
 return null;
}
export function filterServiceCases(rows:readonly CaseSummary[],filter:RequestFilter):CaseSummary[]{
 return rows.filter(row=>requestFilterMatches(row.status,filter));
}
export type ServiceCasePage={items:CaseSummary[];nextCursor:string|null};
/** Both Panel and Messages consume this one repository, never a duplicated case store.
 * Server owns IDs, role, participants, status, history and revision. No owner argument.
 * Bound session transport, no automatic submission, no real conversation/file access yet.
 */
export interface ServiceCaseRepository{
 create(command:CreateServiceRequest):Promise<ServiceCase>;
 list(filter:RequestFilter,cursor:string|null,limit:number,role?:CaseRole):Promise<ServiceCasePage>;
 read(id:string):Promise<ServiceCase|null>;
 transition(command:RequestTransition):Promise<ServiceCase>;
}

/** Parse the minimal list projection independently of full private case details. */
export function parseCaseSummary(v:unknown):CaseSummary|null{
 if(!record(v)||!uuid(v.id)||!revision(v.revision)||!uuid(v.counterpartyId)
 ||(v.role!=="requester"&&v.role!=="recipient")||!requestKind(v.kind)
 ||typeof v.status!=="string"||!Object.prototype.hasOwnProperty.call(REQUEST_STATUS,v.status)
 ||!time(v.createdAt)||!time(v.updatedAt)||Date.parse(v.updatedAt)<Date.parse(v.createdAt))return null;
 return {id:v.id.toLowerCase(),revision:v.revision,status:v.status as ServiceRequestStatus,createdAt:v.createdAt,updatedAt:v.updatedAt,
 kind:v.kind as RequestKind,role:v.role,counterpartyId:v.counterpartyId.toLowerCase()};
}

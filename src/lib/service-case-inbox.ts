import type {CaseRole,CaseSummary,ServiceCasePage,ServiceCaseRepository} from "./service-case.ts";
import {requestFilterMatches,type RequestFilter} from "./quote-request-ui.ts";
export const SERVICE_CASE_PAGE_SIZE=20;
/** Server returns a bounded, ordered projection. No per-row detail queries. */
export async function loadServiceCasePage(repository:ServiceCaseRepository,filter:RequestFilter,cursor:string|null,role?:CaseRole):Promise<ServiceCasePage>{
 return role===undefined?repository.list(filter,cursor,SERVICE_CASE_PAGE_SIZE):repository.list(filter,cursor,SERVICE_CASE_PAGE_SIZE,role);
}
/** Merge by stable case ID. Never mix filters or replace a newer acknowledged revision. */
export function mergeServiceCasePage(previous:readonly CaseSummary[],incoming:readonly CaseSummary[],filter:RequestFilter):CaseSummary[]{
 const rows=new Map<string,CaseSummary>();
 for(const row of [...previous,...incoming]){
  const old=rows.get(row.id);
  if(!old||row.revision>=old.revision)rows.set(row.id,row);
 }
 return [...rows.values()].filter(row=>requestFilterMatches(row.status,filter));
}

import {parseCaseSummary,type CaseSummary} from "./service-case.ts";
export const CLIENT_QUOTE_RECENT_LIMIT=5;
export type ClientQuoteOverview={requested:number;quoted:number;pending:number;accepted:number;rejected:number;recent:CaseSummary[]};
export function parseClientQuoteOverview(raw:unknown,owner:string):ClientQuoteOverview{
 if(typeof raw!=="object"||raw===null||Array.isArray(raw))throw Error("Resumen no válido.");
 const data=raw as Record<string,unknown>;
 const count=(key:string)=>{const value=data[key];if(typeof value!=="number"||!Number.isSafeInteger(value)||value<0)throw Error("Resumen no válido.");return value;};
 const requested=count("requested"),quoted=count("quoted"),pending=count("pending"),accepted=count("accepted"),rejected=count("rejected");
 if(quoted>requested||pending+accepted+rejected>requested||accepted+rejected>quoted||!Array.isArray(data.recent)||data.recent.length>CLIENT_QUOTE_RECENT_LIMIT||data.recent.length>quoted)throw Error("Resumen no válido.");
 const recent:CaseSummary[]=[];
 const ids=new Set<string>();
 for(const item of data.recent){
  const row=parseCaseSummary(item);
  if(!row||row.role!=="requester"||row.counterpartyId===owner.toLowerCase()||ids.has(row.id))throw Error("Resumen no válido.");
  ids.add(row.id);recent.push(row);
 }
 return {requested,quoted,pending,accepted,rejected,recent};
}

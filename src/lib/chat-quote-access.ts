import {caseRole,type CaseSummary,type ServiceCase,type ServiceCaseRepository} from "./service-case.ts";
import {loadServiceCasePage} from "./service-case-inbox.ts";

/** Show the verified pair's cases, not a guessed association to a chat message.
 * Keep the source cursor even if this page has no cases for the contact. */
export async function loadChatQuotePage(repository:ServiceCaseRepository,peer:string,cursor:string|null){
 const page=await loadServiceCasePage(repository,"all",cursor);
 return {...page,items:page.items.filter(item=>item.counterpartyId===peer)};
}

export function isChatQuoteCase(value:ServiceCase|null,selected:CaseSummary,owner:string,peer:string):value is ServiceCase {
 if(!value||value.id!==selected.id||selected.counterpartyId!==peer||caseRole(value,owner)!==selected.role)return false;
 return (selected.role==="requester"?value.request.recipientId:value.requesterId)===peer;
}

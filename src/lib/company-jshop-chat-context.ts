import type {WorkspaceContext} from "./workspace-context.ts";
import type {MessageScope} from "./session-continuity.ts";
export type CompanyShopChatContext={identity:Readonly<MessageScope>;company:string;side:"buyer"|"seller"};
const validId=(id:string)=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id);
export function companyShopBuyerContext(identity:MessageScope,company:string):CompanyShopChatContext{
 if(!identity.owner||!identity.session||!validId(company)||identity.owner===company)throw Error("Conversación empresarial no disponible.");
 return Object.freeze({identity:Object.freeze({...identity}),company,side:"buyer" as const});
}
export function companyShopSellerContext(context:WorkspaceContext):CompanyShopChatContext{
 if(context.space.kind!=="shared"||!context.identity.owner||!context.identity.session||!validId(context.space.id))throw Error("Selecciona una empresa autorizada.");
 return Object.freeze({identity:Object.freeze({...context.identity}),company:context.space.id,side:"seller" as const});
}
/** Capture scope and company before awaiting a network operation. */
export function captureCompanyShopChat(context:CompanyShopChatContext):CompanyShopChatContext{
 if(context.side!=="buyer"&&context.side!=="seller")throw Error("Conversación empresarial no disponible.");
 const copy=companyShopBuyerContext({...context.identity},context.company);
 return Object.freeze({...copy,side:context.side});
}

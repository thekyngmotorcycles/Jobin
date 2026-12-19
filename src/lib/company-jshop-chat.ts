import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope} from "./message-session";
import {captureCompanyShopChat,type CompanyShopChatContext} from "./company-jshop-chat-context";
export type CompanyShopThread={id:string;listing_id:string|null;buyer_id:string;seller_id:string;listing_title:string;listing_price:number;listing_currency:string;created_at:string;company_name:string;buyer_name:string;is_spam:boolean;last_message:string|null;last_message_at:string|null};
export type CompanyShopMessage={id:string;sender_id:string;recipient_id:string;body:string;created_at:string};
async function rpc<T>(context:CompanyShopChatContext,name:string,args:Record<string,unknown>,includeSide=true):Promise<T>{
 const captured=captureCompanyShopChat(context),scope=await captureMessageScope({...captured.identity});
 const {data,error}=await (requireSupabase() as any).rpc(name,{...args,p_company:captured.company,...(includeSide?{p_side:captured.side}:{})});
 await assertMessageScope(scope);
 if(error)throw Error(error.message);
 return data as T;
}
export async function openCompanyShopThread(context:CompanyShopChatContext,listing:string){
 if(context.side!=="buyer")throw Error("Solo el comprador inicia la conversación.");
 const result=await rpc<string>(context,"jobin_company_jshop_open",{p_listing:listing},false);
 if(typeof result!=="string"||!result)throw Error("No se pudo confirmar la conversación.");
 return result;
}
export async function loadCompanyShopInbox(context:CompanyShopChatContext,after:string|null=null){
 const captured=captureCompanyShopChat(context);
 const page=await rpc<{items:CompanyShopThread[];nextCursor:string|null}>(captured,"jobin_company_jshop_inbox",{p_after:after,p_limit:50});
 if(!page||!Array.isArray(page.items)||page.items.some(r=>!r||r.seller_id!==captured.company||(captured.side==="buyer"&&r.buyer_id!==captured.identity.owner))||!(page.nextCursor===null||typeof page.nextCursor==="string"))throw Error("Bandeja empresarial no válida.");
 return page;
}
export async function loadCompanyShopMessages(context:CompanyShopChatContext,thread:string,before:string|null=null){
 const captured=captureCompanyShopChat(context);
 const page=await rpc<{threadId:string;companyId:string;items:CompanyShopMessage[];nextCursor:string|null}>(captured,"jobin_company_jshop_messages",{p_thread:thread,p_before:before,p_limit:50});
 if(!page||page.threadId!==thread||page.companyId!==captured.company||!Array.isArray(page.items)||!(page.nextCursor===null||typeof page.nextCursor==="string"))throw Error("Conversación empresarial no válida.");
 return page;
}
export async function sendCompanyShopMessage(context:CompanyShopChatContext,thread:string,id:string,body:string){
 const result=await rpc<string>(context,"jobin_company_jshop_send",{p_thread:thread,p_id:id,p_body:body.trim()});
 if(result!==id)throw Error("No se pudo confirmar el mensaje.");
 return result;
}
export function markCompanyShopSpam(context:CompanyShopChatContext,thread:string,spam:boolean){
 return rpc<void>(context,"jobin_company_jshop_spam",{p_thread:thread,p_spam:spam});
}

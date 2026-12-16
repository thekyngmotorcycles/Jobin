import {captureMessageScope,assertMessageScope,readScopedMessageCredential,type MessageScope} from "./message-session";
import {backendConfig} from "./backend-config";
import {allowHostedJQuote,checkHostedJQuote} from "./jquote-hosted-access";
import {createScopedRpcClient} from "./supabase";
import {allowLocalJQuote,newJQuoteOperationId} from "./jquote-local-config";
import {createJQuoteRpcTransport} from "./jquote-rpc-transport";
import {draftListCursor,parseDraftList} from "./jquote-draft-list";
import {createJQuoteWorkspace} from "./jquote-workspace";
import {parseClientQuoteOverview} from "./jquote-client-overview";

export const localJQuoteEnabled=process.env.EXPO_PUBLIC_JOBEEN_SECURITY_PILOT!=="1"&&allowLocalJQuote(
 process.env.EXPO_PUBLIC_JOBIN_JQUOTE_F06_LOCAL,process.env.EXPO_PUBLIC_SUPABASE_URL
);

export const hostedJQuoteEnabled=process.env.EXPO_PUBLIC_JOBEEN_SECURITY_PILOT!=="1"&&allowHostedJQuote(
 process.env.EXPO_PUBLIC_JOBIN_JQUOTE_HOSTED,process.env.EXPO_PUBLIC_SUPABASE_URL||backendConfig.url
);

export async function loadLocalJQuoteWorkspace(expected?:MessageScope){
 if(!localJQuoteEnabled)throw Error("El transporte de presupuestos no está habilitado.");
 const scope=Object.freeze(await captureMessageScope(expected));
 return makeWorkspace(scope,createScopedRpcClient(()=>readScopedMessageCredential(scope)));
}

export async function loadHostedJQuoteWorkspace(session:string,signal:AbortSignal){
 if(!hostedJQuoteEnabled||signal.aborted)return null;
 try{
  const scope=Object.freeze(await captureMessageScope());
  if(scope.session!==session||signal.aborted)return null;
  const client=createScopedRpcClient(()=>readScopedMessageCredential(scope));
  const allowed=await checkHostedJQuote(
   ()=>client.rpc("jobin_jquote_available").abortSignal(signal).retry(false),
   ()=>assertMessageScope(scope),signal,
  );
  return allowed?makeWorkspace(scope,client):null;
 }catch{return null;}
}

function makeWorkspace(scope:Readonly<MessageScope>,client:ReturnType<typeof createScopedRpcClient>){
 async function receive(enabled?:boolean):Promise<boolean>{
  await assertMessageScope(scope);
  const result=await (enabled===undefined
   ?client.rpc("jobin_service_receiving_read"):client.rpc("jobin_service_receiving_set",{enabled})).retry(false);
  await assertMessageScope(scope);
  if(result.error||typeof result.data!=="boolean"||(enabled!==undefined&&result.data!==enabled))throw Error("No se pudo confirmar la recepción.");
  return result.data;
 }
 const transport=createJQuoteRpcTransport(scope,assertMessageScope,{scope,rpc:(name,args)=>client.rpc(name,args)});
 const workspace=createJQuoteWorkspace(scope,assertMessageScope,transport,newJQuoteOperationId);
 if(!workspace)throw Error("No se pudo abrir Presupuestos.");
 async function listDrafts(cursor:string|null){
  if(!draftListCursor(cursor))throw Error("Cursor de borradores no válido.");
  await assertMessageScope(scope);
  const {data,error}=await client.rpc("jobin_quote_draft_list",{after_id:cursor,page_size:20}).retry(false);
  await assertMessageScope(scope);
  if(error)throw Error("No se pudieron verificar los borradores.");
  return parseDraftList(data,cursor,20);
 }
 async function overview(){
  await assertMessageScope(scope);
  const {data,error}=await client.rpc("jobin_service_client_overview").retry(false);
  await assertMessageScope(scope);
  if(error)throw Error("No se pudo verificar el resumen.");
  return parseClientQuoteOverview(data,scope.owner);
 }
 return {scope,workspace,receive,listDrafts,overview};
}

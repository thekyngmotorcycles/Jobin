import {backendConfig} from "./backend-config";
import {allowLocalJQuote} from "./jquote-local-config";
import {allowHostedJQuote} from "./jquote-hosted-access";
import {captureMessageScope,assertMessageScope,readScopedMessageCredential,type MessageScope} from "./message-session";
import {createScopedRpcClient} from "./supabase";
import {createClientsRepository} from "./jclients";
// Independent feature flag and server allowlist. Reuse exact URL restrictions, never JQuote's flags.
export const clientsConfigured=process.env.EXPO_PUBLIC_JOBEEN_SECURITY_PILOT!=="1"&&(
 allowLocalJQuote(process.env.EXPO_PUBLIC_JOBIN_JCLIENTS_LOCAL,process.env.EXPO_PUBLIC_SUPABASE_URL)||
 allowHostedJQuote(process.env.EXPO_PUBLIC_JOBIN_JCLIENTS_HOSTED,process.env.EXPO_PUBLIC_SUPABASE_URL||backendConfig.url)
);
export async function loadClientsRepository(expected:MessageScope,onDenied:()=>void,signal:AbortSignal){
 if(!clientsConfigured||signal.aborted)return null;
 const scope=await captureMessageScope(expected);
 const client=createScopedRpcClient(async()=>{if(signal.aborted)throw Error("Acceso cancelado.");return readScopedMessageCredential(scope);});
 const repository=createClientsRepository(scope,assertMessageScope,(name,args)=>client.rpc(name,args).abortSignal(signal).retry(false),onDenied);
 return await repository.available()?repository:null;
}

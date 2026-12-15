import {assertMessageScope,captureMessageScope,type MessageScope} from "./message-session";
import type {Review} from "./jadmin-core";
import {requireSupabase} from "./supabase";

type Access = Record<Review,boolean> & {remaining:number};
type Client = ReturnType<typeof requireSupabase>;
type Preflight = (name:"jobin_jadmin_access")=>ReturnType<Client["rpc"]>;

export async function readJAdminAccess(expected?:MessageScope) {
 const scope=await captureMessageScope(expected);
 const db=requireSupabase();
 const rpc=db.rpc.bind(db) as unknown as Preflight;
 const start=Date.now();
 const {data,error}=await rpc("jobin_jadmin_access").retry(false);
 await assertMessageScope(scope);
 const result=data as Partial<Access>|null;
 if(error||!result||typeof result.identity!=="boolean"||typeof result.credentials!=="boolean"||
    typeof result.moderation!=="boolean"||typeof result.remaining!=="number"||
    !Number.isSafeInteger(result.remaining)||result.remaining<0||result.remaining>1800){
  throw Error("No se pudo comprobar la autorización administrativa.");
 }
 return {scope,identity:result.identity,credentials:result.credentials,moderation:result.moderation,
  expiresAt:start+result.remaining*1000};
}

export function eligible(access:Awaited<ReturnType<typeof readJAdminAccess>>,kind?:Review) {
 return kind ? access[kind] : access.identity||access.credentials||access.moderation;
}

// The Supabase client owns the session. No OTP, QR or factor secret in storage or navigation.
export async function listAdminFactors(scope:MessageScope){
 await assertMessageScope(scope);
 const {data,error}=await requireSupabase().auth.mfa.listFactors();
 await assertMessageScope(scope);
 if(error)throw Error("No se pudieron consultar tus factores.");
 if(!data.totp.length&&data.all.some(f=>f.status==="verified")){
  throw Error("Tu cuenta tiene otro método de verificación. Solicita ayuda para configurar el autenticador.");
 }
 return data.totp.map(({id,friendly_name})=>({id,name:friendly_name}));
}

export async function enrollAdminFactor(scope:MessageScope){
 await assertMessageScope(scope);
 const {data,error}=await requireSupabase().auth.mfa.enroll({factorType:"totp",issuer:"Jobin"});
 await assertMessageScope(scope);
 if(error||!data?.totp?.secret||!data.id)throw Error("No se pudo configurar el autenticador.");
 return {id:data.id,secret:data.totp.secret,uri:data.totp.uri};
}

export async function verifyAdminFactor(scope:MessageScope,factorId:string,code:string){
 if(!factorId||!/^\d{6}$/.test(code))throw Error("Introduce los seis dígitos del autenticador.");
 const mfa=requireSupabase().auth.mfa;
 await assertMessageScope(scope);
 const challenge=await mfa.challenge({factorId});
 await assertMessageScope(scope);
 if(challenge.error||!challenge.data?.id)throw Error("No se pudo iniciar la verificación.");
 const {error}=await mfa.verify({factorId,challengeId:challenge.data.id,code});
 await assertMessageScope(scope);
 if(error)throw Error("Código incorrecto o vencido. Prueba con un código nuevo.");
 // Supabase replaces the session on verification. The caller must reload server access.
}

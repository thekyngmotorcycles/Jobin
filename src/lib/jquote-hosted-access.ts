// Pin the project independently of env overrides. No generic Supabase domain,
// alternate port, credentials, path, query, or fragment is accepted.
const jobinOrigin="https://nwiimdmtddjquwxtjxmw.supabase.co";

export function allowHostedJQuote(mode:string|undefined,url:string|undefined){
 return mode==="1"&&(url===jobinOrigin||url===jobinOrigin+"/");
}

/** A credential-bound, one-shot capability. Only literal true can open JQuote. */
export async function checkHostedJQuote(
 read:()=>PromiseLike<{data:unknown;error:unknown}>,
 assertScope:()=>Promise<void>,signal:AbortSignal,
){
 try{
  await assertScope();
  if(signal.aborted)return false;
  const {data,error}=await read();
  if(error||data!==true||signal.aborted)return false;
  await assertScope();
  return !signal.aborted;
 }catch{return false;}
}

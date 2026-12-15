/** F06 is testable on the local Supabase stack; there is no hosted activation switch. */
export function allowLocalJQuote(mode:string|undefined,url:string|undefined){
 if(mode!=="1"||!url)return false;
 try{
  const target=new URL(url);
  return target.protocol==="http:"&&["localhost","127.0.0.1","[::1]","10.0.2.2"].includes(target.hostname)
   &&target.port==="54321"&&target.pathname==="/"&&!target.username&&!target.password&&!target.search&&!target.hash;
 }catch{return false;}
}

/** An idempotency key, not a credential. The database scopes it to the authenticated actor. */
export function newJQuoteOperationId(){
 const bytes=new Uint8Array(16);
 if(typeof globalThis.crypto?.getRandomValues==="function")globalThis.crypto.getRandomValues(bytes);
 else for(let i=0;i<bytes.length;i++)bytes[i]=Math.floor(Math.random()*256);
 bytes[6]=(bytes[6]&15)|64;bytes[8]=(bytes[8]&63)|128;
 const hex=Array.from(bytes,n=>n.toString(16).padStart(2,"0")).join("");
 return [hex.slice(0,8),hex.slice(8,12),hex.slice(12,16),hex.slice(16,20),hex.slice(20)].join("-");
}

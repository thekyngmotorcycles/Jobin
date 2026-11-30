/** Pure decoder. Cached data is never authoritative: the fresh manifest defines
 * exactly the current rows, visibility and versions. No persistence or contacts. */
export type DeltaRow={saver_id:string;target_id:string;card_side:"personal"|"business";available:boolean};
export type DeltaEntry<T extends DeltaRow>={key:string;version:string;row:T};
const keyPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}:(personal|business)$/i;
const versionPattern=/^[0-9a-f]{64}$/;
export function walletKnownVersions<T extends DeltaRow>(entries:readonly DeltaEntry<T>[]):Record<string,string>{
 return Object.fromEntries(entries.filter(e=>e.row.available===true).map(e=>[e.key,e.version]));
}
export function decodeWalletDelta<T extends DeltaRow>(owner:string,previous:readonly DeltaEntry<T>[],response:unknown):DeltaEntry<T>[]{
 if(!Array.isArray(response)||response.length>250)throw Error("Respuesta de Wallet no válida.");
 const known=new Map(previous.map(e=>[e.key,e])),seen=new Set<string>();
 return response.map(value=>{
  if(!value||typeof value!=="object"||typeof value.key!=="string"||!keyPattern.test(value.key)||seen.has(value.key)||
   typeof value.version!=="string"||!versionPattern.test(value.version)||typeof value.available!=="boolean")throw Error("Versión de Wallet no válida.");
  const key:string=value.key,version:string=value.version;
  seen.add(key);
  const old=known.get(key);
  const row:T=value.row??(value.available&&old?.version===version&&old.row.available===true?old.row:null);
  if(!row||row.saver_id!==owner||row.target_id+":"+row.card_side!==key||row.available!==value.available||
   (row.card_side!=="personal"&&row.card_side!=="business"))throw Error("No se pudo verificar la JCard.");
  // Hidden rows must arrive freshly masked, not via the previous snapshot.
  if(!value.available&&!value.row)throw Error("Permiso de Wallet no confirmado.");
  return {key,version,row};
 });
}

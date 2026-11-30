import AsyncStorage from "@react-native-async-storage/async-storage";
import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope,type MessageScope} from "./message-session";
import {serializePrivateWrite} from "./private-write-queue";
import {readOwnAppearanceMemory,rememberOwnAppearance,updateOwnAppearanceMemory,type OwnAppearancePair} from "./own-profile-memory";
import {getPremiumBackground,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";

/** Development gallery: all IDs selectable, no billing. Legacy local values remain owner-only. */
const prefix="jobin.jcard.appearance.dev.v1.";
export type AppearanceSide="personal"|"business";
const key=(owner:string,side:AppearanceSide)=>prefix+(side==="business"?"business.":"")+owner;
export async function appearanceOwner():Promise<string>{return (await captureMessageScope()).owner;}
async function confirm(owner:string,expectedScope?:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 if(scope.owner!==owner)throw Error("La cuenta cambió.");
 return scope;
}
export async function readJCardAppearance(owner:string,side:AppearanceSide="personal",expectedScope?:MessageScope):Promise<JCardPremiumBackgroundId>{
 const scope=await confirm(owner,expectedScope);
 return (await refreshOwnJCardAppearances(owner,scope))[side];
}
/** Owner-only warm read, never used for visitor cards. The local keys already
 * exist and are scoped to their owner. Legacy selections remain unpublished. */
export async function readOwnJCardAppearanceCache(owner:string,scope:MessageScope):Promise<OwnAppearancePair>{
 if(scope.owner!==owner)throw Error("La cuenta cambió.");
 await assertMessageScope(scope);
 const cached=await readOwnAppearanceMemory(owner,scope);
 if(cached)return cached;
 const entries=await AsyncStorage.multiGet([key(owner,"personal"),key(owner,"business")]);
 await assertMessageScope(scope);
 const valid=(v:string|null):JCardPremiumBackgroundId=>v&&getPremiumBackground(v as JCardPremiumBackgroundId)?v as JCardPremiumBackgroundId:"original";
 return {personal:valid(entries[0]?.[1]??null),business:valid(entries[1]?.[1]??null)};
}
/** Both faces share one authoritative select; remote values win independently. */
export async function refreshOwnJCardAppearances(owner:string,scope:MessageScope):Promise<OwnAppearancePair>{
 if(scope.owner!==owner)throw Error("La cuenta cambió.");
 const [local,remote]=await Promise.all([readOwnJCardAppearanceCache(owner,scope),readPublicJCardAppearances(owner,scope)]);
 const result={personal:remote.personal??local.personal,business:remote.business??local.business};
 await rememberOwnAppearance(owner,scope,result);
 return result;
}
export async function saveJCardAppearance(owner:string,id:JCardPremiumBackgroundId,side:AppearanceSide="personal",expectedScope?:MessageScope):Promise<void>{
 if(!getPremiumBackground(id))throw new Error("El fondo seleccionado no existe.");
 const scope=await confirm(owner,expectedScope);
 await serializePrivateWrite(key(owner,side),async()=>{
  await assertMessageScope(scope);
  const {error}=await requireSupabase().rpc("jobeen_publish_jcard_background" as never,{p_owner:owner,p_side:side,p_background:id} as never);
  if(error)throw Error("No se pudo sincronizar el fondo. Inténtalo de nuevo.");
  await assertMessageScope(scope);
  // Remote is authoritative; a local cache failure cannot undo confirmed publication.
  await AsyncStorage.setItem(key(owner,side),id).catch(()=>{});
  await updateOwnAppearanceMemory(owner,scope,side,id);
  await assertMessageScope(scope);
 });
}

/** Only RLS-authorized style identifiers; never read another account's device storage. */
export async function readPublicJCardAppearances(target:string,expectedScope:MessageScope):Promise<Partial<Record<AppearanceSide,JCardPremiumBackgroundId>>>{
 const scope=await captureMessageScope(expectedScope);
 const {data,error}=await requireSupabase().from("jobeen_jcard_backgrounds" as never).select("owner_id,card_side,background_id").eq("owner_id",target);
 await assertMessageScope(scope);
 if(error){if(error.code==="PGRST205"||error.code==="42P01")return {};throw Error("No se pudo cargar la apariencia.");}
 const result:Partial<Record<AppearanceSide,JCardPremiumBackgroundId>>={};
 for(const row of (data??[]) as {owner_id:string;card_side:AppearanceSide;background_id:string}[]){
  if(row.owner_id===target&&(row.card_side==="personal"||row.card_side==="business")&&getPremiumBackground(row.background_id))result[row.card_side]=row.background_id as JCardPremiumBackgroundId;
 }
 return result;
}

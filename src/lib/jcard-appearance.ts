import AsyncStorage from "@react-native-async-storage/async-storage";
import {requireSupabase} from "./supabase";
import {captureMessageScope,assertMessageScope,type MessageScope} from "./message-session";
import {serializePrivateWrite} from "./private-write-queue";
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
 const remote=await readPublicJCardAppearances(owner,scope);
 if(remote[side])return remote[side]!;
 // Legacy selection stays private until the owner explicitly applies it.
 const value=await AsyncStorage.getItem(key(owner,side));
 await assertMessageScope(scope);
 return value&&getPremiumBackground(value as JCardPremiumBackgroundId)?value as JCardPremiumBackgroundId:"original";
}
export async function saveJCardAppearance(owner:string,id:JCardPremiumBackgroundId,side:AppearanceSide="personal",expectedScope?:MessageScope):Promise<void>{
 if(!getPremiumBackground(id))throw new Error("El fondo seleccionado no existe.");
 const scope=await confirm(owner,expectedScope);
 await serializePrivateWrite(key(owner,side),async()=>{
  await assertMessageScope(scope);
  const {error}=await requireSupabase().from("jobeen_jcard_backgrounds" as never).upsert({owner_id:owner,card_side:side,background_id:id} as never,{onConflict:"owner_id,card_side"});
  if(error)throw Error("No se pudo sincronizar el fondo. Inténtalo de nuevo.");
  await assertMessageScope(scope);
  // Remote is authoritative; a local cache failure cannot undo confirmed publication.
  await AsyncStorage.setItem(key(owner,side),id).catch(()=>{});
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

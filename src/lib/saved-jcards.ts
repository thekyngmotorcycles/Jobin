import {normalizeJCardEngraving,type JCardEngraving} from "../theme/jcard-engraving";
import {requireSupabase,supabase} from "./supabase";
import {createBusinessSessionMemory} from "./business-session-memory";
import {sessionMarkerKey} from "./session-lifetime";
import {sessionExitFence} from "./session-exit-fence";
import {decodeWalletDelta,walletKnownVersions,type DeltaEntry} from "./wallet-delta";
import {walletPreviewFresh,WALLET_REFRESH_MS} from "./wallet-warm-policy";
import {getPremiumBackground,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
import {assertMessageScope,captureMessageScope,type MessageScope} from "./message-session";

export type SavedJCardSide="personal"|"business";
export type SavedJCard={
 targetId:string;side:SavedJCardSide;favorite:boolean;savedAt:string;
 title:string;subtitle:string;available:boolean;
 /** Current public projection; volatile reuse only after a fresh authorized version check. */
 professionCode?:string;professionLabel?:string;categoryCode?:string;
 workStatus?:"AVAILABLE"|"ACTIVE";
 /** Public portrait/logo reference only; never persisted in saved-card metadata. */
 avatarRef?:string;
 backgroundId?:JCardPremiumBackgroundId;
 engraving?:JCardEngraving;
 businessReviews?:{rating:number|null;count:number};
 note?:string;groups?:string[];tags?:string[];manualRank?:number|null;openCount?:number;lastOpenedAt?:string|null;
};

type SavedRow={saver_id:string;target_id:string;card_side:SavedJCardSide;favorite:boolean;created_at:string;title:string;subtitle:string;available:boolean;profession_code?:string|null;profession_label?:string|null;category_code?:string|null;work_status?:string|null;avatar_ref?:string|null;background_id?:string|null;engraving_id?:string|null;business_review_rating?:number|null;business_review_count?:number|null};
const walletMemory=createBusinessSessionMemory<DeltaEntry<SavedRow&WalletMetadata>[]>();
const walletPresentation=createBusinessSessionMemory<{items:SavedJCard[];verifiedAt:number}>();
let walletGeneration=0;
let pendingWallet:{scope:MessageScope;generation:number;request:Promise<SavedJCard[]>}|null=null;
function sameWalletScope(a:MessageScope,b:MessageScope){return a.owner===b.owner&&a.session===b.session;}
function invalidateWallet(){walletGeneration++;walletMemory.clear();walletPresentation.clear();pendingWallet=null;}
let observedWalletSession:string|null=null;
supabase?.auth.onAuthStateChange((event,session)=>{
 let next:string|null=null;try{if(session)next=sessionMarkerKey(session.user.id,session.access_token);}catch{/* fail closed */}
 if(next!==observedWalletSession||event==="SIGNED_OUT")invalidateWallet();
 observedWalletSession=next;
});
sessionExitFence.subscribe(()=>{if(sessionExitFence.current())invalidateWallet();});
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function assertTarget(id:string){if(!UUID.test(id))throw new Error("La JCard no tiene un identificador válido.");}
async function sessionUser(expectedOwner:string,expectedScope:MessageScope){
 const scope=await captureMessageScope(expectedScope);
 if(scope.owner!==expectedOwner)throw new Error("La cuenta cambió.");
 return scope;
}
function assertSide(side:SavedJCardSide){if(side!=="personal"&&side!=="business")throw Error("La cara de JCard no es válida.");}
/** Public JCards need no owner acceptance. SQL RLS verifies that the face is visible. */
export async function saveVisibleJCard(targetId:string,side:SavedJCardSide,expectedOwner:string,expectedScope:MessageScope):Promise<void>{
 assertTarget(targetId);assertSide(side);const scope=await sessionUser(expectedOwner,expectedScope),uid=scope.owner;
 const db=requireSupabase() as any;
 if(side==="business"){
  const {data:business,error:businessError}=await db.from("jobeen_public_business_cards")
   .select("name").eq("owner_id",targetId).maybeSingle();
  if(businessError)throw new Error(businessError.message);
  if(!business?.name?.trim())throw new Error("Esta cuenta no tiene una JCard empresarial pública disponible.");
 }
 await assertMessageScope(scope);
 const {error}=await db.from("jobeen_saved_jcards")
  .insert({target_id:targetId,card_side:side,saver_id:uid});
 await assertMessageScope(scope);
 if(error && error.code!=="23505")throw new Error(error.message||"No se pudo guardar la JCard pública.");
 invalidateWallet();
}
export async function removeSavedJCard(targetId:string,side:SavedJCardSide,expectedOwner:string,expectedScope:MessageScope):Promise<void>{
 assertTarget(targetId);assertSide(side);
 const scope=await sessionUser(expectedOwner,expectedScope),uid=scope.owner;
 await assertMessageScope(scope);
 const {error}=await (requireSupabase() as any).from("jobeen_saved_jcards").delete()
  .eq("saver_id",uid).eq("target_id",targetId).eq("card_side",side);
 await assertMessageScope(scope);
 if(error)throw new Error(error.message);
 patchWalletPreview(scope,targetId,side,()=>null);
}
export async function setSavedJCardFavorite(targetId:string,side:SavedJCardSide,favorite:boolean,expectedOwner:string,expectedScope:MessageScope):Promise<void>{
 assertTarget(targetId);assertSide(side);
 const scope=await sessionUser(expectedOwner,expectedScope),uid=scope.owner;
 await assertMessageScope(scope);
 const {error}=await (requireSupabase() as any).from("jobeen_saved_jcards").update({favorite})
  .eq("saver_id",uid).eq("target_id",targetId).eq("card_side",side);
 await assertMessageScope(scope);
 if(error)throw new Error(error.message);
 patchWalletPreview(scope,targetId,side,row=>({...row,favorite}));
}
export async function isSavedJCard(targetId:string,side:SavedJCardSide,expectedOwner:string,expectedScope:MessageScope):Promise<boolean>{
 assertTarget(targetId);assertSide(side);
 const scope=await sessionUser(expectedOwner,expectedScope),uid=scope.owner;
 const {data,error}=await (requireSupabase() as any).from("jobeen_saved_jcards")
  .select("target_id").eq("saver_id",uid).eq("target_id",targetId).eq("card_side",side).maybeSingle();
 await assertMessageScope(scope);
 if(error)throw new Error(error.message);
 return !!data;
}
/** Never retain contact details in favorites: fetch only current public identities.
 * If the owner disables a face, show an unavailable placeholder with a remove action.
 */
export async function readWalletPreview(owner:string,scope:MessageScope,maxAge?:number){
 if(owner!==scope.owner)throw Error("La cuenta cambió.");
 await assertMessageScope(scope);
 const cached=walletPresentation.read(scope);
 return cached&&walletPreviewFresh(cached.verifiedAt,Date.now(),maxAge)?cached:null;
}
export function patchWalletPreview(scope:MessageScope,targetId:string,side:SavedJCardSide,patch:(row:SavedJCard)=>SavedJCard|null){
 const cached=walletPresentation.read(scope);
 walletGeneration++;pendingWallet=null;
 const versions=walletMemory.read(scope);
 if(versions)walletMemory.write(scope,versions.filter(e=>e.key!==targetId+":"+side));
 if(cached)walletPresentation.write(scope,{...cached,items:cached.items.flatMap(row=>{if(row.targetId!==targetId||row.side!==side)return [row];const updated=patch(row);return updated?[updated]:[];})});
}
export async function warmWallet(owner:string,scope:MessageScope,force=false):Promise<SavedJCard[]>{
 const cached=await readWalletPreview(owner,scope,WALLET_REFRESH_MS);
 if(cached&&!force)return cached.items;
 if(pendingWallet&&sameWalletScope(pendingWallet.scope,scope)&&pendingWallet.generation===walletGeneration)return pendingWallet.request;
 const generation=walletGeneration;
 const request=(async()=>{
  const rows=await listSavedJCards(owner,scope);
  await assertMessageScope(scope);
  if(generation!==walletGeneration)throw Error("La colección cambió. Vuelve a intentarlo.");
  walletPresentation.write(scope,{items:rows,verifiedAt:Date.now()});
  return rows;
 })();
 pendingWallet={scope,generation,request};
 try{return await request;}finally{if(pendingWallet?.request===request)pendingWallet=null;}
}
export async function maintainWallet(owner:string,expected:MessageScope):Promise<{warning:number;removed:number}|null>{
 const scope=await sessionUser(owner,expected);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_maintenance");
 await assertMessageScope(scope);
 if(walletRpcMissing(error))return null;
 if(error||!Number.isSafeInteger(data?.warning)||!Number.isSafeInteger(data?.removed))throw Error("No se pudo comprobar la conservación de JCards.");
 if(data.removed>0)invalidateWallet();
 return data;
}
export async function listSavedJCards(expectedOwner:string,expectedScope:MessageScope,only?:Pick<SavedJCard,"targetId"|"side">):Promise<SavedJCard[]>{
 if(only){assertTarget(only.targetId);assertSide(only.side);}
 const scope=await sessionUser(expectedOwner,expectedScope),uid=scope.owner;
 // Preferred single batch: current public projection and only this viewer's metadata.
 const db=requireSupabase() as any;
 const metadata=new Map<string,WalletMetadata>();
 if(!only){
  await assertMessageScope(scope);
  const generation=walletGeneration,previous=walletMemory.read(scope)??[];
  const delta=await db.rpc("jobeen_saved_jcard_delta",{p_known:walletKnownVersions(previous)});
  await assertMessageScope(scope);
  if(!delta.error){
   try{
    const entries=decodeWalletDelta<SavedRow&WalletMetadata>(uid,previous,delta.data);
    const rows=entries.map(e=>mapSavedRow(e.row,e.row));
    if(generation===walletGeneration)walletMemory.write(scope,entries.filter(e=>e.row.available===true));
    return rows;
   }catch(cause){walletMemory.clear();throw cause;}
  }
  walletMemory.clear();
  if(!walletRpcMissing(delta.error))throw Error(delta.error.message||"No se pudo verificar tus JCards.");
 }
 let previewRequest=db.rpc("jobeen_saved_jcard_previews_v5");
 let {data,error}=await (only?previewRequest.eq("target_id",only.targetId).eq("card_side",only.side):previewRequest);
 await assertMessageScope(scope);
 if(walletRpcMissing(error)){
  previewRequest=db.rpc("jobeen_saved_jcard_previews_v4");
  ({data,error}=await (only?previewRequest.eq("target_id",only.targetId).eq("card_side",only.side):previewRequest));
  await assertMessageScope(scope);
 }
 if(walletRpcMissing(error)){
  previewRequest=db.rpc("jobeen_saved_jcard_previews_v3");
  ({data,error}=await (only?previewRequest.eq("target_id",only.targetId).eq("card_side",only.side):previewRequest));
  await assertMessageScope(scope);
 }
 const combined=!error;
 // Compatibility only for absent RPCs; never swallow permission/network errors.
 if(walletRpcMissing(error)){
  const [meta,preview]=await Promise.all([
   db.from("jobeen_saved_jcards").select("saver_id,target_id,card_side,wallet_note,wallet_groups,wallet_tags,wallet_rank,wallet_open_count,wallet_last_opened").eq("saver_id",uid),
   db.rpc("jobeen_saved_jcard_previews_v2")
  ]);
  await assertMessageScope(scope);
  if(meta.error)throw new Error("No pudimos cargar la organización de tu billetera.");
  for(const row of (meta.data??[]) as WalletMetadata[]){
   if(row.saver_id===uid&&UUID.test(row.target_id)&&(row.card_side==="personal"||row.card_side==="business"))metadata.set(row.target_id+":"+row.card_side,row);
  }
  ({data,error}=preview);
  if(walletRpcMissing(error)){({data,error}=await db.rpc("jobeen_saved_jcard_previews"));await assertMessageScope(scope);}
 }
 if(error)throw new Error(error.message);
 const saved=((data??[]) as (SavedRow&WalletMetadata)[]).filter(r=>r.saver_id===uid&&(!only||(r.target_id===only.targetId&&r.card_side===only.side))&&UUID.test(r.target_id)&&(r.card_side==="personal"||r.card_side==="business"));
 return saved.map(item=>mapSavedRow(item,combined?item:metadata.get(item.target_id+":"+item.card_side)));
}
function mapSavedRow(item:SavedRow,metadata?:WalletMetadata):SavedJCard{
 return {
  ...walletPrivateFields(metadata),
  targetId:item.target_id,side:item.card_side,favorite:item.favorite,savedAt:item.created_at,
  title:!item.available?"JCard no disponible":item.title,
  subtitle:!item.available?"El propietario ocultó la tarjeta o la cuenta ya no está disponible.":item.subtitle,
  available:item.available===true,
  ...(item.available===true&&typeof item.background_id==="string"&&getPremiumBackground(item.background_id)?{backgroundId:item.background_id as JCardPremiumBackgroundId}:{}),
  ...(item.available===true&&{engraving:normalizeJCardEngraving(item.engraving_id)}),
  ...(item.available===true&&item.card_side==="business"&&typeof item.business_review_count==="number"&&Number.isSafeInteger(item.business_review_count)&&item.business_review_count>=0&&
   {businessReviews:{rating:typeof item.business_review_rating==="number"?item.business_review_rating:null,count:item.business_review_count}}),
  avatarRef:item.available===true&&typeof item.avatar_ref==="string"&&item.avatar_ref.trim()?item.avatar_ref:undefined,
  ...(item.available===true&&item.card_side==="personal"?{professionCode:item.profession_code||undefined,professionLabel:item.profession_label||undefined,categoryCode:item.category_code||undefined,workStatus:item.work_status==="ACTIVE"||item.work_status==="AVAILABLE"?item.work_status:undefined}:{})
 };
}

type WalletMetadata={saver_id:string;target_id:string;card_side:SavedJCardSide;wallet_note:string;wallet_groups:string[];wallet_tags:string[];wallet_rank:number|null;wallet_open_count:number;wallet_last_opened:string|null};
function walletPrivateFields(row?:WalletMetadata){
 return {note:row?.wallet_note??"",groups:row?.wallet_groups??[],tags:row?.wallet_tags??[],manualRank:row?.wallet_rank??null,openCount:row?.wallet_open_count??0,lastOpenedAt:row?.wallet_last_opened??null};
}
export async function updateWalletDetails(item:SavedJCard,details:{note:string;groups:string[];tags:string[]},expectedOwner:string,expectedScope:MessageScope){
 assertTarget(item.targetId);assertSide(item.side);
 const scope=await sessionUser(expectedOwner,expectedScope);
 await assertMessageScope(scope);
 const {data,error}=await (requireSupabase() as any).from("jobeen_saved_jcards").update({wallet_note:details.note,wallet_groups:details.groups,wallet_tags:details.tags}).eq("saver_id",scope.owner).eq("target_id",item.targetId).eq("card_side",item.side).select("target_id").maybeSingle();
 await assertMessageScope(scope);
 if(error||!data)throw Error("No se pudo guardar la organización de esta JCard.");
 patchWalletPreview(scope,item.targetId,item.side,row=>({...row,...details}));
}
export async function recordWalletOpen(item:SavedJCard,expectedOwner:string,expectedScope:MessageScope):Promise<boolean>{
 assertTarget(item.targetId);assertSide(item.side);
 const scope=await sessionUser(expectedOwner,expectedScope);
 await assertMessageScope(scope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_record_open",{p_target:item.targetId,p_side:item.side});
 await assertMessageScope(scope);
 if(error)throw Error("No se pudo comprobar la apertura de la JCard.");
 if(data===true)patchWalletPreview(scope,item.targetId,item.side,row=>({...row,lastOpenedAt:new Date().toISOString(),openCount:(row.openCount??0)+1}));
 return data===true;
}
export async function moveWalletCard(item:SavedJCard,direction:-1|1,expectedOwner:string,expectedScope:MessageScope){
 assertTarget(item.targetId);assertSide(item.side);
 const scope=await sessionUser(expectedOwner,expectedScope);
 await assertMessageScope(scope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_move",{p_target:item.targetId,p_side:item.side,p_direction:direction});
 await assertMessageScope(scope);
 if(error||data!==true)throw Error("No se pudo cambiar el orden de la JCard.");
}

/** W3 candidate clients: invoke only after hosted contract is authorized and verified. */
export async function loadWalletAvailabilityPreference(expectedOwner:string,expectedScope:MessageScope):Promise<boolean|null>{
 const scope=await sessionUser(expectedOwner,expectedScope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_availability_preference");
 await assertMessageScope(scope);
 if(walletRpcMissing(error))return null;
 if(error||typeof data!=="boolean")throw Error("No se pudo consultar la preferencia de disponibilidad.");
 return data;
}
export async function saveWalletAvailabilityPreference(shared:boolean,expectedOwner:string,expectedScope:MessageScope){
 const scope=await sessionUser(expectedOwner,expectedScope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_set_availability_preference",{p_shared:shared});
 await assertMessageScope(scope);
 if(error||data!==true)throw Error("No se pudo guardar la preferencia de disponibilidad.");
}
/** Return only the newly authorized action. Never store the contact in a collection. */
export async function resolveWalletContactAction(item:SavedJCard,kind:"message"|"phone"|"email",expectedOwner:string,expectedScope:MessageScope):Promise<{allowed:true;value?:string}|null>{
 assertTarget(item.targetId);assertSide(item.side);
 const scope=await sessionUser(expectedOwner,expectedScope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_contact_action",{p_target:item.targetId,p_side:item.side,p_kind:kind});
 await assertMessageScope(scope);
 if(error)throw Error("No se pudo comprobar el contacto público.");
 if(data?.allowed!==true)return null;
 if(kind==="message")return {allowed:true};
 return typeof data.value==="string"&&data.value.trim()?{allowed:true,value:data.value}:null;
}

function walletRpcMissing(error:{code?:string}|null|undefined){return error?.code==="PGRST202"||error?.code==="42883";}
export type WalletOrderSnapshot={version:string;total:number;keys:string[]};
export async function loadWalletOrderSnapshot(expectedOwner:string,expectedScope:MessageScope):Promise<WalletOrderSnapshot|null>{
 const scope=await sessionUser(expectedOwner,expectedScope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_order_snapshot");
 await assertMessageScope(scope);
 if(walletRpcMissing(error))return null;
 if(error||typeof data?.version!=="string"||! /^[a-f0-9]{32}$/.test(data.version)||!Number.isSafeInteger(data.total)||data.total<0||!Array.isArray(data.keys)||data.keys.length!==Math.min(data.total,250)||!data.keys.every((k:unknown)=>typeof k==="string"&&UUID.test(k.split(":")[0])&&/:(personal|business)$/.test(k))||new Set(data.keys).size!==data.keys.length)throw Error("No se pudo verificar el orden de tus JCards.");
 return {version:data.version,total:data.total,keys:data.keys};
}
export async function moveWalletCardTo(item:SavedJCard,anchor:SavedJCard,after:boolean,version:string,expectedOwner:string,expectedScope:MessageScope){
 assertTarget(item.targetId);assertSide(item.side);assertTarget(anchor.targetId);assertSide(anchor.side);
 const scope=await sessionUser(expectedOwner,expectedScope);
 const {data,error}=await (requireSupabase() as any).rpc("jobeen_wallet_move_to",{p_target:item.targetId,p_side:item.side,p_anchor:anchor.targetId,p_anchor_side:anchor.side,p_after:after,p_version:version});
 await assertMessageScope(scope);
 if(error||data!==true)throw Error("El orden cambió o no se pudo guardar. Actualiza tus JCards y vuelve a intentarlo.");
 invalidateWallet();
}

/** Wallet needs only the small public category catalogue, not professions or credentials. */
export async function loadWalletCatalog(expectedOwner:string,expectedScope:MessageScope):Promise<{code:string;label:string}[]>{
 const scope=await sessionUser(expectedOwner,expectedScope);
 const {data,error}=await (requireSupabase() as any).from("profession_categories").select("code,label").eq("active",true).order("label");
 await assertMessageScope(scope);
 if(error)throw Error("No se pudieron cargar las categorías.");
 return ((data??[]) as {code:string;label:string}[]).filter(c=>typeof c.code==="string"&&typeof c.label==="string");
}

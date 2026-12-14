import type {SavedJCard} from "./saved-jcards";
import type {CategoryIcon} from "./business-category-art.ts";
import {resolveCategory} from "./category-icons.ts";
import {rankJobinLocalText} from "./jobin-search.ts";
export type WalletOrder="recent"|"name"|"favorite"|"used"|"manual";
export function walletSearchKey(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").trim();}
export type WalletCatalogCategory={code:string;label:string};
export function walletCategory(item:SavedJCard,catalog:readonly WalletCatalogCategory[]=[]):{key:string;label:string;shortLabel:string;icon:CategoryIcon;motorcycle?:boolean}{
 if(!item.available)return {key:"unavailable",label:"No disponibles",shortLabel:"No disponibles",icon:"eye-off-outline"};
 if(item.side==="personal"){
  const official=item.categoryCode&&catalog.find(c=>c.code===item.categoryCode);
  if(item.professionCode&&official)return {key:"category:"+official.code,...resolveCategory(official.code,catalog)};
  return {key:"uncategorized",label:"Sin categoría",shortLabel:"Sin categoría",icon:"grid-outline"};
 }
 const raw=item.subtitle.trim()||"Negocios",resolved=resolveCategory(raw,catalog);
 const official=resolved.code&&catalog.find(c=>c.code===resolved.code);
 return official?{key:"category:"+official.code,...resolveCategory(official.code,catalog)}:{key:"uncategorized",label:"Sin categoría",shortLabel:"Sin categoría",icon:"grid-outline"};
}
export function walletGroups(items:readonly SavedJCard[],catalog:readonly WalletCatalogCategory[]=[]){
 const groups=new Map<string,ReturnType<typeof walletCategory>&{count:number}>();
 for(const item of items){const c=walletCategory(item,catalog),previous=groups.get(c.key);groups.set(c.key,{...c,count:(previous?.count??0)+1});}
 return [...groups.values()].sort((a,b)=>a.key==="unavailable"?1:b.key==="unavailable"?-1:a.label.localeCompare(b.label,"es"));
}
const recent=(a:SavedJCard,b:SavedJCard)=>b.savedAt.localeCompare(a.savedAt)||a.targetId.localeCompare(b.targetId)||a.side.localeCompare(b.side);
export function walletResults(items:readonly SavedJCard[],options:{query:string;category:string;filter:"all"|"favorites";order:WalletOrder;privateGroup?:string;catalog?:readonly WalletCatalogCategory[]}){
 const scores=new Map<SavedJCard,number>();
 return items.filter(item=>{
  const category=walletCategory(item,options.catalog);
  if(options.category&&category.key!==options.category)return false;
  if(options.filter==="favorites"&&!item.favorite)return false;
  if(options.privateGroup&&!walletUnifiedGroups(item).some(g=>walletSearchKey(g)===options.privateGroup))return false;
  const text=walletSearchKey((item.available?item.title+" "+item.subtitle:"")+" "+(item.available?(item.professionLabel??"")+" "+(item.professionCode??""):"")+" "+category.label+" "+category.shortLabel+" "+(item.note??"")+" "+(item.groups??[]).join(" ")+" "+(item.tags??[]).join(" ")+" "+(item.available?(item.side==="business"?"negocio empresarial":"personal profesional"):""));
  const score=rankJobinLocalText(options.query,text);scores.set(item,score);return score>0;
 }).sort((a,b)=>(options.query.trim()?(scores.get(b)??0)-(scores.get(a)??0):0)||(options.order==="manual"?manualCompare(a,b):Number(b.available)-Number(a.available)||(options.order==="name"?a.title.localeCompare(b.title,"es"):options.order==="favorite"?Number(b.favorite)-Number(a.favorite)||manualCompare(a,b):options.order==="used"?usageCompare(a,b):0)||recent(a,b)));
}
export function walletHighlights(items:readonly SavedJCard[]){
 return items.filter(item=>item.available).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||usageCompare(a,b)||recent(a,b)).slice(0,8);
}

function usageCompare(a:SavedJCard,b:SavedJCard){return (b.openCount??0)-(a.openCount??0)||(b.lastOpenedAt??"").localeCompare(a.lastOpenedAt??"");}
function manualCompare(a:SavedJCard,b:SavedJCard){return (a.manualRank??Number.MAX_SAFE_INTEGER)-(b.manualRank??Number.MAX_SAFE_INTEGER)||recent(a,b);}
export function walletPrivateGroups(items:readonly SavedJCard[]){
 const result=new Map<string,{key:string;label:string;count:number}>();
 for(const item of items)for(const label of walletUnifiedGroups(item)){const key=walletSearchKey(label);if(!key)continue;const old=result.get(key);result.set(key,{key,label:old?.label??label,count:(old?.count??0)+1});}
 return [...result.values()].sort((a,b)=>a.label.localeCompare(b.label,"es"));
}
export function walletLabels(input:string){
 const result=new Map<string,string>();
 for(const raw of input.split(",")){const label=raw.trim();if(!label)continue;if(label.length>40)throw Error("Cada grupo o etiqueta admite hasta 40 caracteres.");result.set(walletSearchKey(label),label);}
 if(result.size>8)throw Error("Puedes usar hasta ocho grupos u ocho etiquetas por tarjeta.");
 return [...result.values()];
}

/** Read both legacy fields as one collection, without mutating existing rows. */
export function walletUnifiedGroups(item:Pick<SavedJCard,"groups"|"tags">){
 const labels=new Map<string,string>();
 for(const label of [...(item.groups??[]),...(item.tags??[])]){const key=walletSearchKey(label);if(key&&!labels.has(key))labels.set(key,label);}
 return [...labels.values()];
}
/** Retain both bounded storage arrays for backward compatibility and up to 16 memberships. */
export function walletGroupStorage(labels:readonly string[]){
 const unique=walletUnifiedGroups({groups:[...labels]});
 if(unique.length>16||unique.some(x=>!x.trim()||x.length>40))throw Error("Hasta 16 grupos de 40 caracteres por tarjeta.");
 return {groups:unique.slice(0,8),tags:unique.slice(8)};
}

export const walletCardKey=(item:Pick<SavedJCard,"targetId"|"side">)=>item.targetId+":"+item.side;
export function walletDragItems(items:readonly SavedJCard[],snapshot:{total:number;keys:readonly string[]}|null):SavedJCard[]|null{
 if(!snapshot||snapshot.total>250||snapshot.total!==items.length||snapshot.keys.length!==items.length)return null;
 const byKey=new Map(items.map(i=>[walletCardKey(i),i]));
 const ordered=snapshot.keys.map(key=>byKey.get(key));
 return ordered.every((item):item is SavedJCard=>!!item)&&new Set(snapshot.keys).size===items.length?ordered:null;
}
export function walletDragDestination(index:number,delta:number,rowHeight:number,count:number){
 if(!Number.isFinite(delta)||rowHeight<=0||index<0||index>=count)return index;
 return Math.max(0,Math.min(count-1,index+Math.round(delta/rowHeight)));
}
export function walletContactUri(kind:"phone"|"email",value:string){
 const clean=value.trim();
 if(kind==="email")return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(clean)&&!/[\r\n]/.test(clean)?"mailto:"+encodeURIComponent(clean):null;
 if(!/^\+?[\d\s().-]+$/.test(clean))return null;
 const phone=clean.replace(/[^\d+]/g,"");
 return /^\+?\d{3,20}$/.test(phone)?"tel:"+phone:null;
}

export function walletStackMetrics(fontScale:number,viewportHeight:number){
 const scale=Math.max(1,Number.isFinite(fontScale)?fontScale:1);
 const exposed=Math.max(50,Math.ceil(12+38*scale));
 return {exposed,overlap:16,initialCount:Math.max(6,Math.min(24,Math.ceil(Math.max(0,viewportHeight)/exposed)+2))};
}
/** Automatic favorites never overwrite the user's persistent manual order. */
export function walletStackRange(items:readonly SavedJCard[],index:number,order:WalletOrder):[number,number]{
 if(index<0||index>=items.length)return [0,0];
 if(order==="manual")return [0,items.length-1];
 if(order!=="favorite")return [index,index];
 const source=items[index],same=(item:SavedJCard)=>item.favorite===source.favorite&&item.available===source.available;
 let first=index,last=index;
 while(first>0&&same(items[first-1]))first--;
 while(last+1<items.length&&same(items[last+1]))last++;
 return [first,last];
}
export function walletStackTarget(index:number,delta:number,centers:readonly (number|undefined)[],range:readonly [number,number]){
 const origin=centers[index];if(origin===undefined||!Number.isFinite(delta))return index;
 let result=index,best=Math.abs(delta);
 for(let i=range[0];i<=range[1];i++){const center=centers[i];if(center===undefined)continue;const distance=Math.abs(center-origin-delta);if(distance<best){best=distance;result=i;}}
 return result;
}

/** A fresh authorized projection is authoritative, never merge stale public fields. */
export function mergeWalletProjection(previous:readonly SavedJCard[],fresh:readonly SavedJCard[]):SavedJCard[]{
 const old=new Map(previous.map(item=>[walletCardKey(item),item]));
 return fresh.map(item=>{const before=old.get(walletCardKey(item));return before&&JSON.stringify(before)===JSON.stringify(item)?before:item;});
}
export function walletMoveKeys(keys:readonly string[],source:string,anchor:string,after:boolean):string[]{
 if(source===anchor||!keys.includes(source)||!keys.includes(anchor))return [...keys];
 const next=keys.filter(k=>k!==source),pos=next.indexOf(anchor);
 next.splice(pos+(after?1:0),0,source);return next;
}
export function walletRanks(items:readonly SavedJCard[],keys:readonly string[]):SavedJCard[]{
 const ranks=new Map(keys.map((k,i)=>[k,i]));
 return items.map(item=>{const rank=ranks.get(walletCardKey(item));return rank===undefined||rank===item.manualRank?item:{...item,manualRank:rank};});
}
export function walletShortCategory(category:ReturnType<typeof walletCategory>){
 const short:Record<string,string>={"category:climate":"HVAC","category:motorcycles":"Motos","category:maintenance":"Mant.","category:refrigeration":"Refrig."};
 return short[category.key]??category.shortLabel;
}

/** Presentation only: a tapped card is at the front, without modifying saved rank. */
export function walletStackPresentation<T extends Pick<SavedJCard,"targetId"|"side">>(items:readonly T[],selected:string|null):T[]{
 if(!selected)return [...items];
 const front=items.find(item=>walletCardKey(item)===selected);
 return front?[...items.filter(item=>walletCardKey(item)!==selected),front]:[...items];
}
export function walletStackWidth(index:number,count:number){
 return 100-Math.min(2,Math.max(0,count-1-index))*3;
}
/** Measure the actual stack container; perspective never scales typography or depends on system font scale. */
export function walletStackWidthDp(viewport:number,index:number,count:number){
 return Math.max(0,viewport)*walletStackWidth(index,count)/100;
}
export function walletCategoryTileWidth(viewport:number,fontScale:number){
 const count=fontScale>1.35?1:fontScale>1.2?2:viewport>=396?4:3;
 return Math.max(80,Math.floor((Math.max(0,viewport)-(count-1)*6)/count));
}

import type {SavedJCard} from "./saved-jcards";
import {businessCategoryArt,type CategoryIcon} from "./business-category-art.ts";
export type WalletOrder="recent"|"name"|"favorite"|"used"|"manual";
export function walletSearchKey(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").trim();}
export function walletCategory(item:SavedJCard):{key:string;label:string;icon:CategoryIcon}{
 if(!item.available)return {key:"unavailable",label:"No disponibles",icon:"eye-off-outline"};
 if(item.side==="personal")return {key:"personal",label:"Profesionales",icon:"person-circle-outline"};
 const label=item.subtitle.trim()||"Negocios";
 return {key:"business:"+walletSearchKey(label),label,icon:businessCategoryArt(label).icon};
}
export function walletGroups(items:readonly SavedJCard[]){
 const groups=new Map<string,ReturnType<typeof walletCategory>&{count:number}>();
 for(const item of items){const c=walletCategory(item),previous=groups.get(c.key);groups.set(c.key,{...c,count:(previous?.count??0)+1});}
 return [...groups.values()].sort((a,b)=>a.key==="unavailable"?1:b.key==="unavailable"?-1:a.label.localeCompare(b.label,"es"));
}
const recent=(a:SavedJCard,b:SavedJCard)=>b.savedAt.localeCompare(a.savedAt)||a.targetId.localeCompare(b.targetId)||a.side.localeCompare(b.side);
export function walletResults(items:readonly SavedJCard[],options:{query:string;category:string;filter:"all"|"favorites";order:WalletOrder;privateGroup?:string}){
 const terms=walletSearchKey(options.query).split(/\s+/).filter(Boolean);
 return items.filter(item=>{
  const category=walletCategory(item);
  if(options.category&&category.key!==options.category)return false;
  if(options.filter==="favorites"&&!item.favorite)return false;
  if(options.privateGroup&&!(item.groups??[]).some(g=>walletSearchKey(g)===options.privateGroup))return false;
  const text=walletSearchKey(item.title+" "+item.subtitle+" "+category.label+" "+(item.note??"")+" "+(item.groups??[]).join(" ")+" "+(item.tags??[]).join(" ")+" "+(item.available?(item.side==="business"?"negocio empresarial":"personal profesional"):""));
  return terms.every(term=>text.includes(term));
 }).sort((a,b)=>options.order==="manual"?manualCompare(a,b):Number(b.available)-Number(a.available)||(options.order==="name"?a.title.localeCompare(b.title,"es"):options.order==="favorite"?Number(b.favorite)-Number(a.favorite):options.order==="used"?usageCompare(a,b):0)||recent(a,b));
}
export function walletHighlights(items:readonly SavedJCard[]){
 return items.filter(item=>item.available).sort((a,b)=>Number(b.favorite)-Number(a.favorite)||usageCompare(a,b)||recent(a,b)).slice(0,8);
}

function usageCompare(a:SavedJCard,b:SavedJCard){return (b.openCount??0)-(a.openCount??0)||(b.lastOpenedAt??"").localeCompare(a.lastOpenedAt??"");}
function manualCompare(a:SavedJCard,b:SavedJCard){return (a.manualRank??Number.MAX_SAFE_INTEGER)-(b.manualRank??Number.MAX_SAFE_INTEGER)||recent(a,b);}
export function walletPrivateGroups(items:readonly SavedJCard[]){
 const result=new Map<string,{key:string;label:string;count:number}>();
 for(const item of items)for(const label of item.groups??[]){const key=walletSearchKey(label);if(!key)continue;const old=result.get(key);result.set(key,{key,label:old?.label??label,count:(old?.count??0)+1});}
 return [...result.values()].sort((a,b)=>a.label.localeCompare(b.label,"es"));
}
export function walletLabels(input:string){
 const result=new Map<string,string>();
 for(const raw of input.split(",")){const label=raw.trim();if(!label)continue;if(label.length>40)throw Error("Cada grupo o etiqueta admite hasta 40 caracteres.");result.set(walletSearchKey(label),label);}
 if(result.size>8)throw Error("Puedes usar hasta ocho grupos u ocho etiquetas por tarjeta.");
 return [...result.values()];
}

import type {SavedJCard} from "./saved-jcards";
import {businessCategoryArt,type CategoryIcon} from "./business-category-art.ts";
export type WalletOrder="recent"|"name"|"favorite";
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
export function walletResults(items:readonly SavedJCard[],options:{query:string;category:string;filter:"all"|"favorites";order:WalletOrder}){
 const terms=walletSearchKey(options.query).split(/\s+/).filter(Boolean);
 return items.filter(item=>{
  const category=walletCategory(item);
  if(options.category&&category.key!==options.category)return false;
  if(options.filter==="favorites"&&!item.favorite)return false;
  const text=walletSearchKey(item.title+" "+item.subtitle+" "+category.label+" "+(item.available?(item.side==="business"?"negocio empresarial":"personal profesional"):""));
  return terms.every(term=>text.includes(term));
 }).sort((a,b)=>Number(b.available)-Number(a.available)||(options.order==="name"?a.title.localeCompare(b.title,"es"):options.order==="favorite"?Number(b.favorite)-Number(a.favorite):0)||recent(a,b));
}
export function walletHighlights(items:readonly SavedJCard[]){
 return walletResults(items,{query:"",category:"",filter:"all",order:"favorite"}).filter(item=>item.available).slice(0,8);
}

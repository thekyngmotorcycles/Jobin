import type {SavedJCard} from "./saved-jcards";
import type {CategoryIcon} from "./business-category-art.ts";
import {categoryGlyph} from "./category-icons.ts";
export type WalletOrder="recent"|"name"|"favorite"|"used"|"manual";
export function walletSearchKey(value:string){return value.normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLocaleLowerCase("es").trim();}
export type WalletCatalogCategory={code:string;label:string};
const SHORT_LABELS:Record<string,string>={
 agriculture:"Agricultura",animals:"Animales",arts:"Arte",automotive:"Automotriz",aviation:"Aviación",beauty:"Belleza",business:"Negocios",climate:"Climatización",commerce:"Comercio",construction:"Construcción",design:"Diseño",education:"Educación",engineering:"Ingeniería",fashion:"Moda",health:"Salud",heavy_equipment:"Maquinaria",hospitality:"Gastronomía",hotels:"Hotelería",industry:"Industria",legal:"Legal",logistics:"Logística",maintenance:"Mantenimiento",maritime:"Marítima",motorcycles:"Motocicletas",railway:"Ferroviaria",refrigeration:"Refrigeración",security:"Seguridad",sports:"Deportes",technology:"Tecnología",transport:"Transporte"
};
// Exact aliases only for known historical values, not substring-based inference.
const LEGACY_CODES:Record<string,string>={"climatizacion hvac":"climate","climatizacion":"climate","motocicletas y vehiculos recreativos":"motorcycles","comercio y ventas":"commerce","refrigeracion":"refrigeration"};
export function walletCategory(item:SavedJCard,catalog:readonly WalletCatalogCategory[]=[]):{key:string;label:string;shortLabel:string;icon:CategoryIcon;motorcycle?:boolean}{
 if(!item.available)return {key:"unavailable",label:"No disponibles",shortLabel:"No disponibles",icon:"eye-off-outline"};
 if(item.side==="personal")return {key:"personal",label:"Profesionales",shortLabel:"Profesionales",icon:"person-circle-outline"};
 const raw=item.subtitle.trim()||"Negocios",normalized=walletSearchKey(raw);
 const official=catalog.find(c=>walletSearchKey(c.code)===normalized||walletSearchKey(c.label)===normalized);
 const code=official?.code??LEGACY_CODES[normalized]??(Object.hasOwn(SHORT_LABELS,normalized)?normalized:undefined);
 const label=official?.label??raw;
 return {key:"business:"+(code??normalized),label,shortLabel:code?SHORT_LABELS[code]??label:label,icon:code?categoryGlyph(code):"grid-outline",motorcycle:code==="motorcycles"};
}
export function walletGroups(items:readonly SavedJCard[],catalog:readonly WalletCatalogCategory[]=[]){
 const groups=new Map<string,ReturnType<typeof walletCategory>&{count:number}>();
 for(const item of items){const c=walletCategory(item,catalog),previous=groups.get(c.key);groups.set(c.key,{...c,count:(previous?.count??0)+1});}
 return [...groups.values()].sort((a,b)=>a.key==="unavailable"?1:b.key==="unavailable"?-1:a.label.localeCompare(b.label,"es"));
}
const recent=(a:SavedJCard,b:SavedJCard)=>b.savedAt.localeCompare(a.savedAt)||a.targetId.localeCompare(b.targetId)||a.side.localeCompare(b.side);
export function walletResults(items:readonly SavedJCard[],options:{query:string;category:string;filter:"all"|"favorites";order:WalletOrder;privateGroup?:string;catalog?:readonly WalletCatalogCategory[]}){
 const terms=walletSearchKey(options.query).split(/\s+/).filter(Boolean);
 return items.filter(item=>{
  const category=walletCategory(item,options.catalog);
  if(options.category&&category.key!==options.category)return false;
  if(options.filter==="favorites"&&!item.favorite)return false;
  if(options.privateGroup&&!walletUnifiedGroups(item).some(g=>walletSearchKey(g)===options.privateGroup))return false;
  const text=walletSearchKey(item.title+" "+item.subtitle+" "+category.label+" "+category.shortLabel+" "+(item.note??"")+" "+(item.groups??[]).join(" ")+" "+(item.tags??[]).join(" ")+" "+(item.available?(item.side==="business"?"negocio empresarial":"personal profesional"):""));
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

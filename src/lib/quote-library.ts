import {CATALOG_FIELDS,MAX_MODULES,MAX_ENTRIES,PRICE_MODES,VISIBILITIES,catalogName,suggestedTemplates,CATEGORY_TEMPLATES,type CatalogModule,type CatalogEntry,type CatalogField,type PriceMode,type CatalogVisibility} from "./adaptive-catalog.ts";
import {MAX_TEMPLATES,validTemplate,type QuoteTemplate} from "./quote-templates.ts";
import {QUOTE_CURRENCIES,QUOTE_UNITS,QUOTE_MAX_LINES,quotePrice,type QuoteCurrency,type QuoteUnit,type QuoteLine} from "./manual-quote.ts";

export type PrivateCatalog={enabled:boolean;modules:CatalogModule[];rules:string};
export type QuoteLibrary={catalog:PrivateCatalog;templates:QuoteTemplate[]};
const obj=(v:unknown):v is Record<string,unknown>=>typeof v==="object"&&v!==null&&!Array.isArray(v);
const integer=(v:unknown):v is number=>typeof v==="number"&&Number.isSafeInteger(v)&&v>0;
const bounded=(v:unknown,max:number):v is string=>typeof v==="string"&&v.length<=max;
const flag=(v:unknown)=>v===undefined||typeof v==="boolean";
const fields=new Set<string>(CATALOG_FIELDS.map(f=>f.id));
const templateKeys=new Set(suggestedTemplates(Object.keys(CATEGORY_TEMPLATES)).map(t=>t.key));

/** Private configuration only. Visibility preferences never confer publication permission. */
export function parsePrivateCatalog(value:unknown):PrivateCatalog|null{
 if(!obj(value)||typeof value.enabled!=="boolean"||!bounded(value.rules,1000)||!Array.isArray(value.modules)||value.modules.length>MAX_MODULES)return null;
 const modules:CatalogModule[]=[],ids=new Set<number>();
 for(const m of value.modules){
  if(!obj(m)||!integer(m.id)||ids.has(m.id)||!bounded(m.name,48)||!catalogName(m.name)||typeof m.archived!=="boolean"
   ||!Array.isArray(m.fields)||m.fields.length>fields.size||!m.fields.every((field:unknown)=>typeof field==="string"&&fields.has(field))
   ||new Set(m.fields).size!==m.fields.length||!Array.isArray(m.entries)||m.entries.length>MAX_ENTRIES)return null;
  if(m.templateKey!==undefined&&(typeof m.templateKey!=="string"||!templateKeys.has(m.templateKey as NonNullable<CatalogModule["templateKey"]>)))return null;
  ids.add(m.id);
  const entries:CatalogEntry[]=[],entryIds=new Set<number>();
  for(const e of m.entries){
   if(!obj(e)||!integer(e.id)||entryIds.has(e.id)||!bounded(e.name,100)||!catalogName(e.name,100)||!obj(e.values)
    ||typeof e.mode!=="string"||!PRICE_MODES.includes(e.mode as PriceMode)
    ||typeof e.currency!=="string"||!QUOTE_CURRENCIES.includes(e.currency as QuoteCurrency)
    ||typeof e.visibility!=="string"||!VISIBILITIES.includes(e.visibility as CatalogVisibility)
    ||typeof e.humanReview!=="boolean"||!flag(e.showQuotePrice)||!flag(e.showPublicPrice))return null;
   const values:CatalogEntry["values"]={};
   for(const [key,v] of Object.entries(e.values)){
    if(!fields.has(key)||!bounded(v,key==="price"?12:500))return null;
    values[key as CatalogField]=v;
   }
   // Hidden field values remain private and survive editing; no implicit zero or conversion.
   entryIds.add(e.id);
   entries.push({id:e.id,name:e.name.trim(),values,mode:e.mode as PriceMode,currency:e.currency,visibility:e.visibility as CatalogVisibility,humanReview:e.humanReview,showQuotePrice:e.showQuotePrice===true,showPublicPrice:e.showPublicPrice===true});
  }
  modules.push({id:m.id,name:m.name.trim(),fields:[...m.fields] as CatalogField[],archived:m.archived,...(m.templateKey===undefined?{}:{templateKey:m.templateKey as NonNullable<CatalogModule["templateKey"]>}),entries});
 }
 return {enabled:value.enabled,modules,rules:value.rules};
}

export function parsePrivateTemplate(value:unknown):QuoteTemplate|null{
 if(!obj(value)||!bounded(value.id,80)||!value.id.trim()||!bounded(value.name,64)||typeof value.warranty!=="boolean"
 ||typeof value.conditions!=="boolean"||!Array.isArray(value.items)||!value.items.length||value.items.length>QUOTE_MAX_LINES)return null;
 const items:QuoteTemplate["items"]=[];
 for(const item of value.items){
  if(!obj(item)||!bounded(item.label,160)||!item.label.trim()||typeof item.unit!=="string"
   ||!QUOTE_UNITS.includes(item.unit as QuoteUnit)||!flag(item.showPrice))return null;
  items.push({label:item.label.trim(),unit:item.unit as QuoteUnit,showPrice:item.showPrice===true});
 }
 const result={id:value.id,name:value.name.trim(),items,warranty:value.warranty,conditions:value.conditions};
 return validTemplate(result)?result:null;
}
export function parseQuoteLibrary(value:unknown):QuoteLibrary|null{
 if(!obj(value)||!Array.isArray(value.templates)||value.templates.length>MAX_TEMPLATES)return null;
 const catalog=parsePrivateCatalog(value.catalog);
 if(!catalog)return null;
 const templates:QuoteTemplate[]=[],ids=new Set<string>();
 for(const input of value.templates){
  const t=parsePrivateTemplate(input);
  if(!t||ids.has(t.id))return null;
  ids.add(t.id);templates.push(t);
 }
 return {catalog,templates};
}

/** Prepare a user-reviewed line from an explicitly selected private catalog entry.
 * No quantity, unit, currency conversion, public price preference, costs or conditions inferred.
 * Only a fixed same-currency price is a suggestion; all other modes need manual entry.
 */
export function prepareCatalogQuoteLine(catalog:PrivateCatalog,moduleId:number,entryId:number,lineId:number,unit:QuoteUnit,currency:QuoteCurrency):QuoteLine|null{
 if(!catalog.enabled||!integer(lineId)||!QUOTE_UNITS.includes(unit)||!QUOTE_CURRENCIES.includes(currency))return null;
 const module=catalog.modules.find(m=>m.id===moduleId&&!m.archived);
 const entry=module?.entries.find(e=>e.id===entryId);
 if(!module||!entry)return null;
 const candidate=entry.values.price??"";
 const price=module.fields.includes("price")&&entry.mode==="fixed"&&entry.currency===currency&&!entry.humanReview&&quotePrice(candidate)!==null?candidate:"";
 return {id:lineId,description:entry.name,quantity:"",unit,price,showPrice:price!==""&&entry.showQuotePrice===true};
}

/** In-memory catalog state shared with the future persistence boundary. */
export function createPrivateCatalog():PrivateCatalog{
 return {enabled:false,modules:[],rules:""};
}
export function setPrivateCatalogEnabled(catalog:PrivateCatalog,enabled:boolean):PrivateCatalog{
 return catalog.enabled===enabled?catalog:{...catalog,enabled};
}
export function nextCatalogId(modules:readonly CatalogModule[]):number{
 let max=0;
 for(const module of modules){
  max=Math.max(max,module.id);
  for(const entry of module.entries)max=Math.max(max,entry.id);
 }
 return max+1;
}
/** Validate only the edited module; do not copy/parse the entire catalog on each edit. */
export function savePrivateCatalogModule(catalog:PrivateCatalog,module:CatalogModule):PrivateCatalog{
 if(!catalog.enabled)return catalog;
 const current=catalog.modules.find(m=>m.id===module.id);
 if(!current&&catalog.modules.length>=MAX_MODULES)return catalog;
 // Module editing never replaces entries; always retain the current content.
 const candidate={...module,entries:current?.entries??[]};
 const parsed=parsePrivateCatalog({enabled:true,modules:[candidate],rules:""});
 if(!parsed)return catalog;
 const clean=parsed.modules[0];
 const saved={...clean,entries:current?.entries??[]};
 return {...catalog,modules:current?catalog.modules.map(m=>m.id===saved.id?saved:m):[...catalog.modules,saved]};
}
export function savePrivateCatalogEntry(catalog:PrivateCatalog,moduleId:number,entry:CatalogEntry):PrivateCatalog{
 if(!catalog.enabled)return catalog;
 const module=catalog.modules.find(m=>m.id===moduleId);
 if(!module||module.archived)return catalog;
 const existing=module.entries.some(e=>e.id===entry.id);
 if(!existing&&module.entries.length>=MAX_ENTRIES)return catalog;
 if(module.fields.includes("price")&&!["free","custom","commission"].includes(entry.mode)&&quotePrice(entry.values.price??"")===null)return catalog;
 const parsed=parsePrivateCatalog({enabled:true,modules:[{...module,entries:[entry]}],rules:""});
 if(!parsed)return catalog;
 const clean=parsed.modules[0].entries[0];
 return {...catalog,modules:catalog.modules.map(m=>m.id===moduleId?{...m,entries:existing?m.entries.map(e=>e.id===clean.id?clean:e):[...m.entries,clean]}:m)};
}

/** Transport contract only. Server derives owner from verified credentials.
 * A page contains metadata, never other modules' entries, private rules or costs.
 * Each write must compare revision and be atomic, scoped and idempotent.
 * No repository is instantiated until the storage/API is authorized.
 */
export type LibrarySettings=Pick<PrivateCatalog,"enabled"|"rules">&{moduleOrder:number[]};
export type CatalogModuleSummary=Omit<CatalogModule,"entries">&{entryCount:number;revision:number};
export type LibraryPage<T>={items:T[];nextCursor:string|null};
export type VersionedLibraryItem<T>={revision:number;value:T};
export interface PrivateQuoteLibraryRepository{
 readSettings():Promise<VersionedLibraryItem<LibrarySettings>>;
 listModules(cursor:string|null,limit:number):Promise<LibraryPage<CatalogModuleSummary>>;
 readModule(id:number):Promise<VersionedLibraryItem<CatalogModule>|null>;
 listTemplates(cursor:string|null,limit:number):Promise<LibraryPage<Pick<QuoteTemplate,"id"|"name">>>;
 readTemplate(id:string):Promise<VersionedLibraryItem<QuoteTemplate>|null>;
}

/** Stable item IDs + expected revision make retries safe without a growing payload log.
 * expectedRevision 0 creates an item; updates require the last acknowledged revision.
 * A superseded retry is a conflict, not an automatic overwrite.
 */
export type LibraryWrite=
 |{kind:"settings";item:"settings";expectedRevision:number;operationId:string;value:LibrarySettings}
 |{kind:"module";item:string;expectedRevision:number;operationId:string;value:CatalogModule}
 |{kind:"template";item:string;expectedRevision:number;operationId:string;value:QuoteTemplate};
export interface WritablePrivateQuoteLibraryRepository extends PrivateQuoteLibraryRepository{
 save(command:LibraryWrite):Promise<VersionedLibraryItem<LibraryWrite["value"]>>;
 remove(command:LibraryDelete):Promise<boolean>;
}

export type LibraryDelete={kind:"module"|"template";item:string;expectedRevision:number;operationId:string};
export function parseLibrarySettings(value:unknown):LibrarySettings|null{
 if(!obj(value)||typeof value.enabled!=="boolean"||!bounded(value.rules,1000))return null;
 const order=value.moduleOrder===undefined?[]:value.moduleOrder;
 if(!Array.isArray(order)||order.length>MAX_MODULES||!order.every(integer)||new Set(order).size!==order.length)return null;
 return {enabled:value.enabled,rules:value.rules,moduleOrder:[...order]};
}
/** Apply the saved visual order after receiving bounded metadata pages; stale IDs are ignored. */
export function orderCatalogModules<T extends {id:number}>(items:readonly T[],order:readonly number[]):T[]{
 const rank=new Map(order.map((id,index)=>[id,index]));
 return [...items].sort((a,b)=>(rank.get(a.id)??Infinity)-(rank.get(b.id)??Infinity)||a.id-b.id);
}

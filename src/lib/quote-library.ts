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

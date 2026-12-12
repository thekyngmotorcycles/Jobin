/** Typed catalog preview shared by category templates; names never grant authority. */
export const CATALOG_FIELDS=[
 {id:"description",label:"Descripción"},{id:"price",label:"Precio y moneda"},{id:"quantity",label:"Cantidad y unidad"},
 {id:"duration",label:"Duración"},{id:"materials",label:"Materiales"},{id:"conditions",label:"Condiciones"},
 {id:"warranty",label:"Garantía"},{id:"recurrence",label:"Periodicidad"},{id:"rights",label:"Derechos de uso"},
 {id:"deliverables",label:"Entregables"},{id:"internal",label:"Costes y proveedores (privado)"}
] as const;
export type CatalogField=typeof CATALOG_FIELDS[number]["id"];
export const PRICE_MODES=["fixed","hour","session","project","event","package","recurring","free","custom","commission"] as const;
export type PriceMode=typeof PRICE_MODES[number];
export const PRICE_LABELS:Record<PriceMode,string>={fixed:"Fijo",hour:"Hora",session:"Sesión",project:"Proyecto",event:"Evento",package:"Paquete",recurring:"Periódico",free:"Gratis",custom:"A consultar",commission:"Comisión"};
export const VISIBILITIES=["private","conditional","public"] as const;
export type CatalogVisibility=typeof VISIBILITIES[number];
export const VISIBILITY_LABELS:Record<CatalogVisibility,string>={private:"Privado",conditional:"Bajo consulta",public:"Público"};
export const MAX_MODULES=32,MAX_ENTRIES=40;
export const BASIC_FIELDS:readonly CatalogField[]=["description","price","conditions"];
const technical=["diagnostics","repairs","materials","equipment","labor","warranty"] as const;
const professional=["consults","services","projects","fees","conditions"] as const;
const creative=["creative","events","projects","rights","conditions"] as const;
const care=["sessions","consults","packages","plans","conditions"] as const;
const commercial=["services","packages","events","fees","conditions"] as const;
const transport=["trips","services","fees","conditions"] as const;
export const CATEGORY_TEMPLATES={
 business:professional,agriculture:commercial,arts:creative,automotive:technical,aviation:technical,
 beauty:care,climate:technical,commerce:commercial,construction:technical,sports:care,design:creative,education:care,
 railway:technical,hospitality:commercial,hotels:commercial,industry:technical,engineering:professional,logistics:transport,
 maintenance:technical,heavy_equipment:technical,maritime:technical,fashion:creative,motorcycles:technical,refrigeration:technical,
 health:care,animals:care,security:[],legal:professional,technology:professional,transport:transport
} as const;
export type CategoryCode=keyof typeof CATEGORY_TEMPLATES;
type TemplateKey=typeof technical[number]|typeof professional[number]|typeof creative[number]|typeof care[number]|typeof commercial[number]|typeof transport[number];
const templates:Record<TemplateKey,{name:string;fields:readonly CatalogField[]}>={
 diagnostics:{name:"Diagnósticos",fields:["description","price","duration","conditions"]},
 repairs:{name:"Servicios y reparaciones",fields:["description","price","materials","conditions","warranty"]},
 materials:{name:"Materiales y repuestos",fields:["description","price","quantity","internal"]},
 equipment:{name:"Equipos",fields:["description","price","quantity","warranty","internal"]},
 labor:{name:"Mano de obra",fields:["description","price","duration","conditions"]},
 warranty:{name:"Garantías",fields:["description","conditions","warranty"]},
 consults:{name:"Consultas",fields:["description","price","duration","conditions"]},
 services:{name:"Servicios",fields:BASIC_FIELDS},
 projects:{name:"Proyectos",fields:["description","price","deliverables","duration","conditions"]},
 fees:{name:"Honorarios",fields:BASIC_FIELDS},
 conditions:{name:"Condiciones",fields:["description","conditions"]},
 creative:{name:"Obras y encargos",fields:["description","price","deliverables","rights","conditions"]},
 events:{name:"Eventos",fields:["description","price","duration","conditions"]},
 rights:{name:"Derechos de uso",fields:["description","price","rights","conditions"]},
 sessions:{name:"Sesiones",fields:["description","price","duration","conditions"]},
 packages:{name:"Paquetes",fields:["description","price","quantity","conditions"]},
 plans:{name:"Planes",fields:["description","price","recurrence","conditions"]},
 trips:{name:"Traslados",fields:["description","price","quantity","duration","conditions"]}
};
export type CatalogEntry={id:number;name:string;values:Partial<Record<CatalogField,string>>;mode:PriceMode;currency:string;visibility:CatalogVisibility;humanReview:boolean;showQuotePrice?:boolean;showPublicPrice?:boolean};
export type CatalogModule={id:number;name:string;fields:CatalogField[];archived:boolean;templateKey?:TemplateKey;entries:CatalogEntry[]};
export function knownCategory(code:string):code is CategoryCode{return Object.prototype.hasOwnProperty.call(CATEGORY_TEMPLATES,code);}
export function suggestedTemplates(codes:readonly string[]){
 const keys=new Set<TemplateKey>();
 for(const code of codes)if(knownCategory(code))for(const key of CATEGORY_TEMPLATES[code])keys.add(key);
 return [...keys].map(key=>({key,name:templates[key].name,fields:[...templates[key].fields]}));
}
export function catalogName(value:string,max=48){const name=value.trim();return name&&name.length<=max?name:null;}
export function canDeleteModule(module:CatalogModule){return module.entries.length===0;}
export function reorderModules(modules:CatalogModule[],id:number,delta:-1|1){
 const from=modules.findIndex(m=>m.id===id),to=from+delta;
 if(from<0||to<0||to>=modules.length)return modules;
 const result=[...modules];[result[from],result[to]]=[result[to],result[from]];return result;
}
/** The public projection is intentionally an allowlist. No internal values or hidden fields. */
export function publishedPreview(module:CatalogModule){
 if(module.archived)return [];
 return module.entries.filter(entry=>entry.visibility==="public").map(entry=>({id:entry.id,name:entry.name,
  description:module.fields.includes("description")?entry.values.description??"": "",
  price:module.fields.includes("price")&&entry.showPublicPrice===true&&!entry.humanReview&&entry.mode!=="custom"&&entry.mode!=="commission"?(entry.mode==="free"?"Gratis":entry.currency+" "+(entry.values.price??"")):"Pendiente de aprobación o consulta"}));
}

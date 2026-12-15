import {orderCatalogModules,prepareCatalogQuoteLine,type CatalogModuleSummary,type PrivateQuoteLibraryRepository} from "./quote-library.ts";
import type {CatalogModule} from "./adaptive-catalog.ts";
import type {QuoteCurrency,QuoteUnit,QuoteLine} from "./manual-quote.ts";

/** Called only when the existing catalog sheet opens. Metadata is bounded; no entry fan-out. */
export async function loadQuoteCatalogPicker(repository:PrivateQuoteLibraryRepository):Promise<{enabled:boolean;modules:CatalogModuleSummary[]}>{
 const settings=await repository.readSettings();
 if(!settings.value.enabled)return {enabled:false,modules:[]};
 const page=await repository.listModules(null,32);
 return {enabled:true,modules:orderCatalogModules(page.items.filter(m=>!m.archived),settings.value.moduleOrder)};
}
export async function loadQuoteCatalogModule(repository:PrivateQuoteLibraryRepository,id:number):Promise<CatalogModule|null>{
 const result=await repository.readModule(id);
 return result&&result.value.id===id&&!result.value.archived?result.value:null;
}
/** Explicitly selected unit; blank quantity and reviewed price. No copied internal values. */
export function selectQuoteCatalogEntry(module:CatalogModule,entryId:number,lineId:number,unit:QuoteUnit,currency:QuoteCurrency):QuoteLine|null{
 return prepareCatalogQuoteLine({enabled:true,modules:[module],rules:""},module.id,entryId,lineId,unit,currency);
}

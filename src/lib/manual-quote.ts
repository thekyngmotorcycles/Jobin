/** Deterministic, bounded arithmetic for a local demonstration. The server will own final quotes. */
export const QUOTE_CURRENCIES=["USD","ARS","EUR","MXN","PEN","BRL"] as const;
export type QuoteCurrency=typeof QUOTE_CURRENCIES[number];
export const QUOTE_UNITS=["unidad","hora","servicio","metro","m²","kg","lote","sesión","consulta","proyecto","evento","paquete","mes","día","viaje","km"] as const;
export type QuoteUnit=typeof QUOTE_UNITS[number];
export const QUOTE_MAX_LINES=50;
export type QuoteLine={id:number;description:string;quantity:string;unit:QuoteUnit;price:string;showPrice?:boolean};
export type QuoteTotals={subtotal:number;discount:number;tax:number;total:number};
/** No grouping, exponent notation, negatives or implicit rounding of input. Accept decimal comma or dot. */
function scaled(value:string,places:number,max:number):number|null{
 const input=value.trim().replace(",",".");
 if(!new RegExp("^[0-9]+(?:\\.[0-9]{1,"+places+"})?$").test(input)||input.length>16)return null;
 const [whole,fraction=""]=input.split(".");
 const integer=Number(whole)*10**places+Number(fraction.padEnd(places,"0"));
 return Number.isSafeInteger(integer)&&integer<=max?integer:null;
}
export function quoteQuantity(value:string){const n=scaled(value,3,1000000);return n!==null&&n>0?n:null;}
export function quotePrice(value:string){return scaled(value,2,10000000);}
export function quotePercent(value:string){return scaled(value,2,10000);}
export function quoteLineAmount(line:QuoteLine):number|null{
 const quantity=quoteQuantity(line.quantity),price=quotePrice(line.price);
 if(!line.description.trim()||line.description.length>160||!QUOTE_UNITS.includes(line.unit)||quantity===null||price===null)return null;
 return Math.floor((quantity*price+500)/1000);
}
export function quoteTotals(lines:readonly QuoteLine[],discount:string,tax:string):QuoteTotals|null{
 if(lines.length>QUOTE_MAX_LINES)return null;
 const d=quotePercent(discount),t=quotePercent(tax);
 if(d===null||t===null)return null;
 let subtotal=0;
 for(const line of lines){const amount=quoteLineAmount(line);if(amount===null)return null;subtotal+=amount;}
 const rebate=Math.floor((subtotal*d+5000)/10000);
 const net=subtotal-rebate;
 const taxes=Math.floor((net*t+5000)/10000);
 return {subtotal,discount:rebate,tax:taxes,total:net+taxes};
}
export function formatQuoteMoney(cents:number,currency:QuoteCurrency){
 return currency+" "+(cents/100).toFixed(2);
}

/** Display preferences do not affect arithmetic. Only explicitly selected prices enter the client projection. */
export const QUOTE_PRICE_MODES=["total","detail","custom"] as const;
export type QuotePriceMode=typeof QUOTE_PRICE_MODES[number];
export const QUOTE_PRICE_LABELS:Record<QuotePriceMode,string>={total:"Solo total",detail:"Desglose",custom:"Personalizado"};
export function linePriceVisible(line:QuoteLine,mode:QuotePriceMode){
 return mode==="detail"||(mode==="custom"&&line.showPrice===true);
}
export function quoteCustomerPreview(lines:readonly QuoteLine[],discount:string,tax:string,currency:QuoteCurrency,mode:QuotePriceMode){
 const totals=quoteTotals(lines,discount,tax);
 if(!totals||!lines.length||!QUOTE_PRICE_MODES.includes(mode)||!QUOTE_CURRENCIES.includes(currency))return null;
 return {currency,lines:lines.map(line=>({
  id:line.id,description:line.description,quantity:line.quantity,unit:line.unit,
  ...(linePriceVisible(line,mode)?{unitPrice:formatQuoteMoney(quotePrice(line.price)!,currency),amount:formatQuoteMoney(quoteLineAmount(line)!,currency)}:{})
 })),total:formatQuoteMoney(totals.total,currency),
 ...(lines.every(line=>linePriceVisible(line,mode))?{breakdown:{subtotal:formatQuoteMoney(totals.subtotal,currency),discount:formatQuoteMoney(totals.discount,currency),tax:formatQuoteMoney(totals.tax,currency)}}:{})};
}

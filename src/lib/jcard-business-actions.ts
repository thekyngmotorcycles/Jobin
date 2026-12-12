import type {BusinessCardData} from "./jcard";
import type {JCardVisibility} from "./jcard-visibility";
import {businessPhoneLabel} from "./jcard-review-display.ts";

/** Presentation-only actions for business contacts already visible on the card. */
export function businessContactEmails(primary?:string|null,secondary?:string|null){
 return [...new Set([primary,secondary].map(value=>value?.trim()??"").filter(Boolean))];
}
export function businessEmailUri(email:string){
 return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)? "mailto:"+encodeURIComponent(email):null;
}
export function businessPhoneUris(number:string,location?:string|null){
 const value=number.trim();
 if(!/^\+?[\d\s().-]+$/.test(value))return {call:null,whatsapp:null};
 const digits=value.replace(/\D/g,"");
 if(digits.length<7||digits.length>15)return {call:null,whatsapp:null};
 const call="tel:"+(value.startsWith("+")?"+":"")+digits;
 // WhatsApp requires international digits. A US state at the end of a declared
 // address (or an explicit USA/United States) permits unambiguous NANP local input.
 const usa=/\b(?:USA|United States|Estados Unidos)\b/i.test(location?.trim()??"")||/(?:^|[\s,])(?:AL|AK|AZ|AR|CA|CO|CT|DE|DC|FL|GA|HI|ID|IL|IN|IA|KS|KY|LA|ME|MD|MA|MI|MN|MS|MO|MT|NE|NV|NH|NJ|NM|NY|NC|ND|OH|OK|OR|PA|RI|SC|SD|TN|TX|UT|VT|VA|WA|WV|WI|WY)(?:\s+\d{5}(?:-\d{4})?)?\s*$/.test(location?.trim()??"");
 const international=value.startsWith("+")&&/^[1-9]\d{6,14}$/.test(digits)?digits:
  /^1[2-9]\d{2}[2-9]\d{6}$/.test(digits)?digits:
  usa&&/^[2-9]\d{2}[2-9]\d{6}$/.test(digits)?"1"+digits:null;
 return {call,whatsapp:international?"https://wa.me/"+international:null};
}
/** This face gets only the card data already granted to its viewer. */
export function visibleBusinessCardContacts(business:BusinessCardData|undefined,visibility:JCardVisibility){
 const location=business?.location?.trim()||null;
 const emails=visibility.business_show_email?businessContactEmails(business?.email,business?.emailSecondary).flatMap(email=>{
  const uri=businessEmailUri(email);
  return uri?[{email,uri}]:[];
 }):[];
 const phones=visibility.business_show_phone?[
  {number:business?.phone,label:business?.phoneLabel},
  {number:business?.phoneSecondary,label:business?.phoneSecondaryLabel},
 ].flatMap(({number,label})=>{
  if(!number?.trim())return [];
  const uris=businessPhoneUris(number,location);
  return uris.call?[{number:number.trim(),label:businessPhoneLabel(label),call:uris.call,whatsapp:uris.whatsapp}]:[];
 }):[];
 const map=location?"https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(location):null;
 return {emails,phones,location,map};
}

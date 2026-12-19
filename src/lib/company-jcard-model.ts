/** View-only JCard state. This module deliberately has no workspace selector,
 * membership mutation, auth or operating permissions. */
export type LinkedCompanyCard={id:string;name:string;handle:string;category:string|null;public_link:boolean};
export type CardFace={side:"personal"}|{side:"business";companyId:string};
export type CompanyCardIndex={items:LinkedCompanyCard[];primaryId:string|null;nextCursor:string|null};
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
export function parseCompanyCardIndex(value:unknown):CompanyCardIndex|null{
 if(!value||typeof value!=="object")return null;
 const v=value as CompanyCardIndex;
 if(!Array.isArray(v.items)||!v.items.every(x=>x&&typeof x.id==="string"&&uuid.test(x.id)&&typeof x.name==="string"&&typeof x.handle==="string"&&(x.category===null||typeof x.category==="string")&&typeof x.public_link==="boolean")||
 (v.primaryId!==null&&(typeof v.primaryId!=="string"||!uuid.test(v.primaryId)))||(v.nextCursor!==null&&(typeof v.nextCursor!=="string"||!uuid.test(v.nextCursor)))||new Set(v.items.map(x=>x.id)).size!==v.items.length)return null;
 return v;
}
export function initialCompanyFace(index:CompanyCardIndex):CardFace{
 return index.primaryId?{side:"business",companyId:index.primaryId}:{side:"personal"};
}
/** Flip preserves the selected business externally; a swipe moves only the
 * rendered face and never the authenticated/operational identity. */
export function swipeCompanyFace(face:CardFace,ids:readonly string[],direction:-1|1):CardFace{
 if(face.side!=="business"||ids.length<2)return face;
 const position=ids.indexOf(face.companyId);
 if(position<0)return face;
 const next=position+direction;
 return next<0||next>=ids.length?face:{side:"business",companyId:ids[next]};
}

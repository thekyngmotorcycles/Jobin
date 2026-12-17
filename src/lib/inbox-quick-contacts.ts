const accountId=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const MAX_INBOX_FAVORITES=5;
export type QuickContact={id:string;name:string;interactions:number;lastAt:string};

export function inboxFavoriteIds(value:unknown):string[]{
 return Array.isArray(value)?[...new Set(value.filter((id):id is string=>typeof id==="string"&&accountId.test(id)))].slice(0,MAX_INBOX_FAVORITES):[];
}
export function changeInboxFavorite(ids:string[],peer:string){
 const current=inboxFavoriteIds(ids);
 if(current.includes(peer))return current.filter(id=>id!==peer);
 if(current.length>=MAX_INBOX_FAVORITES)throw Error("Desfija un favorito antes de agregar otro.");
 return inboxFavoriteIds([peer,...current]);
}
export function rankInboxContacts(contacts:QuickContact[],favoriteIds:string[],blocked:ReadonlySet<string>){
 const allowed=new Map(contacts.filter(contact=>!blocked.has(contact.id)).map(contact=>[contact.id,contact]));
 const pinned=inboxFavoriteIds(favoriteIds).flatMap(id=>allowed.has(id)?[allowed.get(id)!]:[]);
 const rest=[...allowed.values()].filter(contact=>contact.interactions>0&&!favoriteIds.includes(contact.id))
  .sort((a,b)=>b.interactions-a.interactions||b.lastAt.localeCompare(a.lastAt)||a.id.localeCompare(b.id));
 return [...pinned,...rest].slice(0,MAX_INBOX_FAVORITES);
}
export function matchesInboxSearch(query:string,...fields:(string|null|undefined)[]){
 const normalize=(value:string)=>value.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase();
 const text=normalize(fields.filter(Boolean).join(" "));
 return normalize(query.trim()).split(/\s+/).every(term=>text.includes(term));
}

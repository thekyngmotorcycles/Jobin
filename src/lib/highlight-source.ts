/** Navigation eligibility, not a grant to read or generate a clip. */
export function highlightSourceId(value:unknown):value is string{
 return typeof value==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}
type Source={id:string;creator_id:string;kind:string;status:string};
export function ownedEndedLive<T extends Source>(items:readonly T[],id:unknown,owner:string):T|null{
 if(!owner||!highlightSourceId(id))return null;
 return items.find(item=>item.id===id&&item.creator_id===owner&&item.kind==="live"&&item.status==="ended")??null;
}

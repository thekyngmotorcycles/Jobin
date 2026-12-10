/** Only catalog-confirmed public media can produce a share link.
 * The link always re-enters the authenticated app route, never a provider URL. */
export function publicWorkMediaLink(media:{id:string;creatorId:string;kind:"live"|"video"},catalog:readonly {id:string;creator_id:string;kind:"live"|"video"}[]):string|null{
 if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(media.id))return null;
 if(!catalog.some(item=>item.id===media.id&&item.creator_id===media.creatorId&&item.kind===media.kind))return null;
 return "jobin://work-media/"+encodeURIComponent(media.id);
}

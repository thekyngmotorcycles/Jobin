/** Limit the persistent native pilot to first photos near the top of the feed.
 * Content, signed URLs and visibility are never restored from this cache. */
export const HOME_PUBLIC_CACHE_ROWS=6;
const uuid="[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}";
const file=new RegExp("^(?:"+uuid+"|[0-9]{10,16}-[a-z0-9]{6,24})[.](?:jpg|jpeg|png|webp)$","i");

export function homePublicPhotoSource(uri:string,backend:string,author:string,viewer:string,session:string,now=Date.now()){
 if(!new RegExp("^"+uuid+"$","i").test(author)||!new RegExp("^"+uuid+"$","i").test(viewer))return null;
 if(!session.startsWith("jobeen.session.started.v3."+viewer+".")||
    !new RegExp("^"+uuid+"$","i").test(session.slice(-36))||session.length!=="jobeen.session.started.v3.".length+73)return null;
 try{
  const source=new URL(uri),origin=new URL(backend);
  if(source.protocol!=="https:"||source.origin!==origin.origin||source.username||source.password||source.search||source.hash)return null;
  const prefix="/storage/v1/object/public/photo-posts/"+author+"/";
  if(!source.pathname.startsWith(prefix)||!file.test(source.pathname.slice(prefix.length)))return null;
  return {uri,cacheKey:"home-public-photo-v1:"+session+":"+Math.floor(now/86_400_000)+":"+uri};
 }catch{return null;}
}

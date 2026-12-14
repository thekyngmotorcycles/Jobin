import type {Href} from "expo-router";

const idPattern=/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

function sharedDetailEntry(pathname:string):Href|null{
 const detail=/^(\/post|\/jshop\/item)\/([^/]+)$/.exec(pathname);
 if(detail&&detail[2].length===36&&idPattern.test(detail[2])){
  const id=detail[2].toLowerCase();
  return detail[1]==="/post"?{pathname:"/post/[id]",params:{id}}:{pathname:"/jshop/item/[id]",params:{id}};
 }
 return null;
}

/** Recover only the two detail links Jobin itself shares on installed Android. */
export function androidSharedDetailEntry(url:string|null):Href|null{
 if(!url)return null;
 const match=/^jobin:\/\/\/?([^?#]+)$/.exec(url);
 if(!match||match[0]!==url)return null;
 return sharedDetailEntry("/"+match[1]);
}

/** Reopen only supported browse entries, after the existing session check. */
export function webBrowseEntry(pathname:string,search:string):Href|null{
 if(pathname==="/jshop/map"||pathname==="/jshop/recent")return pathname;
 const detail=sharedDetailEntry(pathname);
 if(detail)return detail;
 if(pathname!=="/jcard")return null;
 const query=new URLSearchParams(search),user=query.get("user");
 if(!user||query.getAll("user").length!==1||!idPattern.test(user))return null;
 return {pathname:"/jcard",params:{user,...(query.get("card")==="business"?{card:"business"}:{})}};
}

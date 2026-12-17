import AsyncStorage from "@react-native-async-storage/async-storage";
import {assertMessageScope,type MessageScope} from "./message-session";
import {inboxFavoriteIds,changeInboxFavorite} from "./inbox-quick-contacts";
import {serializePrivateWrite} from "./private-write-queue";

const key=(scope:MessageScope)=>"jobin.inbox.favorites.v1."+scope.owner;
export async function readInboxFavorites(scope:MessageScope){
 await assertMessageScope(scope);
 const raw=await AsyncStorage.getItem(key(scope));
 await assertMessageScope(scope);
 return raw?inboxFavoriteIds(JSON.parse(raw)):[];
}
export function toggleInboxFavorite(scope:MessageScope,peer:string){
 return serializePrivateWrite(key(scope),async()=>{
  const next=changeInboxFavorite(await readInboxFavorites(scope),peer);
  await assertMessageScope(scope);
  await AsyncStorage.setItem(key(scope),JSON.stringify(next));
  await assertMessageScope(scope);
  return next;
 });
}

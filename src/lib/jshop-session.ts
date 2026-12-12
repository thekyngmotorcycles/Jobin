import {createBusinessSessionMemory} from "./business-session-memory";
import {assertMessageScope,type MessageScope} from "./message-session";
import {sessionExitFence} from "./session-exit-fence";
import {sessionMarkerKey} from "./session-lifetime";
import {supabase} from "./supabase";
import {DEFAULT_JSHOP_FILTERS,type JShopFilters} from "./jshop-model";
import {rememberJShopId} from "./jshop-session-core";

export type JShopBrowseState={filters:JShopFilters;view:"grid"|"list";offset:number};
export const DEFAULT_JSHOP_BROWSE:JShopBrowseState={filters:DEFAULT_JSHOP_FILTERS,view:"grid",offset:0};
const catalogue=createBusinessSessionMemory<JShopBrowseState>();
const recent=createBusinessSessionMemory<readonly string[]>();

function clear(){
 catalogue.clear();
 recent.clear();
}

let observed:string|null=null;
supabase?.auth.onAuthStateChange((event,session)=>{
 let next:string|null=null;
 try{if(session)next=sessionMarkerKey(session.user.id,session.access_token);}catch{/* Invalid credentials carry no history. */}
 if(next!==observed||event==="SIGNED_OUT")clear();
 observed=next;
});
sessionExitFence.subscribe(()=>{if(sessionExitFence.current())clear();});

export function readJShopBrowse(scope:MessageScope){
 return catalogue.read(scope)??DEFAULT_JSHOP_BROWSE;
}
export function saveJShopBrowse(scope:MessageScope,value:JShopBrowseState){
 sessionExitFence.assertOpen(scope.session);
 catalogue.write(scope,value);
}
/** Called after the detail screen commits an authorized server listing. */
export function recordJShopView(scope:MessageScope,id:string){
 sessionExitFence.assertOpen(scope.session);
 recent.write(scope,rememberJShopId(recent.read(scope)??[],id));
}
export async function readJShopViews(scope:MessageScope){
 await assertMessageScope(scope);
 return [...(recent.read(scope)??[])];
}

import {supabase} from "./supabase";
import {sessionMarkerKey} from "./session-lifetime";
import {sessionExitFence} from "./session-exit-fence";
import {assertMessageScope,type MessageScope} from "./message-session";
import {createBusinessSessionMemory} from "./business-session-memory";
import type {SharedCover} from "./jcard-shared-cover";
import type {EmploymentEntry} from "./me";
import type {JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";

import type {JCardEngraving,JCardEngravingSide} from "../theme/jcard-engraving";

export type OwnAppearancePair={personal:JCardPremiumBackgroundId;business:JCardPremiumBackgroundId;engravings?:Partial<Record<JCardEngravingSide,JCardEngraving>>};
export type OwnCounts={followers:number|null;contacts:number};
export type OwnHistorySummary={rows:EmploymentEntry[];contactsAvailable:false;reviewPending:boolean};
const counts=createBusinessSessionMemory<OwnCounts>();
const history=createBusinessSessionMemory<OwnHistorySummary>();
const cover=createBusinessSessionMemory<SharedCover>();
const appearance=createBusinessSessionMemory<OwnAppearancePair>();
let observed:string|null=null;
function clear(){cover.clear();appearance.clear();counts.clear();history.clear();}
supabase?.auth.onAuthStateChange((event,session)=>{
 let next:string|null=null;
 try{if(session)next=sessionMarkerKey(session.user.id,session.access_token);}catch{/* fail closed */}
 if(next!==observed||event==="SIGNED_OUT")clear();
 observed=next;
});
sessionExitFence.subscribe(()=>{if(sessionExitFence.current())clear();});
async function own(target:string,scope:MessageScope){
 if(target!==scope.owner)throw Error("La cuenta cambió.");
 await assertMessageScope(scope);
}
export async function readOwnCoverMemory(target:string,scope:MessageScope){await own(target,scope);return cover.read(scope);}
export async function rememberOwnCover(target:string,scope:MessageScope,value:SharedCover){await own(target,scope);cover.write(scope,value);}
export async function readOwnAppearanceMemory(target:string,scope:MessageScope){await own(target,scope);return appearance.read(scope);}
export async function rememberOwnAppearance(target:string,scope:MessageScope,value:OwnAppearancePair){await own(target,scope);appearance.write(scope,value);}
export async function updateOwnAppearanceMemory(target:string,scope:MessageScope,side:JCardEngravingSide,id:JCardPremiumBackgroundId,engraving?:JCardEngraving){
 await own(target,scope);const current=appearance.read(scope);if(current)appearance.write(scope,{...current,[side]:id,...(engraving!==undefined&&{engravings:{...current.engravings,[side]:engraving}})});
}

export async function readOwnCountsMemory(target:string,scope:MessageScope){await own(target,scope);return counts.read(scope);}
export async function rememberOwnCounts(target:string,scope:MessageScope,value:OwnCounts){await own(target,scope);counts.write(scope,value);}
export async function readOwnHistoryMemory(target:string,scope:MessageScope){await own(target,scope);return history.read(scope);}
export async function rememberOwnHistory(target:string,scope:MessageScope,value:{rows:EmploymentEntry[];reviewPending:boolean}){
 await own(target,scope);
 history.write(scope,{rows:value.rows.map(({address,contact,...row})=>row),contactsAvailable:false,reviewPending:value.reviewPending});
}

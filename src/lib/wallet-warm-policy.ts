export const WALLET_TOTAL_LIMIT=250;
export const WALLET_FAVORITE_LIMIT=100;
export const WALLET_RETENTION_DAYS=180;
export const WALLET_WARNING_DAYS=15;
// Preview-only stale-while-revalidate, never authority for opening or contacts.
export const WALLET_REFRESH_MS=60_000;
export const WALLET_PREVIEW_TTL_MS=120_000;
export const WALLET_PRELOAD_DELAY_MS=1800;
export function walletPreviewFresh(verifiedAt:number,now=Date.now(),maxAge=WALLET_PREVIEW_TTL_MS){
 return Number.isFinite(verifiedAt)&&now>=verifiedAt&&now-verifiedAt<maxAge;
}
export function walletInactiveDays(item:{savedAt:string;lastOpenedAt?:string|null},now=Date.now()){
 const start=Math.max(Date.parse(item.savedAt),item.lastOpenedAt?Date.parse(item.lastOpenedAt):0);
 return Number.isFinite(start)?Math.max(0,(now-start)/86400000):0;
}

/** Cache only unsigned HTTPS public Storage objects, never signed or private URLs. */
export function isPublicWalletImage(uri:string){
 try{const u=new URL(uri);return u.protocol==="https:"&&!u.username&&!u.password&&!u.search&&!u.hash&&u.pathname.includes("/storage/v1/object/public/");}catch{return false;}
}

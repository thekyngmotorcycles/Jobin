export function rememberJShopId(ids:readonly string[],id:string){
 return [id,...ids.filter(previous=>previous!==id)].slice(0,50);
}

/** Group by rows so the native list can stay mounted when switching layouts. */
export function jshopCatalogueRows<T>(items:readonly T[],grid:boolean):T[][]{
 const columns=grid?2:1,rows:T[][]=[];
 for(let i=0;i<items.length;i+=columns)rows.push(items.slice(i,i+columns));
 return rows;
}

/** Seller searches need hydrated labels; scroll restores need the complete catalogue. */
export function jshopMayShowCatalogPreview(query:string,restoreOffset:number|null){
 return !query.trim()&&!(restoreOffset!==null&&restoreOffset>0);
}

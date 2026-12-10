export function rememberJShopId(ids:readonly string[],id:string){
 return [id,...ids.filter(previous=>previous!==id)].slice(0,50);
}

/** Group by rows so the native list can stay mounted when switching layouts. */
export function jshopCatalogueRows<T>(items:readonly T[],grid:boolean):T[][]{
 const columns=grid?2:1,rows:T[][]=[];
 for(let i=0;i<items.length;i+=columns)rows.push(items.slice(i,i+columns));
 return rows;
}

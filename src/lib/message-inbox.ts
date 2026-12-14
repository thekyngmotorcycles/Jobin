import type {MessageScope} from "./session-continuity";

export type InboxChange=
 |{scope:MessageScope;kind:"message";peer:string;thread?:string;body:string;createdAt:string}
 |{scope:MessageScope;kind:"spam";thread:string;flag:boolean}
 |{scope:MessageScope;kind:"block";peer:string};

export function updateInboxPreview<T extends {id:string}>(
 rows:T[],id:string,createdAt:string,timestamp:(row:T)=>string,update:(row:T)=>T,
):T[]{
 const current=rows.find(row=>row.id===id);
 if(!current||Date.parse(timestamp(current))>Date.parse(createdAt))return rows;
 const next=[update(current),...rows.filter(row=>row.id!==id)];
 return next.sort((a,b)=>Date.parse(timestamp(b))-Date.parse(timestamp(a)));
}

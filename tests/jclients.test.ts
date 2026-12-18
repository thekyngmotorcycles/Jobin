import test from "node:test";
import assert from "node:assert/strict";
import {createClientsRepository,clientCommand,validClientDay,shiftClientDay} from "../src/lib/jclients.ts";
const scope={owner:"owner",session:"session"};
const id="d1111111-1111-4111-8111-111111111111";
const item={id,name:"Synthetic",state:"prospect",revision:1};
test("JClients uses bounded projections without sending account identifiers",async()=>{
 const calls:unknown[]=[];
 const repo=createClientsRepository(scope,async current=>{assert.deepEqual(current,scope);},async(name,args)=>{
  calls.push([name,args]);return {data:{items:[{...item,contact:"must not appear"}],nextCursor:null},error:null};
 });
 assert.deepEqual(await repo.list("all","",null),{items:[item],nextCursor:null});
 assert.deepEqual(calls,[["jobin_clients_read",{query_name:"list",target:null,after_id:null,page_size:25,search_text:"",status_filter:"all",from_day:null,to_day:null}]]);
});
test("JClients rejects stale session both before dispatch and after response",async()=>{
 let count=0,denied=0,calls=0;
 const repo=createClientsRepository(scope,async()=>{if(++count>1)throw Error("changed");},async()=>{calls++;return {data:true,error:null};},()=>denied++);
 await assert.rejects(repo.available(),/sesión cambió/);assert.equal(calls,1);assert.equal(denied,1);
 await assert.rejects(repo.available(),/sesión cambió/);assert.equal(calls,1);
});
test("JClients fails closed on revoked entitlement and malformed projection",async()=>{
 let denied=0;
 const repo=createClientsRepository(scope,async()=>{},async(name)=>name==="jobin_clients_available"?{data:false,error:null}:{data:null,error:{code:"42501"}},()=>denied++);
 await assert.rejects(repo.list("all","",null));assert.equal(denied,1);
 const invalid=createClientsRepository(scope,async()=>{},async()=>({data:{items:[item,item],nextCursor:null},error:null}));
 await assert.rejects(invalid.list("all","",null),/Paginación/);
});
test("JClients mutation keeps the explicit operation id and revision",async()=>{
 const command=clientCommand("create",id,id,null,{name:"Synthetic",contact:"",state:"prospect"});
 const calls:Record<string,unknown>[]=[];
 const repo=createClientsRepository(scope,async()=>{},async(_name,args)=>{calls.push(args);return {data:{id,revision:1},error:null};});
 assert.deepEqual(await repo.write(command),{id,revision:1});
 await repo.write(command);assert.deepEqual(calls[0],calls[1]);assert.equal(calls[0].operation_id,command.op);
 await assert.rejects(repo.write({...command,payload:{name:"",contact:"",state:"prospect"}}));assert.equal(calls.length,2);
});
test("JClients dates are calendar days, never UTC reinterpretations of appointments",()=>{
 assert.equal(validClientDay("2026-02-30"),false);assert.equal(validClientDay("2028-02-29"),true);
 assert.equal(shiftClientDay("2026-12-29",6),"2027-01-04");
});

test("JClients rejects a task projection from another client and out-of-window agenda",async()=>{
 const other="d2222222-2222-4222-8222-222222222222";
 const task={id,clientId:other,title:"Synthetic",dueDay:"2026-12-30",completed:false,revision:1,clientName:"Synthetic"};
 const repo=createClientsRepository(scope,async()=>{},async()=>({data:{items:[task],nextCursor:null},error:null}));
 await assert.rejects(repo.tasks(id,null),/Seguimiento no válido/);
 await assert.rejects(repo.agenda("2026-12-17","2026-12-23",false,null),/Agenda no válida/);
});
test("JClients refuses a mismatched write acknowledgement",async()=>{
 const command=clientCommand("create",id,id,null,{name:"Synthetic",contact:"",state:"prospect"});
 const repo=createClientsRepository(scope,async()=>{},async()=>({data:{id:"d2222222-2222-4222-8222-222222222222",revision:1},error:null}));
 await assert.rejects(repo.write(command),/No se confirmó/);
});

test("JClients preserves task identity and revision while narrowing its validated fields",async()=>{
 const task={id:"d2222222-2222-4222-8222-222222222222",clientId:id,title:"Follow up",dueDay:null,completed:false,revision:3};
 const repo=createClientsRepository(scope,async()=>{},async()=>({data:{items:[task],nextCursor:null},error:null}));
 assert.deepEqual(await repo.tasks(id,null),{items:[task],nextCursor:null});
});

import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {launch,openApp} from "./browser.mjs";
import {backendConfig} from "../../src/lib/backend-config.ts";

const me="11111111-1111-4111-8111-111111111111";
const id=n=>"11111111-2222-4222-8111-"+String(n).padStart(12,"0");
const names=["Álex Ruiz","Bea Pérez","Celia Silva","Diego Costa","Elena Soto","Fabián Ríos","Gloria Vega"];
const profiles=names.map((display_name,index)=>({display_name,id:id(index+1)}));
const reverseBlocked=id(8);
const ownerProfile={id:me,display_name:"Nav Test"};
const makeMessage=(sender_id,sequence)=>({id:id(100+sequence),sender_id,recipient_id:me,body:"Mensaje local "+sequence,created_at:`2026-12-16T12:${String(sequence).padStart(2,"0")}:00Z`,jshop_conversation_id:null});
const messages=[makeMessage(id(1),57),makeMessage(id(1),56),makeMessage(id(2),55),makeMessage(id(3),54),makeMessage(id(4),53),makeMessage(id(5),52),makeMessage(id(7),51),makeMessage(reverseBlocked,50)];
const directory=profiles.map(({id:peer},i)=>({id:id(200+i),requester_id:peer,recipient_id:me,status:"accepted",created_at:"2026-12-16T11:00:00Z",responded_at:"2026-12-16T11:30:00Z"}));
const time="2026-12-16T12:00:00Z";
const cases=[
 {id:id(301),revision:3,status:"sent",createdAt:time,updatedAt:time,kind:"repair",role:"recipient",counterpartyId:id(9)},
 {id:id(302),revision:1,status:"new",createdAt:time,updatedAt:time,kind:"maintenance",role:"requester",counterpartyId:id(10)},
];
const origin=new URL(backendConfig.url).origin;
const browser=await launch();
const checks=[];
const snaps=process.env.MSG_SCREENSHOTS;
if(snaps)mkdirSync(snaps,{recursive:true});
try{
 for(const [width,height,theme,pilot] of [[280,569,"light",true],[320,640,"dark",true],[360,780,"light",false],[402,874,"dark",false],[768,1024,"light",true],[1280,900,"dark",true]]){
  const {page,errors}=await openApp(browser,{width,height},theme,"personal","/");
  const requests=[];
  await page.route(url=>url.origin===origin&&url.pathname.startsWith("/rest/v1/"),async route=>{
   const request=route.request(),url=new URL(request.url()),name=url.pathname.split("/").at(-1);
   const q=url.searchParams;
   if(name==="jobin_jquote_available"){requests.push([name]);return route.fulfill({json:pilot});}
   if(name==="jobin_service_case_list"){requests.push([name,request.postDataJSON().filter_name]);return route.fulfill({json:cases});}
   if(name==="jobin_service_case_read"){
    const selected=cases.find(item=>item.id===request.postDataJSON().target);
    requests.push([name,selected?.id]);
    if(!selected)return route.fulfill({json:null});
    const received=selected.role==="recipient";
    return route.fulfill({json:{id:selected.id,revision:selected.revision,status:selected.status,createdAt:time,updatedAt:time,
     requesterId:received?selected.counterpartyId:me,
     request:{kind:selected.kind,recipientId:received?me:selected.counterpartyId,description:"Expediente sintético sin chat",source:"inbox",area:"",availability:""}}});
   }
   if(name==="jobin_quote_draft_list"){requests.push([name]);return route.fulfill({json:{items:[],nextCursor:null}});}
   if(name==="jobeen_direct_messages")return route.fulfill({json:messages});
   if(name==="jobeen_contact_requests"){
    const single=request.headers().accept?.includes("vnd.pgrst.object");
    const selected=q.get("requester_id");
    const rows=selected?directory.filter(row=>selected.includes(row.requester_id)):directory;
    return route.fulfill({json:single?rows[0]??null:rows});
   }
   if(name==="blocks")return route.fulfill({json:[{blocker_id:me,blocked_id:id(7)}]});
   if(name==="profiles"){
    if(q.get("select")==="id,display_name"&&q.get("id")?.startsWith("in.")){
     requests.push(["profile-batch",q.get("id")]);
     return route.fulfill({json:profiles.filter(p=>q.get("id").includes(p.id))});
    }
    if(q.get("id")==="eq."+me)return route.fulfill({json:request.headers().accept?.includes("vnd.pgrst.object")?ownerProfile:[ownerProfile]});
   }
   if(name==="jobin_jcard_data"){
    const target=request.postDataJSON().target;requests.push([name,target]);
    if(target===reverseBlocked)return route.fulfill({json:null});
   }
   return route.fallback();
  });
  await page.reload();
  const role=(name,label,exact=true)=>page.getByRole(name,{name:label,exact});
  const nav=page.locator('[aria-label="Navegación inferior"],[aria-label="Navegación global"]');
  const navigate=async()=>{await nav.getByRole("tab",{name:"Mensajes",exact:true}).click();await role("heading","Mensajes").waitFor();};
  await navigate().catch(async e=>{console.error(page.url(),await page.locator("body").innerText(),errors);throw e;});
  const quick=page.getByRole("button",{name:/^Abrir contacto rápido:/});
  await quick.first().waitFor();
  assert.equal(await quick.count(),5);
  assert.equal(await quick.first().locator(":scope > div").first().evaluate(node=>getComputedStyle(node).borderTopWidth),"0px");
  assert.match(await quick.first().getAttribute("aria-label"),/Álex/);
  assert.equal(await role("button","Abrir contacto rápido: Gloria Vega").count(),0);
  assert.equal(requests.filter(([name])=>name==="profile-batch").length,1);
  assert.deepEqual(requests.filter(([name])=>name==="jobin_jcard_data").map(([,target])=>target),[reverseBlocked]);
  assert.doesNotMatch(requests.find(([name])=>name==="profile-batch")[1],new RegExp(reverseBlocked));
  assert.equal(requests.filter(([name])=>name==="jobin_service_case_list").length,0);
  const box=await role("heading","Mensajes").boundingBox();
  const menuBox=await role("button","Opciones de mensajes").boundingBox();
  const composeBox=await role("button","Nuevo mensaje").boundingBox();
  assert.ok(Math.abs(box.x+box.width/2-(menuBox.x+composeBox.x+composeBox.width)/2)<2);
  assert.ok(box.height<38,"El título debe caber sin partirse");
  assert.equal(await page.getByTestId("messages-inbox").getByText(/Tu historia|Agregar historia/).filter({visible:true}).count(),0);
  for(const label of ["Personal","Comercial"]){
   const tab=role("tab",label);
   await tab.waitFor();
   assert.ok((await tab.boundingBox()).width>=48);
   assert.ok(await tab.getByText(label,{exact:true}).count()>0,"Etiqueta pintada "+label);
  }
  await role("button","Buscar conversaciones").click();
  await role("textbox","Buscar chats personales").fill("bea perez");
  await role("button","Abrir conversación con Bea Pérez").waitFor();
  assert.equal(await role("button","Abrir conversación con Álex Ruiz").count(),0);
  await role("button","Cerrar búsqueda").click();

  await role("button","Opciones de mensajes").click();
  await role("button","Administrar favoritos").click();
  await role("textbox","Filtrar contactos").fill("fabian");
  await role("button","Fijar a Fabián Ríos").click();
  await role("button","Desfijar a Fabián Ríos").waitFor();
  await role("button","Cerrar menú").click();
  assert.match(await quick.first().getAttribute("aria-label"),/Fabián/);
  if(width===320||width===1280){
   await page.goto(new URL("/",page.url()).href);
   await navigate();
   await quick.first().waitFor();
   assert.match(await quick.first().getAttribute("aria-label"),/Fabián/);
  }
  if(snaps&&(width===320||width===768||width===1280))await page.screenshot({path:`${snaps}/mensajes-personal-${width}-${theme}.png`});
  await role("button","Nuevo mensaje").click();
  await role("textbox","Filtrar contactos").fill("beA");
  await role("button","Bea Pérez").click();
  if(width<1100)await page.waitForURL(url=>url.pathname==="/message"&&url.searchParams.get("user")===id(2));
  else await role("heading","Selecciona una conversación").waitFor({state:"hidden"});

  // Reset only when testing the narrow stack route; desktop must keep its verified shell.
  if(width<1100){await page.goBack();await role("heading","Mensajes").waitFor();}
  if(width===320){
   await role("button","Opciones de mensajes").click();
   await role("button","Administrar favoritos").click();
   await role("textbox","Filtrar contactos").fill("fabian");
   await role("button","Desfijar a Fabián Ríos").click();
   await role("button","Fijar a Fabián Ríos").waitFor();
   await role("button","Cerrar menú").click();
   await role("button","Abrir contacto rápido: Álex Ruiz").click();
   await page.waitForURL(url=>url.pathname==="/message"&&url.searchParams.get("user")===id(1));
   await page.goBack();await role("heading","Mensajes").waitFor();
  }
  await role("tab","Comercial").click();
  const quotes=role("button","Presupuestos");
  assert.equal(await quotes.count(),0);
  assert.equal(requests.filter(([name])=>name==="jobin_jquote_available").length,0);
  await role("tab","Servicios").click();
  if(pilot){
   await quotes.waitFor();
   assert.equal(await quotes.count(),1);
   assert.equal(await role("button","Pendientes").count(),0);
   assert.equal(await role("button","Seguimiento").count(),0);
   for(const label of ["Recibidas","Enviadas","Nuevas","En curso","Cerradas"])
    assert.equal(await role("tab",label).count(),0);
   const inbox=page.getByTestId("messages-inbox");
   const received=inbox.getByRole("button",{name:"Reparación, Solicitud recibida · Presupuesto enviado",exact:true});
   const sent=inbox.getByRole("button",{name:"Mantenimiento, Solicitud enviada · Nueva",exact:true});
   await received.waitFor(); await sent.waitFor();
   assert.deepEqual(requests.filter(([name])=>name==="jobin_service_case_list").map(([,filter])=>filter),["all"]);
   if(snaps)await page.screenshot({path:`${snaps}/mensajes-servicios-${width}-${theme}.png`});
   await received.click();
   await page.getByText("Expediente de servicio",{exact:true}).waitFor();
   await role("button","Información de la solicitud").click();
   await page.getByText("Expediente sintético sin chat",{exact:true}).waitFor();
   await role("button","Cerrar").click();
   await sent.click();
   await role("button","Información de la solicitud").click();
   await page.getByText("Expediente sintético sin chat",{exact:true}).waitFor();
   await role("button","Cerrar").click();
   assert.deepEqual(requests.filter(([name])=>name==="jobin_service_case_read").map(([,target])=>target),cases.map(row=>row.id));
   if(width===1280){
    await quotes.click();
    await page.waitForURL(url=>url.pathname==="/panel-module"&&url.searchParams.get("module")==="quotes"&&!url.searchParams.has("quote"));
    await role("button","Nuevo presupuesto").waitFor();
    await role("button","Solicitudes").click();
    await role("tab","Enviadas").click();
    await role("button","Solicitar presupuesto").waitFor();
    await page.goBack();
    await role("button","Nuevo presupuesto").waitFor();
    await page.goBack();
    await role("heading","Mensajes").waitFor();
   }
  }else{
   await page.getByText("Las solicitudes de servicios aparecen aquí cuando JQuote está disponible para tu cuenta.").waitFor();
   assert.equal(await quotes.count(),0);
   assert.equal(requests.filter(([name])=>name==="jobin_service_case_list").length,0);
  }
  await page.getByTestId("messages-inbox").getByRole("tab",{name:"JShop",exact:true}).click();
  await role("tab","Filtrar Compras").waitFor();
  assert.equal(await quotes.count(),0);
  assert.deepEqual(errors.filter(error=>!error.startsWith("Recurso bloqueado:")),[]);
  checks.push({width,theme,pilot,checked:"header, contacts, search, pin, compose, single Services list and JShop filters"});
  console.log(JSON.stringify(checks.at(-1)));
  await page.close();
 }
}finally{await browser.close();}

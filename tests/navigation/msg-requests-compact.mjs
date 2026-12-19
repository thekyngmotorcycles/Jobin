import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {launch,openApp} from "./browser.mjs";
import {backendConfig} from "../../src/lib/backend-config.ts";

const backend=new URL(backendConfig.url).origin;
const recipient="11111111-1111-4111-8111-111111111111";
const sender="11111111-2222-4222-8111-000000000006";
const spam={id:"11111111-2222-4222-8111-000000000301",sender_id:sender,recipient_id:recipient,
 body:"Solicitud local de prueba",status:"spam",created_at:"2026-12-16T12:30:00Z"};
const snapshots=process.env.MSG_SCREENSHOTS;
if(snapshots)mkdirSync(snapshots,{recursive:true});
const browser=await launch();
try{
 for(const [width,height,theme,withSpam] of [[280,569,"light",true],[320,640,"dark",false],
  [360,780,"light",false],[402,874,"dark",true],[768,1024,"light",true],[1280,900,"dark",false]]){
  const {page,errors}=await openApp(browser,{width,height},theme,"personal","/");
  await page.route(url=>url.origin===backend&&url.pathname==="/rest/v1/jobeen_message_requests",async route=>{
   const params=new URL(route.request().url()).searchParams;
   if(params.has("recipient_id")&&params.get("status")?.includes("spam"))
    return route.fulfill({json:withSpam?[spam]:[]});
   return route.fallback();
  });
  const role=(tag,name)=>page.getByRole(tag,{name,exact:true});
  await page.locator('[aria-label="Navegación inferior"],[aria-label="Navegación global"]')
   .getByRole("tab",{name:"Mensajes",exact:true}).click();
  const access=role("button",withSpam?"Abrir solicitudes de mensajes, 1 por revisar":"Abrir solicitudes de mensajes");
  await access.waitFor();
  assert.ok(await access.getByText("Solicitudes",{exact:true}).isVisible());
  assert.equal(await access.getByText("1",{exact:true}).count(),withSpam?1:0);
  assert.equal(await access.getByText(/Revisar contactos|posible.*spam/).count(),0);
  const {height:rowHeight,width:rowWidth}=await access.boundingBox();
  assert.ok(rowWidth>=48&&rowHeight>=48&&rowHeight<=56,"Fila compacta con objetivo táctil: "+rowHeight);
  if(snapshots)await page.screenshot({path:`${snapshots}/solicitudes-${width}-${theme}.png`});
  await access.click();
  await page.waitForURL("**/message-requests");
  await role("button","Privacidad de mensajes").waitFor();
  if(withSpam){
   await role("tab","Spam").click();
   await page.getByText(spam.body,{exact:true}).waitFor();
  }
  await page.goBack();
  await access.waitFor();
  await role("button","Buscar conversaciones").click();
  assert.equal(await access.count(),0);
  await role("button","Cerrar búsqueda").click();
  await access.waitFor();
  await role("tab","Comercial").click();
  assert.equal(await access.count(),0);
  assert.deepEqual(errors,[]);
  console.log(width,theme,withSpam?"con contador":"sin contador",rowHeight+" px");
  await page.close();
 }
}finally{
 await browser.close();
}

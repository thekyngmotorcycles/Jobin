import assert from "node:assert/strict";
import {launch,openApp} from "./browser.mjs";
import {backendConfig} from "../../src/lib/backend-config.ts";
const backend=new URL(backendConfig.url).origin,owner="11111111-1111-4111-8111-111111111111";
const id=n=>"11111111-2222-4222-8111-"+String(n).padStart(12,"0");
const peer=id(2),other=id(3);
const createdAt="2026-12-18T11:00:00Z",updatedAt="2026-12-18T12:00:00Z",expiresAt="2027-01-18T12:00:00Z";
const browser=await launch();
try{
 for(const [size,theme,role,allowed] of [[{width:320,height:640},"dark","requester",true],
  [{width:1280,height:900},"light","recipient",true],[{width:360,height:720},"light","requester",false]]){
  const caseId=id(20),versionId=id(40);
  const requesterId=role==="requester"?owner:peer,recipientId=role==="requester"?peer:owner;
  const record={id:caseId,status:"sent",createdAt,updatedAt,revision:3,requesterId,
   request:{recipientId,kind:"replacement",source:"inbox",description:"Expediente sintético",area:"",availability:""}};
  const summary={id:caseId,createdAt,updatedAt,revision:3,kind:"replacement",status:"sent",role,counterpartyId:peer};
  const version={id:versionId,caseId,version:1,status:"sent",sentAt:updatedAt,expiresAt,decidedAt:null};
  const {page,errors}=await openApp(browser,size,theme,"personal","/");
  const calls=[];
  await page.route(url=>url.origin===backend&&url.pathname.startsWith("/rest/v1/"),async route=>{
   const request=route.request(),name=new URL(request.url()).pathname.split("/").at(-1);
   if(name==="jobeen_contact_requests")return route.fulfill({json:[{id:id(102),requester_id:owner,recipient_id:peer,status:"accepted",created_at:createdAt,responded_at:updatedAt}]});
   if(name==="profiles"&&new URL(request.url()).searchParams.get("id")?.includes(peer))
    return route.fulfill({json:[{id:peer,display_name:"Contacto"}]});
   if(name==="jobeen_direct_messages")return route.fulfill({json:[{id:id(101),sender_id:peer,recipient_id:owner,body:"Chat sintético",created_at:updatedAt}]});
   if(name==="jobin_jquote_available"){calls.push([name]);return route.fulfill({json:allowed});}
   if(name==="jobin_service_case_list"){
    calls.push([name,request.postDataJSON()]);
    return route.fulfill({json:[{...summary,id:id(10),kind:"maintenance",counterpartyId:other},summary]});
   }
   if(name==="jobin_service_case_read"){
    const {target}=request.postDataJSON();calls.push([name,target]);return route.fulfill({json:target===caseId?record:null});
   }
   if(name==="jobin_quote_version_list"){
    const {target}=request.postDataJSON();calls.push([name,target]);return route.fulfill({json:target===caseId?[version]:[]});
   }
   if(name==="jobin_quote_version_read"){
    const {target,version_id}=request.postDataJSON();calls.push([name,target,version_id]);
    return route.fulfill({json:target===caseId&&version_id===versionId?{...version,customer:{currency:"USD",total:"USD 125.00",
     lines:[{id:1,description:"Instalación sintética",quantity:"1",unit:"servicio"}],warranty:"",conditions:"",validity:""}}:null});
   }
   return route.fallback();
  });
  await page.locator('[aria-label="Navegación inferior"],[aria-label="Navegación global"]')
   .getByRole("tab",{name:"Mensajes",exact:true}).click();
  assert.equal(calls.length,0);
  const button=name=>page.getByRole("button",{name,exact:true});
  await button("Abrir conversación con Contacto").click().catch(async e=>{console.log(page.url(),await page.locator("body").innerText(),errors);throw e;});
  await page.getByRole("heading",{name:"Contacto",exact:true}).waitFor();
  assert.equal(calls.length,0,"El chat no consulta JQuote en segundo plano");
  await button("Opciones de seguridad del chat").click();
  await button("Presupuestos con este contacto").click();
  if(!allowed){
   await page.getByText("Aquí aparecen los presupuestos cuando JQuote está disponible para tu cuenta.").waitFor();
   await page.waitForResponse(response=>response.url().endsWith("/jobin_jquote_available")).catch(()=>{});
   assert.deepEqual(calls,[["jobin_jquote_available"]]);
  }else{
   await page.getByRole("button",{name:/^Instalación o reemplazo,/}).click();
   assert.equal(await page.getByRole("button",{name:/^Mantenimiento,/}).count(),0);
   await page.getByRole("button",{name:/^Versión 1,/}).click();
   await page.getByText("USD 125.00",{exact:true}).waitFor();
   assert.equal(await button("Aceptar presupuesto").count(),0);
   assert.deepEqual(calls,[["jobin_jquote_available"],["jobin_service_case_list",{filter_name:"all",after_id:null,page_size:20}],
    ["jobin_service_case_read",caseId],["jobin_quote_version_list",caseId],["jobin_quote_version_read",caseId,versionId]]);
   await button("Volver a versiones").click();
   await button("Volver a expedientes").click();
   await page.getByRole("button",{name:/^Instalación o reemplazo,/}).waitFor();
  }
  assert.deepEqual(errors,[]);
  console.log(size.width,role,allowed?"versión exacta":"JQuote apagado");
  await page.close();
 }
}finally{await browser.close();}

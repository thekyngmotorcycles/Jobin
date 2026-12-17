// Run against the existing web export. Optional UI_EVIDENCE_DIR captures synthetic accounts only.
import assert from "node:assert/strict";
import {mkdirSync} from "node:fs";
import {join} from "node:path";
import {launch,openApp,origin} from "./browser.mjs";
import {JOBEEN_CONTROL} from "../../src/theme/control-metrics.ts";

const owner="11111111-1111-4111-8111-111111111111";
const visitor="22222222-2222-4222-8222-222222222222";
const sizes=[[280,520],[320,569],[360,780],[402,874],[440,956],[768,1024],[1024,768],[1280,900]];
const routes={
 reviews:[
  ["/jadmin","Pendientes"],
  ["/identity-admin","Caso uno"],
  ["/credential-review","Caso dos · Oficio"],
  ["/safety-review","Caso seis"],
 ],
 company:[
  ["/company","Empresa de prueba"],
  ["/jcard-business-backgrounds","Aplicar apariencia"],
  ["/jcard-business-edit","Servicios y actividad"],
  ["/map-presence","Oculto en el mapa"],
 ],
 personal:[
  ["/inbox","Mensajes personales"],
  ["/profile","Panel"],
  ["/certificates","Mis solicitudes"],
  ["/communities","Unirme en demo"],
  ["/connect","Transmitir","/streams"],
  ["/creator/ana","Perfil no disponible."],
  ["/demo-profile","Panel","/profile"],
  ["/employer-links","Busca una empresa"],
  ["/jcard-backgrounds","Aplicar apariencia"],
  ["/jcard?user="+visitor,"Visitante"],
  ["/map-presence","Primero completa tu JCard profesional."],
  ["/message-requests","No hay nuevas solicitudes"],
  ["/message","Conversación inválida."],
  ["/my-network","No hay notificaciones","/notifications"],
  ["/opportunities","Mis contactos profesionales"],
  ["/notifications","No hay notificaciones"],
  ["/panel-module?module=content","Todavía no tienes publicaciones."],
  ["/panel","Cuenta personal"],
  ["/personal-avatar-editor","Habilita el acceso a las fotos"],
  ["/professional","Privacidad de contacto"],
  ["/report-profile?user="+visitor,"Enviar denuncia"],
  ["/reviews","Buscar empresa"],
  ["/services","Consultar disponibilidad"],
 ],
};
const directory=process.env.UI_EVIDENCE_DIR;
if(directory)mkdirSync(directory,{recursive:true});
const captures=new Map([["/message-requests",320],["/professional",360],["/panel-module",402],["/identity-admin",1280],["/company",768],["/notifications",1280]]);
const button=(page,name)=>page.getByRole("button",{name,exact:true});
async function checkTab(page,name){
 const tab=page.getByRole("tab",{name,exact:true});
 const bounds=await tab.boundingBox();
 assert.ok(Math.min(bounds.height,bounds.width)>=JOBEEN_CONTROL.touchTarget-0.5,name);
 await tab.click();
 assert.equal(await tab.getAttribute("aria-selected"),"true",name);
}

async function run(browser,theme,account){
 const {page,errors}=await openApp(browser,{width:360,height:780},theme,account);
 try{
  await button(page,"Opciones").waitFor();
  await page.route("**/rest/v1/rpc/jobin_organization_data",route=>route.fulfill({json:{
   id:owner,name:"Empresa de prueba",handle:"empresa",kind:"company",city:null,region:null,
   scopes:[],ranks:[],employees:[],students:[],
  }}));
  await page.route("**/rest/v1/rpc/jobin_jcard_data",route=>route.request().postDataJSON()?.target===visitor?
   route.fulfill({json:{id:visitor,name:"Visitante",profileUrl:origin+"/jcard?user="+visitor,status:"AVAILABLE",handle:"visitante",role:"Electricista",years:2,
    accountType:"personal",employer:null,rating:null,reviewCount:0,inAcademy:false,languages:[],seals:[]}}):route.fallback());
  if(account==="company"){
   await page.route("**/rest/v1/person_professions?*",route=>route.fulfill({json:[{id:"trade"}]}));
   await page.route("**/rest/v1/jcard_business_details?*",route=>route.fulfill({json:[{owner_id:owner,name:"Empresa de prueba"}]}));
   await page.route("**/rest/v1/jobeen_map_presence?*",route=>route.fulfill({json:[{
    owner_id:owner,kind:"company",city:"Ciudad",service:"Electricidad",latitude:0,longitude:0,is_visible:false,
   }]}));
   await page.route(/^https:\/\/(tile\.openstreetmap\.org|api\.mapbox\.com)\//,route=>
    route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="256" height="256"/>'}));
  }
  for(const [path,marker,target=path.split("?")[0]] of routes[account]){
   // Restore a history entry only after AuthGate, like NAV-TEST-01.
   await page.evaluate(path=>{
    history.pushState({},"",path);
    dispatchEvent(new PopStateEvent("popstate"));
   },path);
   await page.waitForURL(url=>url.pathname===target);
   await page.getByText(marker).first().waitFor();
   for(const [width,height] of sizes){
    await page.setViewportSize({width,height});
    const overflow=await page.evaluate(async()=>{
     await document.fonts.ready;
     await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
     return document.documentElement.scrollWidth-innerWidth;
    });
    assert.ok(overflow<=1,[path,width,theme,overflow].join(" "));
    await page.getByText(marker).first().waitFor();
    if(directory&&captures.get(target)===width){
     await page.screenshot({path:join(directory,target.slice(1)+"-"+theme+".jpg"),quality:82});
    }
    if(width===280||width===1280){
     if(target==="/map-presence"&&account==="company"){
      await checkTab(page,"Profesional");
      await checkTab(page,"Empresa");
      await page.getByText("Oculto en el mapa").waitFor();
     }else if(target==="/professional"){
      await page.getByText("Idiomas",{exact:true}).click();
      await button(page,"+ Agregar idioma").waitFor();
      await page.getByText("Profesiones y formación",{exact:true}).click();
      await button(page,"+ Agregar profesión").waitFor();
      await page.getByText("Profesiones y formación",{exact:true}).click();
     }else if(path==="/profile"){
      await page.getByRole("button",{name:/^Seguidores: .*ver lista/}).click();
      await checkTab(page,"Contactos");
      // Limit the failure to the list query, leaving the account counters intact.
      const listQuery="**/rest/v1/profile_follows?*limit=200*";
      await page.route(listQuery,route=>route.fulfill({status:403,json:{message:"Sin acceso"}}));
      await checkTab(page,"Siguiendo");
      await page.getByRole("alert").filter({hasText:"No se pudieron cargar las conexiones."}).waitFor();
      assert.equal(await page.getByText("Todavía no hay personas en esta lista.").count(),0);
      await page.unroute(listQuery);
      await page.keyboard.press("Escape");
      await page.getByTestId("profile-network-tabs").waitFor({state:"hidden"});
      await checkTab(page,"JCards");
      await button(page,"Buscar en mis JCards").click();
      await button(page,"Cerrar búsqueda").click();
      await checkTab(page,"Todo");
     }else if(target==="/inbox"){
      await checkTab(page,"Comercial");
      await page.getByRole("tablist",{name:"Tipo de conversación comercial"}).getByRole("tab",{name:"JShop",exact:true}).click();
      await checkTab(page,"Personal");
     }else if(target==="/panel-module"){
      await checkTab(page,"Lives");
      await checkTab(page,"Videos y Flashes");
      await checkTab(page,"Publicaciones");
     }else if(target==="/message-requests"){
      await checkTab(page,"Spam");
      await checkTab(page,"Solicitudes");
      await button(page,"Privacidad de mensajes").click();
      await button(page,"Cerrar").click();
      await button(page,"Cerrar").waitFor({state:"hidden"});
     }else if(target==="/notifications"){
      await checkTab(page,"Sistema");
      await checkTab(page,"Todas");
     }else if(target==="/jcard"){
      await button(page,"Opciones del perfil").click();
      await button(page,"Denunciar perfil").waitFor();
      if(directory&&width===280)await page.screenshot({path:join(directory,"visitor-"+theme+".jpg"),quality:82});
      await page.keyboard.press("Escape");
      await button(page,"Denunciar perfil").waitFor({state:"hidden"});
     }else if(target==="/report-profile"){
      const field=page.getByLabel("Detalles de la denuncia");
      await field.focus();
      await page.keyboard.press("Tab");
      assert.ok(await page.evaluate(()=>document.activeElement?.getAttribute("role")==="button"));
     }
    }
   }
   assert.deepEqual(errors,[],path+" "+errors.join(", "));
   console.log(theme,account,path,"→",target,sizes.length);
  }
 }catch(error){
  console.error(page.url(),errors,(await page.locator("body").innerText()).slice(-450));
  throw error;
 }finally{await page.context().close();}
}
const browser=await launch();
try{
 for(const theme of ["light","dark"]){
  for(const account of Object.keys(routes))await run(browser,theme,account);
 }
}finally{await browser.close();}

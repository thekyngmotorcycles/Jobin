import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { launch,openApp } from "./browser.mjs";
import { JOBEEN_CONTROL } from "../../src/theme/control-metrics.ts";

const absentId="00000000-0000-4000-8000-000000000099";
const routes=[
 ["/","button","Opciones"],
 ["/create","button","Volver a inicio"],
 ["/post/create","button","Publicación pública"],
 ["/post/"+absentId,"text",/publicación no está disponible/i],
 ["/story/create","textbox","Texto de tu historia"],
 ["/story/"+absentId,"text","Historia no disponible"],
 ["/search","textbox","Buscar en Jobin"],
 ["/academy","text","Catálogo en preparación"],
 ["/streams","heading","Transmisiones"],
 ["/videos","heading","No hay Flashes disponibles"],
 ["/live","text","Servicio no disponible"],
 ["/stream/"+absentId,"text",/esta sala no está disponible/i],
 ["/work-media/"+absentId,"text",/trabajo profesional/i],
 ["/shop","button","Menú JShop"],
 ["/jshop","button","Vender"],
 ["/jshop/favorites","text","Todavía no guardaste artículos"],
 ["/jshop/guide","text","Fotografías"],
 ["/jshop/item/"+absentId,"text","Artículo no disponible"],
 ["/jshop/location","textbox","Buscar ubicación"],
 ["/jshop/map","text","Elige una zona de búsqueda"],
 ["/jshop/mine","button","Crear anuncio"],
 ["/jshop/publish","button","Guardar borrador"],
 ["/jshop/recent","button","Cerrar historial"],
 ["/jshop/report","text","Denunciar publicación"],
 ["/jshop/sale-location","textbox","Buscar ciudad de venta"],
 ["/jshop/settings","text","Mi ubicación de venta"],
];

const mobile=[280,320,360,402,440], desktop=[768,1024,1280];
const selected=new Set(["/","/story/create","/search","/streams","/academy","/shop","/jshop/publish"]);
const shots=process.env.JOBIN_DOT_EVIDENCE_DIR;
const contexts=process.argv.includes("--smoke")?[[320,"light"],[1280,"dark"]]:[...mobile,...desktop].flatMap(w=>[[w,"light"],[w,"dark"]]);
const find=(root,kind,name)=>kind==="text"?root.getByText(name,{exact:typeof name==="string"}):root.getByRole(kind,{name,exact:typeof name==="string"});
const button=(root,name)=>find(root,"button",name);
const visible=async locator=>locator.filter({visible:true}).first().waitFor({state:"visible",timeout:8000});
const focusVisible=async locator=>{
 await locator.filter({visible:true}).first().focus();
 assert.ok(await locator.filter({visible:true}).first().evaluate(el=>document.activeElement===el));
};

async function traverse(page,path){
 await page.evaluate(path=>{
  history.pushState({}, "", path);
  dispatchEvent(new PopStateEvent("popstate"));
 },path);
 await page.waitForURL(url=>url.pathname===path);
}

async function openViaControl(page,path,control){
 await control.click();
 await page.waitForURL(url=>url.pathname===path);
}

async function evidence(page,width,theme,path){
 if(!shots||!((width===320&&theme==="light")||(width===1280&&theme==="dark")))return;
 const names={"/story/create":"historia","/academy":"academy","/jshop/publish":"jshop"};
 if(!names[path])return;
 await page.screenshot({path:join(shots,`${names[path]}-${width}-${theme}.png`),animations:"disabled"});
}

if(shots)await mkdir(shots,{recursive:true});
const browser=await launch();
try{
 for(const [width,theme] of contexts){
  const {page,errors}=await openApp(browser,{width,height:width<768?780:900},theme,"personal");
  try{
   await page.route("**/rpc/jobin_work_options",route=>route.fulfill({json:{
    professions:[{code:"electricista",label:"Electricista"}],employers:[],
   }}));
   await visible(button(page,"Opciones"));
   const checks=routes.filter(([path])=>width===320||width===1280||selected.has(path));
   const writes=[];
   let catalogueRequests=0;
   page.on("request",req=>{
    const url=new URL(req.url());
    if(/^\/(storage|rest)\/v1\//.test(url.pathname)&&/^(DELETE|PATCH|PUT)$/.test(req.method()))writes.push(url.pathname);
    if(/\/(jshop_listings|jshop_listings_within_area)$/.test(url.pathname))catalogueRequests++;
   });
   for(const [path,kind,name] of checks){
    try{
     // Start protected stacks from authenticated Home: composers deliberately
     // intercept leaving with a draft and must not affect the next case.
     if(new URL(page.url()).pathname!=="/"){
      await page.goto(new URL("/",page.url()).href);
      await visible(button(page,"Opciones"));
     }
     if(path==="/post/create"){
      await button(page,"Crear").click();
      await openViaControl(page,path,button(page,"Crear Publicación"));
     }else if(path!=="/")await traverse(page,path);
     await visible(find(page,kind,name));
     const widthBeyond=await page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth);
     assert.ok(widthBeyond<=1,`desborde ${widthBeyond}px`);
     if(kind==="textbox")await focusVisible(find(page,kind,name));
     if(path==="/story/create"){
      for(const format of ["Texto","Foto","Video"])await visible(button(page,format));
      const video=button(page,"Video");
      await focusVisible(video);
      await video.press("Enter");
      await visible(find(page,"heading","Elegir video aprobado"));
      await button(page,"Texto").click();
      await visible(find(page,"textbox","Texto de tu historia"));
     }
     await evidence(page,width,theme,path);
     console.log("UI-UNIFY-DOT",width,theme,path);
    }catch(error){
     console.error(width,theme,path,(await page.locator("body").ariaSnapshot()).slice(-2500),errors);
     throw error;
    }
   }
   await traverse(page,"/shop");
   await visible(button(page,"Menú JShop"));
   await visible(find(page,"text","No hay artículos disponibles"));
   const initialCatalog=catalogueRequests;
   const heading=button(page,"Menú JShop");
   const geometry=await heading.boundingBox();
   await focusVisible(heading);
   await heading.press("Enter");
   const surface=page.getByTestId("settings-drawer-surface");
   await visible(surface);
   const close=button(surface,"Cerrar menú");
   const closeBox=await close.boundingBox();
   assert.ok(closeBox&&Math.min(closeBox.width,closeBox.height)>=JOBEEN_CONTROL.touchTarget-0.5);
   await close.click();
   await surface.waitFor({state:"hidden",timeout:8000});
   assert.deepEqual(await heading.boundingBox(),geometry);
   assert.equal(catalogueRequests,initialCatalog,"abrir y cerrar el menú no recarga el catálogo");
   await heading.click();
   await openViaControl(page,"/jshop/recent",button(surface,"Vistos recientemente"));
   await openViaControl(page,"/shop",button(page,"Cerrar historial"));
   await visible(heading);
   assert.deepEqual(writes,[]);
  }finally{await page.context().close();}
 }
}finally{await browser.close();}

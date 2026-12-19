import assert from "node:assert/strict";
import {mkdir} from "node:fs/promises";
import {join} from "node:path";
import {launch,openApp} from "./browser.mjs";
import {backendConfig} from "../../src/lib/backend-config.ts";

const owner="11111111-1111-4111-8111-111111111111";
const post={id:"11111111-1111-4111-8111-111111111112",author_id:owner,kind:"text",body:"Publicación sintética",photo_paths:[],
 photo_alt_texts:[],mentioned_profile_ids:[],business_mentions:[],work_media_id:null,created_at:"2026-12-18T00:00:00Z"};
const role=(p,type,name)=>p.getByRole(type,{name,exact:true});
const browser=await launch();
const dir=process.env.SHEET_EVIDENCE_DIR;
if(dir)await mkdir(dir,{recursive:true});
async function colors(page,png,points){
 return page.evaluate(async ({image,points})=>{
  const bitmap=new Image();bitmap.src="data:image/png;base64,"+image;await bitmap.decode();
  const canvas=document.createElement("canvas");canvas.width=bitmap.width;canvas.height=bitmap.height;
  const ctx=canvas.getContext("2d");ctx.drawImage(bitmap,0,0);
  return points.map(([x,y])=>Array.from(ctx.getImageData(x,y,1,1).data.slice(0,3)));
 },{image:png.toString("base64"),points});
}
async function inspect(page,trigger,title,theme,kind,close){
 await trigger.scrollIntoViewIfNeeded();
 const before=await page.screenshot({animations:"disabled"});
 await trigger.click();
 const heading=role(page,"heading",title);
 await heading.waitFor();
 const surface=heading.locator("xpath=../..");
 const snapshot=await page.screenshot({animations:"disabled"});
 const {x,y,width}=await surface.boundingBox();
 const painted=await surface.evaluate(el=>{
  const ancestor=el.parentElement,backdrop=el.previousElementSibling;
  return {radius:parseFloat(getComputedStyle(el).borderTopLeftRadius),
   frame:getComputedStyle(ancestor).backgroundColor,overlay:backdrop?getComputedStyle(backdrop).backgroundColor:"",
   position:backdrop?getComputedStyle(backdrop).position:""};
 });
 const radius=painted.radius;
 const scrim=theme==="dark"?"rgba(0, 0, 0, 0.62)":"rgba(0, 0, 0, 0.48)";
 assert.ok(painted.frame===scrim||(painted.position==="absolute"&&painted.overlay===scrim),
  `${kind}: el fondo no cubre la zona bajo la curva: ${JSON.stringify(painted)}`);
 assert.equal(radius,30,"Conservar el redondeo");
 const points=[[x+2,y+2],[x+width-3,y+2],[x+2,y-3]].map(p=>p.map(Math.round));
 const [base,shown]=await Promise.all([colors(page,before,points),colors(page,snapshot,points)]);
 const dim=theme==="dark"?0.38:0.52;
 for(let i=0;i<points.length;i++)for(let ch=0;ch<3;ch++){
  assert.ok(Math.abs(shown[i][ch]-Math.round(base[i][ch]*dim))<=4,
   `${kind} ${theme} esquina ${i+1}: original ${base[i]}, abierta ${shown[i]}, opacidad esperada ${1-dim}`);
 }
 if(dir)await page.screenshot({path:join(dir,`${kind}-${page.viewportSize().width}-${theme}.png`),animations:"disabled"});
 if(close==="backdrop"){
  await surface.locator("xpath=preceding-sibling::*[1]").click();
 }else await role(surface,"button",close).click();
 await heading.waitFor({state:"hidden"});
 console.log([`Hoja ${kind}`,page.viewportSize().width,theme,"2 extremos y zona superior sin fuga; cierre OK"].join(" | "));
}
try{
 for(const [width,height,theme] of [[320,720,"dark"],[360,780,"light"],[1280,900,"light"],[1280,900,"dark"]]){
  const {page}=await openApp(browser,{width,height},theme);
  await page.route(url=>url.origin===new URL(backendConfig.url).origin&&url.pathname.endsWith("/jobeen_feed_posts"),route=>{
   const url=new URL(route.request().url());
   return url.searchParams.get("author_id")==="eq."+owner?route.fulfill({json:[post]}):route.fallback();
  });
  const global=page.locator('[aria-label="Navegación inferior"],[aria-label="Navegación global"]');
  await role(global,"tab","Perfil").click();
  await role(page.getByTestId("profile-section"),"tab","Todo").click();
  await inspect(page,role(page,"button","Opciones de Publicación sintética"),"Opciones de publicación",theme,"perfil",width===1280?"Close panel":"backdrop");
  await role(global,"tab","JShop").click();
  await page.getByText("No hay artículos disponibles",{exact:true}).waitFor();
  await inspect(page,role(page,"button","Filtros"),"Filtrar artículos",theme,"jshop","Close panel");
  await page.evaluate(()=>{history.pushState({},"","/message-requests");dispatchEvent(new PopStateEvent("popstate"));});
  await inspect(page,role(page,"button","Privacidad de mensajes"),"Privacidad de mensajes",theme,"privacidad","Cerrar");
  await page.close();
 }
}finally{await browser.close();}

import {Buffer} from "node:buffer";
import {chromium} from "playwright-core";
import {existsSync} from "node:fs";
import {resolve, sep} from "node:path";
import {backendConfig} from "../../src/lib/backend-config.ts";

export const origin = "http://localhost:3017";
const dist = resolve("dist");
const id = "11111111-1111-4111-8111-111111111111";
const handle = "navtest";
const user = {id, email:"nav@example.invalid", user_metadata:{account_setup_completed:true}};
const session = {
  user, refresh_token:"local", expires_at:Math.floor(Date.now()/1000)+3600,
  access_token:"local."+Buffer.from(JSON.stringify({sub:id,session_id:id})).toString("base64url")+".local",
};
const card = {id, name:"Nav Test", handle, role:"Electricista", years:2, status:"AVAILABLE",
  employer:null, profileUrl:origin+"/jcard?user="+id, rating:null, reviewCount:0, inAcademy:false, languages:[], seals:[]};

export function launch(){
  const executablePath = process.env.CHROME_BIN || ["/usr/bin/google-chrome","/usr/bin/chromium"].find(existsSync);
  return chromium.launch({executablePath});
}

// Serve the unmodified Expo export in memory. No request falls through to a server.
export async function openApp(browser, viewport, theme, account="personal", path="/"){
  const page = await browser.newPage({viewport,colorScheme:theme,reducedMotion:"reduce",serviceWorkers:"block"});
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror",error=>errors.push(error.message));
  const backend = new URL(backendConfig.url);
  const key = "sb-"+backend.hostname.split(".")[0]+"-auth-token";
  const company = account==="company";
  const workspace = {
    card:{...card,accountType:company?"company":"personal"}, profile:{city:null,region:null},
    reviewer:account==="reviewer", organization:company?{profile_id:id,kind:"company"}:null,
    professions:[], requests:[], contacts:[],
  };
  const responses = {
    usernames:[{user_id:id,username:handle}], profiles:[{id,display_name:card.name}],
    jcard_profiles:[{profile_id:id,handle}], jobin_professional_workspace:workspace,
    jobin_safety_status:{accountBlocked:false,moderator:false,providersReady:false}, jobin_professional_catalog:{categories:[],professions:[]},
    is_identity_reviewer:account==="identity",
    identity_review_queue:[],identity_review_history:[],
    jobeen_own_employment_review_pending:false, jobeen_wallet_availability_preference:false,
    jobeen_wallet_maintenance:{warning:0,removed:0}, jobeen_contact_count:0,
  };
  const context = page.context();
  await context.routeWebSocket("**/*", socket=>socket.close());
  await context.route("**/*", async route=>{
    const request = route.request();
    const url = new URL(request.url());
    if(url.origin===origin){
      const file = resolve(dist,request.isNavigationRequest()?"index.html":"."+decodeURIComponent(url.pathname));
      if(file.startsWith(dist+sep)&&existsSync(file))return route.fulfill({path:file});
    }
    if(url.hostname==="images.unsplash.com")return route.fulfill({contentType:"image/svg+xml",body:'<svg xmlns="http://www.w3.org/2000/svg" width="80" height="80"/>'});
    if(url.origin===backend.origin){
      if(url.pathname==="/functions/v1/jcard-cover-read")return route.fulfill({json:{path:null,url:null}});
      if(url.pathname==="/auth/v1/user")return route.fulfill({json:user});
      if(url.pathname.startsWith("/rest/v1/")){
        const name = url.pathname.split("/").at(-1);
        const data = responses[name]??[];
        const single = request.headers().accept?.includes("vnd.pgrst.object");
        return route.fulfill({json:single&&Array.isArray(data)?data[0]??null:data});
      }
    }
    errors.push("Recurso bloqueado: "+url.origin+url.pathname);
    return route.abort();
  });
  await context.addInitScript(({key,session,account,theme})=>{
    localStorage.setItem("jobin.theme",theme);
    if(account!=="guest")localStorage.setItem(key,JSON.stringify(session));
  },{key,session,account,theme});
  await page.goto(origin+path);
  return {page,errors};
}

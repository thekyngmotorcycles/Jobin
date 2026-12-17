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
  const reviews = account==="reviews";
  const decisions = [];
  const enrollment=account==="enroll";
  const identity=reviews||account==="identity"||enrollment;
  const mfa={verified:false,granted:true,queueReads:0,moderationQueueReads:0,verifications:0,preflightReads:0};
  const factor={id:"00000000-0000-4000-8000-000000000099",factor_type:"totp",status:"verified"};
  const workspace = {
    card:{...card,accountType:company?"company":"personal"}, profile:{city:null,region:null},
    reviewer:reviews||account==="reviewer", organization:company?{profile_id:id,kind:"company"}:null,
    professions:[], requests:[], contacts:[],
  };
  const responses = {
    usernames:[{user_id:id,username:handle}], profiles:[{id,display_name:card.name}],
    jcard_profiles:[{profile_id:id,handle}], jobin_professional_workspace:workspace,
    jobin_safety_status:{contentCount:0,employerCount:0,permanent:false,accountBlocked:false,mediaBlocked:false,contentUntil:null,employerUntil:null,reason:null,moderator:reviews,providersReady:false,incidents:[],appeals:[]}, jobin_professional_catalog:{categories:[],professions:[]},
    is_identity_reviewer:identity,
    identity_review_queue:[],identity_review_history:[],
    jobeen_own_employment_review_pending:false, jobeen_wallet_availability_preference:false,
    jobeen_wallet_maintenance:{warning:0,removed:0}, jobeen_contact_count:0,
  };
  if(reviews){
    const submitted = "2026-01-01T12:00:00Z";
    responses.identity_review_queue=[{id:"id1",user_id:"other",country_code:"AR",document_type:"ID",legal_name:"Caso uno",status:"pending",submitted_at:submitted}];
    responses.jobin_credential_queue=[{id:"cert",owner_id:"other",owner:"Caso dos",label:"Oficio",status:"pending",request_kind:"person"}];
    responses.jobin_safety_review_queue={
      reports:[{id:"report",company_id:"company",accused_id:"other",work_media_id:"media",description:"Caso tres"}],
      appeals:[{id:"appeal",user_id:"other",incident_id:"incident",status:"pending",reason:"Caso cuatro"}],
      held:[{id:"media",creator_id:"other",title:"Caso cinco",kind:"video"}],
    };
    responses.reports=[{id:"general",reporter_id:"other",subject_id:null,reason:"Caso seis",created_at:submitted}];
  }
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
      const currentUser={...user,factors:mfa.verified?[factor]:[]};
      if(url.pathname==="/auth/v1/user")return route.fulfill({json:currentUser});
      if(enrollment&&url.pathname==="/auth/v1/factors"){
        const secret="JBSWY3DPEHPK3PXP";
        return route.fulfill({json:{id:factor.id,type:"totp",totp:{secret,uri:"otpauth://totp/Jobin?secret="+secret,qr_code:"<svg/>"}}});
      }
      if(enrollment&&url.pathname==="/auth/v1/factors/"+factor.id+"/challenge")
        return route.fulfill({json:{id:"challenge",type:"totp"}});
      if(enrollment&&url.pathname==="/auth/v1/factors/"+factor.id+"/verify"){
        const body=request.postDataJSON();
        if(body.code!=="123456"||body.challenge_id!=="challenge")
          return route.fulfill({status:422,json:{message:"Invalid code"}});
        mfa.verified=true;mfa.verifications++;
        return route.fulfill({json:{...session,user:{...user,factors:[factor]},expires_in:3600,token_type:"bearer"}});
      }
      if(url.pathname.startsWith("/rest/v1/")){
        const name = url.pathname.split("/").at(-1);
        if(name==="jobin_jadmin_access"){
          mfa.preflightReads++;
          return route.fulfill({json:{
            identity:identity&&mfa.granted,credentials:workspace.reviewer,moderation:reviews,
            remaining:enrollment&&!mfa.verified?0:1500,
          }});
        }
        if(name==="identity_review_queue")mfa.queueReads++;
        if(name==="jobin_safety_review_queue")mfa.moderationQueueReads++;
        if(reviews && request.method()==="HEAD" && ["reports","credential_requests"].includes(name)){
          return route.fulfill({status:200,headers:{"Access-Control-Expose-Headers":"Content-Range","Content-Range":name==="reports"?"*/101":"*/208"}});
        }
        if(reviews && ["identity_review_decide","jobin_decide_credential","jobin_review_employer_report","jobin_review_safety_appeal"].includes(name)){
          decisions.push([name,request.postDataJSON()]);
          if(name==="identity_review_decide"){
            responses.identity_review_queue=[];
            return route.fulfill({json:true});
          }
          if(name==="jobin_decide_credential")responses.jobin_credential_queue=[];
          if(name==="jobin_review_employer_report")responses.jobin_safety_review_queue.reports=[];
          if(name==="jobin_review_safety_appeal")responses.jobin_safety_review_queue.appeals=[];
          return route.fulfill({status:204});
        }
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
  return {page,errors,decisions,mfa};
}

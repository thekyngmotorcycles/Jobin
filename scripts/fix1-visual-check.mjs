import {createServer} from "node:http";
import {readFileSync,existsSync,mkdirSync,writeFileSync,statSync,createReadStream} from "node:fs";
import {resolve,extname} from "node:path";
import {pathToFileURL} from "node:url";
import assert from "node:assert/strict";
const {chromium}=await import(pathToFileURL(process.env.VISUAL_PLAYWRIGHT).href);
const root=resolve("dist"),output=resolve("visual-evidence");mkdirSync(output,{recursive:true});
const types={".js":"application/javascript",".html":"text/html",".css":"text/css",".json":"application/json",".ttf":"font/ttf",".woff":"font/woff",".woff2":"font/woff2",".png":"image/png",".jpg":"image/jpeg",".webp":"image/webp",".mp4":"video/mp4",".wasm":"application/wasm"};
const server=createServer((req,res)=>{
 let path=resolve(root,"."+decodeURIComponent(new URL(req.url,"http://localhost").pathname));
 if(!path.startsWith(root+"/")||!existsSync(path)||!statSync(path).isFile())path=resolve(root,"index.html");
 const size=statSync(path).size;res.setHeader("Content-Type",types[extname(path)]||"application/octet-stream");res.setHeader("Accept-Ranges","bytes");
 const range=req.headers.range?.match(/^bytes=(\d+)-(\d*)$/);
 if(range){const start=Number(range[1]),end=Math.min(size-1,range[2]?Number(range[2]):size-1);if(start>end){res.writeHead(416,{"Content-Range":"bytes */"+size});res.end();return;}res.writeHead(206,{"Content-Range":"bytes "+start+"-"+end+"/"+size,"Content-Length":end-start+1});createReadStream(path,{start,end}).pipe(res);}
 else{res.setHeader("Content-Length",size);createReadStream(path).pipe(res);}
});
await new Promise(r=>server.listen(0,"127.0.0.1",r));const origin="http://127.0.0.1:"+server.address().port;
const browser=await chromium.launch({headless:true,args:["--autoplay-policy=no-user-gesture-required"]});
const owner="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",sid="bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",now=Math.floor(Date.now()/1000);
const user={id:owner,aud:"authenticated",role:"authenticated",email:"visual@example.invalid",app_metadata:{provider:"email"},user_metadata:{account_setup_completed:true},created_at:"2026-01-01T00:00:00Z"};
const b64=o=>Buffer.from(JSON.stringify(o)).toString("base64url");
const session={access_token:b64({alg:"HS256",typ:"JWT"})+"."+b64({sub:owner,session_id:sid,exp:now+3600,iat:now,role:"authenticated",aud:"authenticated"})+".synthetic",refresh_token:"synthetic",expires_at:now+3600,expires_in:3600,token_type:"bearer",user};
const backendSource=readFileSync("src/lib/backend-config.ts","utf8");
const backend=new URL(backendSource.match(/"url":\s*"([^"]+)"/)[1]);const storage="sb-"+backend.hostname.split(".")[0]+"-auth-token";
const report=[];
const wait=async(fn,description,timeout=12000)=>{const until=Date.now()+timeout;while(Date.now()<until){if(await fn())return;await new Promise(r=>setTimeout(r,150));}throw Error(description);};
try{
 for(const [device,width,height] of [["jelly",320,569],["galaxy",360,780],["iphone",402,874]])for(const theme of ["light","dark"]){
  const id=device+"-"+theme,ctx=await browser.newContext({viewport:{width,height},deviceScaleFactor:1,isMobile:true,hasTouch:true,colorScheme:theme});
  await ctx.addInitScript(({storage,session,theme,owner,sid})=>{localStorage.setItem(storage,JSON.stringify(session));localStorage.setItem("jobin.theme",theme);localStorage.setItem("jobeen.session.started.v3."+owner+"."+sid,String(Date.now()));},{storage,session,theme,owner,sid});
  let mediaMode="hold",held=[],mediaCount=0;const page=await ctx.newPage(),errors=[];page.on("pageerror",e=>errors.push(String(e)));
  await ctx.route("**/*",async route=>{
   const url=new URL(route.request().url()),method=route.request().method();
   if(url.origin===origin){
    if(url.pathname.endsWith(".mp4")){mediaCount++;if(mediaMode==="hold"){held.push(route);return;}if(mediaMode==="error")return route.fulfill({status:404,body:"synthetic failure"});}
    return route.continue();
   }
   if(url.origin===backend.origin){
    const headers={"access-control-allow-origin":"*","access-control-allow-headers":"*","access-control-allow-methods":"*","content-range":"0-0/0"};
    if(method==="OPTIONS")return route.fulfill({status:204,headers});
    if(url.pathname==="/auth/v1/user")return route.fulfill({status:200,json:user,headers});
    if(url.pathname.startsWith("/rest/v1/")){
     const key=url.pathname.slice("/rest/v1/".length);
     const record={usernames:{username:"visualtest"},profiles:{id:owner,display_name:"Visual Test"},jcard_profiles:{profile_id:owner,handle:"visualtest"},"rpc/jobin_safety_status":{accountBlocked:false,mediaBlocked:false,incidents:[],appeals:[]}}[key];
     const single=(route.request().headers().accept||"").includes("object");
     const data=record?(key.startsWith("rpc/")?record:single?record:[record]):single?null:[];
     return route.fulfill({status:200,json:data,headers});
    }
   }
   // No real backend, media origin, or third-party request is ever forwarded.
   return route.abort();
  });
  const snap=async state=>page.screenshot({path:resolve(output,id+"-"+state+".png")});
  try{
   await page.goto(origin+"/videos",{waitUntil:"domcontentloaded"});
   // An initial protected deep link can be redirected to Casa during verification.
   await wait(async()=>await page.getByTestId("tab-videos").count()>0,"synthetic session never reached tabs",25000);
   if(!new URL(page.url()).pathname.endsWith("/videos")){await page.goto(origin+"/videos",{waitUntil:"domcontentloaded"});}
   await page.getByText("Cargando video…",{exact:true}).first().waitFor({timeout:20000});
   await snap("loading");mediaMode="ready";for(const r of held.splice(0))await r.continue().catch(()=>{});
   await wait(()=>page.locator("video").evaluateAll(vs=>vs.some(v=>v.readyState>=2&&!v.paused&&v.currentTime>0)),"no playing video");
   await snap("playing");
   const playing=page.getByRole("button",{name:"Pausar video",exact:true}).first();
   await playing.click({position:{x:Math.round(width*.4),y:Math.round(height*.30)},force:true});
   await wait(()=>page.getByLabel("Posición de reproducción",{exact:true}).count()>0,"progress unavailable after pause");
   await wait(()=>page.locator("video").evaluateAll(vs=>vs.every(v=>v.paused)),"video did not pause");
   await snap("paused");
   const progress=page.getByLabel("Posición de reproducción",{exact:true}).first();const box=await progress.boundingBox();assert.ok(box&&box.width>0);
   await page.mouse.click(box.x+box.width*.66,box.y+box.height*.75);
   await wait(()=>page.locator("video").evaluateAll(vs=>vs.some(v=>v.currentTime>1.8&&v.currentTime<3.8)),"seek did not update position");
   await snap("seek");
   await page.getByRole("button",{name:"Reproducir video",exact:true}).first().click({position:{x:Math.round(width*.4),y:Math.round(height*.30)},force:true});
   await wait(()=>page.locator("video").evaluateAll(vs=>vs.some(v=>!v.paused)),"resume failed");
   await page.getByRole("tab",{name:"Siguiendo",exact:true}).click();
   await page.getByText("No hay Flashes disponibles",{exact:true}).waitFor();await snap("empty");
   mediaMode="error";
   await page.reload({waitUntil:"domcontentloaded"}); 
   await page.getByText("No se pudo cargar el video.",{exact:true}).first().waitFor({timeout:25000});
   await snap("error");
   mediaMode="ready";
   await page.getByRole("button",{name:"Reintentar",exact:true}).first().click();
   await wait(()=>page.locator("video").evaluateAll(vs=>vs.some(v=>v.readyState>=2&&!v.paused)),"retry did not recover");
   await snap("retry");
   assert.ok(mediaCount>0);report.push({device,width,height,theme,result:"pass",mediaCount,errors:errors.length});
  }catch(e){await snap("failure").catch(()=>{});report.push({device,width,height,theme,result:"fail",reason:String(e),url:page.url(),body:(await page.locator("body").innerText().catch(()=>"")).slice(0,400),errors:errors.slice(0,3)});}
  finally{mediaMode="error";for(const r of held.splice(0))await r.abort().catch(()=>{});await ctx.close();writeFileSync(resolve(output,"results.json"),JSON.stringify(report,null,2));console.log(JSON.stringify(report.at(-1)));}
 }
}finally{await browser.close();server.close();}
assert.equal(report.filter(r=>r.result==="pass").length,6,"visual matrix incomplete");

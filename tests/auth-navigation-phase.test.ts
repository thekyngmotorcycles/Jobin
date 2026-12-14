import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync,readdirSync} from "node:fs";
import {classifyAuthNavigation} from "../src/lib/auth-navigation-phase.ts";
test("unsigned, unresolved and onboarding sessions never select signed-in routes",()=>{
 assert.equal(classifyAuthNavigation(false,false,"A",false),"checking");
 assert.equal(classifyAuthNavigation(true,true,"A",false),"checking");
 assert.equal(classifyAuthNavigation(true,false,null,false),"signed-out");
 assert.equal(classifyAuthNavigation(true,false,null,true),"signed-out");
 assert.equal(classifyAuthNavigation(true,false,"A",true),"onboarding");
 assert.equal(classifyAuthNavigation(true,false,"B",false),"signed-in");
});
test("The neutral entry is public and all account routes are phase protected",()=>{
 const layout=readFileSync("src/app/_layout.tsx","utf8");
 const matches=[...layout.matchAll(/<Stack\.Protected guard=\{phase==="([^"]+)"\}>([\s\S]*?)<\/Stack\.Protected>/g)];
 const routes=new Map<string,string>();
 for(const [,phase,group] of matches){
  for(const [,name] of group.matchAll(/<Stack\.Screen name="([^"]+)"/g)){
   assert.ok(!routes.has(name));routes.set(name,phase);
  }
 }
 const outsideGuards=layout.replace(/<Stack\.Protected[\s\S]*?<\/Stack\.Protected>/g,"");
 assert.deepEqual([...outsideGuards.matchAll(/<Stack\.Screen name="([^"]+)"/g)].map(match=>match[1]),["index"]);
 const paths=readdirSync("src/app",{recursive:true}) as string[];
 for(const path of paths){
  if(!path.endsWith(".tsx")||path.endsWith("_layout.tsx")||path.startsWith("(tabs)/"))continue;
  const name=path.slice(0,-4);
  if(name==="index"){assert.equal(routes.has(name),false);continue;}
  const expected=name==="security-loading"?"checking":name==="choose-username"?"onboarding":["login","account","recover-account"].includes(name)?"signed-out":"signed-in";
  assert.equal(routes.get(name),expected,name);
 }
 assert.equal(routes.get("(tabs)"),"signed-in");
 assert.ok(layout.includes('phase==="signed-in"&&isBrowserPage'));
 const gate=readFileSync("src/components/AuthGate.tsx","utf8");
 assert.ok(gate.includes("await supabase.auth.getUser()"));
 assert.ok(gate.includes("verified.data.user?.id!==owner"));
 assert.ok(!gate.includes("router.replace("));
});

test("Verified cold web links restore only the supported browsing destinations",async()=>{
 const {webBrowseEntry}=await import("../src/lib/web-browse-entry.ts");
 const user="fcaca606-a03d-45e2-a4d8-792145bb378e";
 assert.deepEqual(webBrowseEntry("/jcard","?user="+user+"&card=business&next=https://example.com"),
  {pathname:"/jcard",params:{user,card:"business"}});
 assert.equal(webBrowseEntry("/jcard","?user="+user+"&user="+user),null);
 assert.equal(webBrowseEntry("/jcard","?user=invalid"),null);
 assert.equal(webBrowseEntry("/jshop/map","?next=https://example.com"),"/jshop/map");
 assert.equal(webBrowseEntry("/jshop/recent",""),"/jshop/recent");
 assert.equal(webBrowseEntry("/panel-module","?module=team"),null);
 assert.equal(webBrowseEntry("//example.com/jcard","?user="+user),null);
});

test("Cold web navigation restores only exact shared post and JShop detail IDs",async()=>{
 const {webBrowseEntry}=await import("../src/lib/web-browse-entry.ts");
 const id="fcaca606-a03d-45e2-a4d8-792145bb378e";
 assert.deepEqual(webBrowseEntry("/post/"+id.toUpperCase(),"?next=https://example.com"),{pathname:"/post/[id]",params:{id}});
 assert.deepEqual(webBrowseEntry("/jshop/item/"+id,"?id=wrong"),{pathname:"/jshop/item/[id]",params:{id}});
 for(const path of ["/post/create","/post/"+id+"/extra","/post/"+id+"/","/post/%2F"+id,"/jshop/item/not-an-id","//evil.test/post/"+id,"/jshop/item/"+id+"/extra"]){
  assert.equal(webBrowseEntry(path,""),null,path);
 }
});

test("Android launch intent restores only canonical Jobin post and JShop detail routes",async()=>{
 const {androidSharedDetailEntry}=await import("../src/lib/web-browse-entry.ts");
 const id="fcaca606-a03d-45e2-a4d8-792145bb378e";
 for(const prefix of ["jobin://","jobin:///"]){
  assert.deepEqual(androidSharedDetailEntry(prefix+"post/"+id.toUpperCase()),{pathname:"/post/[id]",params:{id}});
  assert.deepEqual(androidSharedDetailEntry(prefix+"jshop/item/"+id),{pathname:"/jshop/item/[id]",params:{id}});
 }
 for(const url of [null,"jobin://","jobin:///?code=fixture","jobin://post/create",
  "jobin://jshop/map","jobin:///panel-module","https://example.test/post/"+id,
  "jobin://evil.test/post/"+id,"jobin://post/"+id+"?id=other","jobin://post/"+id+"#fragment",
  "jobin://post/"+id+"\n","jobin:////post/"+id,"jobin://post/"+id+"/",
  "jobin://post/%2F"+id,"jobin://jshop/item/not-an-id"]){
  assert.equal(androidSharedDetailEntry(url),null,String(url));
 }
});

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import ts from "typescript";
import type {MessageScope} from "../src/lib/session-continuity.ts";

const {outputText}=ts.transpileModule(readFileSync("src/lib/jadmin-mfa.ts","utf8"),{
 compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
});
const first={owner:"one",session:"login-1"};
function fixture(){
 let current=first;
 const calls:string[]=[];
 const server:{identity:boolean;credentials:boolean;moderation:boolean;remaining:number;owner:boolean}={
  identity:false,credentials:false,moderation:false,remaining:0,owner:true,
 };
 const check=async(scope:MessageScope)=>{
  if(scope.session!==current.session||scope.owner!==current.owner)throw Error("session changed");
 };
 const mfa={
  listFactors:async()=>({data:{totp:[{id:"existing",friendly_name:"Phone"}],all:[]}}),
  enroll:async()=>({data:{id:"new",totp:{secret:"synthetic",uri:"otpauth://totp/test"}}}),
  challenge:async()=>{calls.push("challenge");return {data:{id:"step"}};},
  verify:async(args:unknown)=>{
   assert.deepEqual(args,{challengeId:"step",factorId:"existing",code:"123456"});
   calls.push("verify");return {error:null};
  },
 };
 const modules={
  "./message-session":{captureMessageScope:async()=>current,assertMessageScope:check},
  "./supabase":{requireSupabase:()=>({auth:{mfa},rpc:(name:string)=>{
   assert.equal(name,"jobin_jadmin_access");
   return {retry:async(flag:boolean)=>{assert.equal(flag,false);return {data:server};}};
  }})},
 };
 const api={} as typeof import("../src/lib/jadmin-mfa.ts");
 new Function("require","exports",outputText)((id:keyof typeof modules)=>modules[id],api);
 return {api,mfa,server,calls,switchTo:(next:MessageScope)=>{current=next;}};
}

test("Only server capabilities allow discovery. Owner alone grants no action and missing assurance fails closed",async()=>{
 const {api,server}=fixture();
 assert.equal(api.eligible(await api.readJAdminAccess()),false);
 server.identity=true;
 const identity=await api.readJAdminAccess();
 assert.equal(api.eligible(identity,"identity"),true);
 assert.equal(api.eligible(identity,"moderation"),false);
 assert.equal(api.eligible(identity,"credentials"),false);
 assert.ok(identity.expiresAt<=Date.now());
 server.remaining=NaN;
 await assert.rejects(api.readJAdminAccess(),/autorización/);
});

test("Use the existing TOTP factor, require a fresh server result after verification, never grant locally",async()=>{
 const {api,calls,server}=fixture();
 server.credentials=true;
 const [factor]=await api.listAdminFactors(first);
 await assert.rejects(api.verifyAdminFactor(first,factor.id,"123"),/seis/);
 await api.verifyAdminFactor(first,factor.id,"123456");
 assert.deepEqual(calls,["challenge","verify"]);
 assert.ok((await api.readJAdminAccess()).expiresAt<=Date.now());
 server.remaining=600;
 assert.ok((await api.readJAdminAccess()).expiresAt>Date.now());
});

test("Discard enrollment secrets and stop before verifying a challenge after a login change",async()=>{
 for(const next of [{owner:"two",session:"login-2"},{owner:"one",session:"login-3"}]){
  const {api,calls,mfa,switchTo}=fixture();
  const enroll=mfa.enroll;
  mfa.enroll=async()=>{switchTo(next);return enroll();};
  await assert.rejects(api.enrollAdminFactor(first),/session changed/);
  switchTo(first);
  const challenge=mfa.challenge;
  mfa.challenge=async()=>{switchTo(next);return challenge();};
  await assert.rejects(api.verifyAdminFactor(first,"existing","123456"),/session changed/);
  assert.deepEqual(calls,["challenge"]);
 }
});

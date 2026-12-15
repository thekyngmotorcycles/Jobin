import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {allowHostedJQuote,checkHostedJQuote} from "../src/lib/jquote-hosted-access.ts";

const origin="https://nwiimdmtddjquwxtjxmw.supabase.co";
test("hosted JQuote is off by default and pinned only to the authorized HTTPS project",()=>{
 assert.equal(allowHostedJQuote(undefined,origin),false);
 assert.equal(allowHostedJQuote("0",origin),false);
 assert.equal(allowHostedJQuote("1",origin),true);
 assert.equal(allowHostedJQuote("1",origin+"/"),true);
 for(const url of [undefined,origin.replace("https:","http:"),"https://mkvzkvkmrribcaecvphq.supabase.co","http://127.0.0.1:54321",origin+":443",origin+"/path",origin+"/?",origin+"/#",origin+".example",origin.replace("https://","https://user@")," "+origin]){
  assert.equal(allowHostedJQuote("1",url),false,url);
 }
});

test("only a literal true and confirmation of the same scope opens JQuote",async()=>{
 const signal=new AbortController().signal;
 let checks=0;
 assert.equal(await checkHostedJQuote(async()=>({data:true,error:null}),async()=>{checks++;},signal),true);
 assert.equal(checks,2);
 for(const data of [false,null,undefined,"true",1,[true],{allowed:true}]){
  assert.equal(await checkHostedJQuote(async()=>({data,error:null}),async()=>{},signal),false);
 }
 assert.equal(await checkHostedJQuote(async()=>({data:true,error:{code:"PGRST202"}}),async()=>{},signal),false);
 assert.equal(await checkHostedJQuote(async()=>{throw Error("offline");},async()=>{},signal),false);
 checks=0;
 assert.equal(await checkHostedJQuote(async()=>({data:true,error:null}),async()=>{
  if(++checks===2)throw Error("replaced session");
 },signal),false);
});

test("an unmounted or blurred entry ignores late confirmation and stops before making a cancelled request",async()=>{
 const controller=new AbortController();
 let respond!:(result:{data:boolean;error:null})=>void;
 const late=new Promise<{data:boolean;error:null}>(r=>{respond=r;});
 const result=checkHostedJQuote(()=>late,async()=>{},controller.signal);
 await Promise.resolve();
 controller.abort();
 respond({data:true,error:null});
 assert.equal(await result,false);
 let calls=0;
 assert.equal(await checkHostedJQuote(async()=>{calls++;return {data:true,error:null};},async()=>{},controller.signal),false);
 assert.equal(calls,0);
});

test("the client uses a scoped JWT, one non-retried RPC, and a session-keyed preview boundary",()=>{
 const runtime=readFileSync("src/lib/jquote-runtime.ts","utf8");
 const entry=readFileSync("src/components/JQuoteEntry.tsx","utf8");
 assert.match(runtime,/EXPO_PUBLIC_JOBEEN_SECURITY_PILOT!=="1"&&allowHostedJQuote/);
 assert.match(runtime,/if\(scope.session!==session\|\|signal.aborted\)return null;/);
 assert.match(runtime,/rpc\("jobin_jquote_available"\)\.abortSignal\(signal\)\.retry\(false\)/);
 assert.match(runtime,/return allowed\?makeWorkspace\(scope,client\):null/);
 assert.match(entry,/<HostedEntry key=\{session\}/);
 assert.match(entry,/if\(active===foreground\)return;/);
 assert.match(entry,/return\(\)=>\{remove\(\);pending\?\.abort\(\);\}/);
 assert.doesNotMatch(entry,/setInterval/);
});

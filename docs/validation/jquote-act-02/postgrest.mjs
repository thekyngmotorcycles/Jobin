// Reuses ACT-01's real gateway: local PostgreSQL, real JWT validation,
// actual Supabase SDK and candidate SQL. No requests to Supabase hosted.
import assert from 'node:assert/strict';
import {createHmac,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {createServer} from 'node:http';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {checkHostedJQuote} from '../../../src/lib/jquote-hosted-access.ts';

const rest=new URL(process.env.PGRST_LOCAL_URL||'http://127.0.0.1:54329');
assert.equal(rest.hostname,'127.0.0.1');
assert.equal(rest.protocol,'http:');
assert.equal(rest.pathname,'/');
assert.equal(process.env.PGHOST,'127.0.0.1');
assert.equal(process.env.PGDATABASE,'jobin_act02');
const secret=process.env.PGRST_JWT_SECRET;
assert.ok(secret?.startsWith('synthetic-jobin-act02-'));
const here=fileURLToPath(new URL('.',import.meta.url));
const ids=['a1111111-1111-4111-8111-111111111111','b2222222-2222-4222-8222-222222222222','c3333333-3333-4333-8333-333333333333'];
const sessions=['a1111111-aaaa-4111-8111-111111111111','b2222222-bbbb-4222-8222-222222222222','c3333333-cccc-4333-8333-333333333333'];
function psql(args,ok=true){
 const r=spawnSync(process.env.PSQL||'psql',['-X','-v','ON_ERROR_STOP=1',...args],{encoding:'utf8'});
 assert.equal(r.status===0,ok,r.stderr||r.stdout||String(r.error||r.status));
 return r.stdout.trim();
}
function jwt(i,s=i,role='authenticated'){
 const json=value=>Buffer.from(JSON.stringify(value)).toString('base64url');
 const body=json({alg:'HS256',typ:'JWT'})+'.'+json({role,sub:ids[i],session_id:sessions[s],exp:Math.floor(Date.now()/1000)+1200});
 return body+'.'+createHmac('sha256',secret).update(body).digest('base64url');
}
// Forward verb, JSON, headers and status; only remove /rest/v1 like in ACT-01.
const requests=[];
const server=createServer(async(req,res)=>{
 try{
  assert.match(req.url,/^\/rest\/v1\/rpc\/[a-z_]+$/);
  const body=[];for await(const chunk of req)body.push(chunk);
  const target=new URL(req.url.slice('/rest/v1'.length),rest);
  const headers=new Headers(req.headers);
  for(const name of ['host','connection','content-length','accept-encoding'])headers.delete(name);
  const out=await fetch(target,{method:req.method,headers,body:Buffer.concat(body)});
  requests.push({path:target.pathname,status:out.status});
  res.writeHead(out.status,{'content-type':out.headers.get('content-type')||'application/json'});
  res.end(Buffer.from(await out.arrayBuffer()));
 }catch{res.writeHead(502);res.end();}
});
await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
const make=(i,s=i,role)=>createClient('http://127.0.0.1:'+server.address().port,'only-a-synthetic-public-key',{accessToken:async()=>jwt(i,s,role)});
const [client,provider,other]=ids.map((_,i)=>make(i));
const rpc=(sdk,name,args)=>sdk.rpc(name,args).retry(false);
const gate=(sdk,assertScope=async()=>{})=>{
 const {signal}=new AbortController();
 return checkHostedJQuote(()=>sdk.rpc('jobin_jquote_available').abortSignal(signal).retry(false),assertScope,signal);
};
const list=sdk=>rpc(sdk,'jobin_service_case_list',{filter_name:'all',after_id:null,page_size:20});
const mode=value=>psql(['-c',"update private.jobin_jquote_rollout set mode='"+value+"' where singleton"]);
const pilot=(a=ids[0],b=ids[1],ok=true)=>psql(['-v','cliente_id='+a,'-v','proveedor_id='+b,'-f',here+'08-piloto.sql'],ok);
const off=()=>psql(['-f',here+'09-desactivar.sql']);
try{
 assert.deepEqual(await Promise.all([client,provider,other].map(x=>gate(x))),[false,false,false]);
 assert.equal((await list(provider)).error?.code,'42501');
 const deniedWrite=await rpc(provider,'jobin_service_receiving_set',{enabled:true});
 assert.equal(deniedWrite.error?.code,'42501');
 pilot(ids[0],ids[0],false);
 pilot();
 pilot(ids[0],ids[2],false);
 assert.deepEqual(await Promise.all([client,provider,other].map(x=>gate(x))),[true,true,false]);
 assert.equal(await gate(make(0,1)),false);
 assert.equal(await gate(make(0,0,'anon')),false);
 assert.equal((await list(other)).error?.code,'42501');
 let scopeChecks=0;
 assert.equal(await gate(provider,async()=>{if(++scopeChecks===2)throw Error('Session changed');}),false);
 assert.equal((await rpc(provider,'jobin_service_receiving_read')).data,false);
 const request={op:randomUUID(),payload:{recipientId:ids[1],kind:'repair',source:'inbox',description:'Synthetic pilot check',area:'City',availability:''}};
 assert.equal((await rpc(client,'jobin_service_case_create',request)).error?.code,'42501');
 assert.equal((await rpc(provider,'jobin_service_receiving_set',{enabled:true})).data,true);
 const created=await rpc(client,'jobin_service_case_create',request);
 assert.ifError(created.error);assert.ok(created.data.id);
 assert.equal((await list(provider)).data[0].id,created.data.id);

 off();
 assert.equal(await gate(provider),false);
 assert.equal((await list(provider)).error?.code,'42501');
 mode('on');
 assert.deepEqual(await Promise.all([client,provider,other].map(x=>gate(x))),[true,true,true]);
 assert.equal((await rpc(other,'jobin_service_case_read',{target:created.data.id})).data,null);
 assert.equal((await list(provider)).data[0].id,created.data.id);
 off();
 assert.equal(await gate(provider),false);
 console.log(JSON.stringify({postgrest:'real',modes:['off','pilot','off','on','off'],syntheticAccounts:3,
  cases:['ineligible pilot','wrong JWT session','anonymous','scope rotation','consent','rollout does not bypass case access','records retained'],
  requests:requests.length,capabilityRequests:requests.filter(r=>r.path.endsWith('jobin_jquote_available')).length,lastMode:'off'}));
}finally{
 off();
 await new Promise(resolve=>server.close(resolve));
}

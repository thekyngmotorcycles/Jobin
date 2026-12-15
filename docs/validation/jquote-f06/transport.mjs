import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {mkdtempSync,readFileSync,readdirSync,rmSync} from 'node:fs';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createClient} from '@supabase/supabase-js';
import {createJQuoteWorkspace} from '../../../src/lib/jquote-workspace.ts';
import {createJQuoteRpcTransport} from '../../../src/lib/jquote-rpc-transport.ts';
import {createQuoteEditorDraft} from '../../../src/lib/quote-draft.ts';
import {randomUUID} from 'node:crypto';
const root=fileURLToPath(new URL('../../../',import.meta.url));
const packageDir=process.env.JQUOTE_PGLITE_DIR;
if(!packageDir)throw Error("Set JQUOTE_PGLITE_DIR to a disposable npm installation directory (see F06 docs).");
const localRequire=createRequire(resolve(packageDir,'package.json'));
const {PGlite}=localRequire('@electric-sql/pglite');
const {pgcrypto}=localRequire('@electric-sql/pglite/contrib/pgcrypto');
const {btree_gist}=localRequire('@electric-sql/pglite/contrib/btree_gist');
const temp=mkdtempSync(resolve(tmpdir(),'f06-persistent-pg-'));
let db=new PGlite(temp,{extensions:{pgcrypto,btree_gist}});
const users=[
 {owner:'a1111111-1111-4111-8111-111111111111',session:'a1111111-aaaa-4111-8111-111111111111'},
 {owner:'b2222222-2222-4222-8222-222222222222',session:'b2222222-bbbb-4222-8222-222222222222'},
 {owner:'c3333333-3333-4333-8333-333333333333',session:'c3333333-cccc-4333-8333-333333333333'}
];
const tokens=new Map(users.map((u,i)=>['Bearer local-fixture-'+i,u]));
// A test-only HTTP bridge for the actual SDK request, not a PostgREST substitute.
const signatures={
 jobin_service_receiving_set:{enabled:'boolean'},
 jobin_service_case_create:{op:'uuid',payload:'jsonb'},
 jobin_service_case_read:{target:'uuid'},
 jobin_service_case_list:{filter_name:'text',after_id:'uuid',page_size:'integer'},
 jobin_service_case_transition:{target:'uuid',expected:'bigint',op:'uuid',action_name:'text'},
 jobin_quote_draft_read:{target:'uuid'},
 jobin_quote_draft_save:{op:'uuid',target:'uuid',expected:'bigint',payload:'jsonb'},
 jobin_quote_draft_save_for_case:{op:'uuid',target:'uuid',expected:'bigint',target_case:'uuid',expected_case:'bigint',payload:'jsonb'},
 jobin_quote_draft_list_for_case:{target:'uuid',after_id:'uuid',page_size:'integer'},
 jobin_quote_version_list:{target:'uuid',before_version:'bigint',page_size:'integer'},
 jobin_quote_version_read:{target:'uuid',version_id:'uuid'},
 jobin_quote_version_send:{target:'uuid',expected_case:'bigint',target_draft:'uuid',expected_draft:'bigint',expected_latest:'bigint',expiry:'timestamptz',op:'uuid'},
 jobin_quote_version_decide:{target:'uuid',version_id:'uuid',expected_case:'bigint',expected_version:'bigint',decision:'text',op:'uuid'},
 jobin_quote_library_read:{k:'text',item:'text'},
 jobin_quote_library_save:{k:'text',item:'text',expected:'bigint',op:'uuid',payload:'jsonb'}
};
const log=[];
const server=createServer(async(req,res)=>{
 res.setHeader('content-type','application/json');
 try{
  const identity=tokens.get(req.headers.authorization);assert.ok(identity);
  const name=req.url?.match(/^\/rest\/v1\/rpc\/([a-z_]+)$/)?.[1];
  assert.ok(req.method==='POST'&&Object.hasOwn(signatures,name));
  let body='';for await(const chunk of req)body+=chunk;
  const payload=JSON.parse(body),spec=Object.entries(signatures[name]);
  assert.deepEqual(Object.keys(payload).sort(),spec.map(([k])=>k).sort());
  log.push([name,identity.owner]);
  const output=await db.transaction(async tx=>{
   await tx.exec('set local role authenticated');
   await tx.query("select set_config('request.jwt.claim.sub',$1,true), set_config('request.jwt.claims',$2,true)",[identity.owner,JSON.stringify({session_id:identity.session})]);
   const data=await tx.query('select public.'+name+'('+spec.map(([k,t],i)=>k+'=> $'+(i+1)+'::'+t).join(',')+') as value',spec.map(([k])=>payload[k]));
   return data.rows[0].value;
  });
  res.end(JSON.stringify(output));
 }catch(error){res.statusCode=400;res.end(JSON.stringify({code:error.code||'fixture',message:error.message}));console.error('RPC rejected',req.url,error.message);}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const origin='http://127.0.0.1:'+server.address().port;
const sdk=n=>createClient(origin,'local-fixture-key',{accessToken:async()=>'local-fixture-'+n});
const make=n=>{const client=sdk(n),scope=users[n];const check=async expected=>assert.deepEqual(expected,scope);
 return createJQuoteWorkspace(scope,check,createJQuoteRpcTransport(scope,check,{scope,rpc:(...args)=>client.rpc(...args)}),randomUUID);};
const file=f=>readFileSync(resolve(root,f),'utf8');
try{
 await db.exec(file('tests/database-bootstrap.sql'));
 for(const f of readdirSync(resolve(root,'supabase/migrations')).filter(x=>x.endsWith('.sql')).sort())await db.exec(file('supabase/migrations/'+f));
 const setup=file('tests/jquote-f06-local.test.sql');
 await db.exec(setup.slice(setup.indexOf('create table auth.sessions'),setup.indexOf('\\ir')));
 for(const f of ['jquote-drafts','jquote-library','jquote-service-cases','jquote-versions','jquote-rpc-candidate','jquote-f06-local-capabilities'])
  await db.exec(file('supabase/security-review/'+f+'.sql'));
 await db.exec(setup.slice(setup.indexOf('insert into auth.users'),setup.indexOf('create function pg_temp')));
 const initial=await sdk(1).rpc('jobin_service_receiving_set',{enabled:true}).retry(false);assert.equal(initial.data,true);
 let [customer,provider,other]=users.map((_,n)=>make(n));
 const c=await customer.requests.repository.create({operationId:randomUUID(),request:{recipientId:users[1].owner,kind:'repair',source:'inbox',description:'Synthetic motor repair',area:'Ciudad',availability:''}});
 assert.equal((await provider.requests.repository.list('all',null,10)).items[0].id,c.id);
 const reviewed=await provider.requests.repository.transition({caseId:c.id,expectedRevision:c.revision,operationId:randomUUID(),action:'begin_review'});
 const line={id:1,description:'Motor',quantity:'2',unit:'unidad',price:'350',showPrice:false};
 const draft=await provider.drafts.save({kind:'create',operationId:randomUUID(),draft:{...createQuoteEditorDraft(),lines:[line]}});
 await provider.library.save({kind:'template',item:'template-one',operationId:randomUUID(),expectedRevision:0,value:{id:'template-one',name:'Plantilla privada',items:[{label:'Motor',unit:'unidad',showPrice:false}],warranty:false,conditions:false}});
 assert.equal(await customer.drafts.read(draft.id),null);
 assert.equal(await customer.library.readTemplate('template-one'),null);
 await db.close();
 db=new PGlite(temp,{extensions:{pgcrypto,btree_gist}});
 [customer,provider,other]=users.map((_,n)=>make(n));
 assert.equal((await provider.drafts.read(draft.id)).revision,1);
 assert.equal((await provider.library.readTemplate('template-one')).value.name,'Plantilla privada');
 assert.equal((await provider.requests.repository.read(c.id)).revision,reviewed.revision);
 const flow=provider.requests.editorAccess.flow;
 const opened=await flow.open(c.id,draft.id);
 const saved=await flow.save(opened,opened.draft,randomUUID());
 const now=new Date().toISOString(), expiry=new Date(Date.now()+7*86400000).toISOString();
 const review=await flow.review(saved,randomUUID(),expiry,now);
 const sent=await flow.send(review);
 assert.equal(await other.requests.quoteHistory.read(c.id,sent.id),null);
 const received=await customer.requests.quoteHistory.read(c.id,sent.id);
 assert.equal(received.customer.total,'USD 700.00');assert.equal('unitPrice' in received.customer.lines[0],false);
 const accepted=await customer.requests.decisionAccess.flow.decide(received,'accept',randomUUID(),new Date().toISOString());
 assert.equal(accepted.status,'accepted');
 assert.equal((await provider.requests.repository.read(c.id)).status,'accepted');
 console.log(JSON.stringify({postgresReopened:true,providerCustomerAndOutsider:true,sdkHttpRequests:log.length,customerTotal:received.customer.total,storedTemplateRecovered:true,outcome:accepted.status}));
}finally{
 await new Promise(r=>server.close(r));await db.close();rmSync(temp,{recursive:true,force:true});
}

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";
import * as core from "../src/lib/jadmin-core.ts";
import type { JAdminBackend } from "../src/lib/jadmin-core.ts";
import * as lifetime from "../src/lib/session-lifetime.ts";

const unused = async():Promise<never>=>{ throw Error("Unexpected request"); };
const active = {moderator:true,accountBlocked:false,providersReady:false};
const request = {id:"req",user_id:"other",status:"pending",legal_name:"Example",country_code:"AR",
  document_type:"id",submitted_at:"2026-12-01",front_path:"other/front",back_path:"other/deleted/back"};
const credential = {id:"cert",owner_id:"other",storage_path:"other/file",request_kind:"person",
  profession_code:"code",label:"Title",status:"pending",reason:null,created_at:"2026-12-01"} as const;

function fixture(changes:Partial<JAdminBackend>={}) {
  const calls:unknown[] = [];
  const backend:JAdminBackend = {
    owner:"me", count:unused, check:async()=>{}, identity:async()=>false, reviewer:async()=>false,
    safety:async()=>({...active,moderator:false}), credentials:unused, queue:unused, reports:unused,
    decide:async(...args)=>{ calls.push(args); return true; },
    document:unused, certificate:unused, evidence:unused, media:null,
    ...changes,
  };
  return {open:(only?:core.Review)=>core.prepareJAdmin(backend,only),calls};
}

test("Only independent server grants expose actions, never a local Owner or a blocked moderator",async()=>{
  for (const reviewer of [false,true]) {
    const admin = await fixture({
      identity:async()=>"true",reviewer:async()=>reviewer,safety:async()=>({...active,accountBlocked:true}),
    }).open();
    const props = admin.mobile({verification(){},moderation(){}},error=>{throw error;});
    assert.deepEqual(props.access,reviewer ? {status:"ready",modules:["verification"]} : {status:"denied"});
    assert.deepEqual(Object.keys(props.actions),reviewer ? ["verification"] : []);
    assert.equal(admin.permissions.owner,"pending");
    assert.equal(admin.identity,null);
    assert.equal(admin.moderation,null);
    assert.equal(!!admin.credentials,reviewer);
    assert.deepEqual(props.summary,{alerts:null,pending:null});
    assert.deepEqual(admin.mobile({},error=>{throw error;}).actions,{});
  }
  const failure = await fixture({reviewer:unused}).open();
  assert.equal(failure.mobile({},error=>{throw error;}).access.status,"error");
});

test("Identity queue limits documents to their owner, omits removed files and distinguishes history",async()=>{
  const f = fixture({
    identity:async name=>name==="is_identity_reviewer" ? true : name==="identity_review_history" ?
      [{request_id:"req",reviewer_id:"reviewer",decision:"approved",decided_at:"yesterday",private:"hidden"}] :
      [request,{...request,status:"approved",front_path:"other/../foreign"},
        {...request,user_id:"me"},{...request,front_path:"another/file",status:"rejected"}],
    document:async path=>path,
  });
  const {identity} = await f.open();
  assert.ok(identity);
  const [first,done,own,foreign] = await identity.queue();
  assert.equal(await first.front!(),"other/front");
  assert.deepEqual([first.back,done.front,done.decide,own.decide,foreign.front],[null,null,null,null,null]);
  assert.ok(!("front_path" in first));
  assert.deepEqual(await identity.history(),[{request:"req",reviewer:"reviewer",decision:"approved",at:"yesterday",notes:null}]);
  await assert.rejects(first.decide!(false,"short"),/motivo/);
  first.id = "changed";
  await first.decide!(true);
  assert.deepEqual(f.calls,[["identity_review_decide",{p_request:"req",p_approve:true,p_notes:null}]]);
  const denied = await fixture({identity:async name=>name==="is_identity_reviewer" ? true : [request],decide:async()=>false}).open();
  await assert.rejects((await denied.identity!.queue())[0].decide!(true),/confirmó/);
});

test("Credentials respect status, independent review, storage path and the documented decision",async()=>{
  const f = fixture({
    reviewer:async()=>true,credentials:async()=>[credential,{...credential,status:"approved"},{...credential,owner_id:"me"}],
    certificate:async path=>path,
  });
  const {credentials} = await f.open();
  const pending = await credentials!.queue();
  assert.equal(pending.length,2);
  assert.equal(pending[1].decide,null);
  assert.equal((await credentials!.queue("approved"))[0].decide,null);
  assert.equal(await pending[0].document!(),"other/file");
  await assert.rejects(pending[0].decide!(true,"  a  "),/motivo/);
  await pending[0].decide!(false,"  Incompleto  ");
  assert.deepEqual(f.calls,[["jobin_decide_credential",{request:"cert",approve:false,reason:"Incompleto"}]]);
});

test("Moderation projects only independent cases and calls the four current decision RPCs",async()=>{
  const held = {id:"video",title:"Title",creator_id:"other",kind:"video",provider_asset_id:"private"};
  const report = {id:"report",company_id:"co",accused_id:"other",work_media_id:"media",description:"text",evidence_path:"co/file"};
  const appeal = {id:"appeal",user_id:"other",reason:"text",incident_id:"incident",status:"pending",decision_reason:null} as const;
  const f = fixture({
    safety:async()=>active, evidence:async path=>path,media:async id=>id,
    queue:async()=>({
      held:[held,{...held,creator_id:"me"}],
      reports:[report,{...report,company_id:"me"},{...report,accused_id:"me"}],
      appeals:[appeal,{...appeal,user_id:"me"},{...appeal,status:"accepted"}],
    }),
  });
  const {moderation} = await f.open();
  assert.ok(moderation);
  assert.equal(moderation.providersReady,false);
  const q = await moderation.queue();
  assert.deepEqual([q.held.length,q.reports.length,q.appeals.length],[1,1,1]);
  assert.ok(!("provider_asset_id" in q.held[0]) && !("evidence_path" in q.reports[0]));
  assert.equal(await q.held[0].preview!(),"video");
  assert.equal(await q.reports[0].preview!(),"media");
  assert.equal(await q.reports[0].evidence!(),"co/file");
  const reason = "Prueba revisada", incident_time = "2026-12-01T15:00:00.000Z";
  await assert.rejects(q.held[0].clear(false,reason),/cinco/);
  await assert.rejects(q.appeals[0].decide(true,"short"),/motivo/);
  await q.held[0].clear(true,reason);
  await q.held[0].confirm("violence",reason);
  await q.reports[0].decide(true,reason,new Date(incident_time));
  await q.appeals[0].decide(false,reason);
  assert.deepEqual(f.calls,[
    ["jobin_clear_held_media",{media:"video",reviewed_all:true,reason}],
    ["jobin_confirm_held_media",{media:"video",category:"violence",reason}],
    ["jobin_review_employer_report",{report:"report",uphold:true,reason,incident_time}],
    ["jobin_review_safety_appeal",{appeal:"appeal",accept:false,reason}],
  ]);
});

test("General reports are read-only, scoped and recheck active moderation after revocation",async()=>{
  let moderator = true, reads = 0;
  const row = {id:"r",reporter_id:"other",subject_id:null,reason:"reason",video_id:"v",created_at:"today"};
  const {moderation} = await fixture({
    safety:async()=>({...active,moderator}),
    reports:async()=>{ reads++; return [row,{...row,reporter_id:"me"},{...row,subject_id:"me"}]; },
  }).open();
  assert.equal(moderation!.mediaPreview,"pending");
  assert.deepEqual(await moderation!.reports(),[{id:"r",subject_id:null,reason:"reason",video_id:"v",created_at:"today"}]);
  moderator=false;
  await assert.rejects(moderation!.reports(),/autorizada/);
  assert.equal(reads,1);
});

test("Session changes invalidate discovery, in-flight private results, decisions and mobile actions",async()=>{
  let current = true;
  const check = async()=>{ if (!current) throw Error("session"); };
  await assert.rejects(fixture({check,reviewer:async()=>{ current=false; return true; }}).open(),/session/);
  current=true;
  const f = fixture({check,reviewer:async()=>true,credentials:async()=>[credential],
    certificate:async()=>{ current=false; return "private"; }});
  const admin = await f.open();
  const [row] = await admin.credentials!.queue();
  await assert.rejects(row.document!(),/session/);
  await assert.rejects(row.decide!(true,"approved"),/session/);
  await assert.rejects(new Promise<void>((resolve,reject)=>{
    admin.mobile({verification:resolve},reject).actions.verification!();
  }),/session/);
  assert.deepEqual(f.calls,[]);
});

test("Production adapter pins each decision to the original login and propagates server refusal without retry",async()=>{
  const owner = "11111111-1111-1111-1111-111111111111";
  const token = (id:string)=>"header."+Buffer.from(JSON.stringify({sub:owner,session_id:id})).toString("base64url")+".sig";
  const original = token(owner);
  let current = original, writes = 0;
  const scope = {owner,session:lifetime.sessionMarkerKey(owner,original)};
  const db = {
    auth:{getSession:async()=>({data:{session:{user:{id:owner},access_token:current}}})},
    rpc(name:string,args:unknown){
      return {
        setHeader(key:string,value:string){
          assert.equal(key,"Authorization");
          assert.equal(value,"Bearer "+original);
          return this;
        },
        retry(enabled:boolean){
          assert.equal(enabled,false);
          if (name==="is_identity_reviewer") return {error:{code:"PGRST202"}};
          assert.equal(name,"jobin_decide_credential");
          assert.deepEqual(args,{request:"cert",approve:true,reason:"valid"});
          writes++;
          return {error:{code:"42501",message:"revoked"}};
        },
      };
    },
  };
  const modules = {
    "./jadmin-core":core,"./session-lifetime":lifetime,"./supabase":{requireSupabase:()=>db},
    "./message-session":{captureMessageScope:async()=>scope,assertMessageScope:async(s:unknown)=>assert.equal(s,scope)},
    "./professional-api":{
      loadWorkspace:async(s:unknown)=>{ assert.equal(s,scope); return {reviewer:true}; },
      loadQueue:async(status:string,s:unknown)=>{ assert.equal(s,scope); assert.equal(status,"pending"); return [credential]; },
    },
    "./safety-api":{loadSafety:async()=>null},
  };
  const {outputText} = ts.transpileModule(readFileSync("src/lib/jadmin-api.ts","utf8"),{
    compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022},
  });
  const exports = {} as typeof import("../src/lib/jadmin-api.ts");
  new Function("require","exports",outputText)((id:keyof typeof modules)=>modules[id],exports);
  const admin = await exports.openJAdmin(scope);
  assert.equal(admin.permissions.identity,"pending");
  assert.equal(admin.identity,null);
  const [row] = await admin.credentials!.queue();
  await assert.rejects(row.decide!(true,"valid"),/revoked/);
  current = token("22222222-2222-2222-2222-222222222222");
  await assert.rejects(row.decide!(true,"valid"),/sesión cambió/);
  assert.equal(writes,1);
});

test("Direct review probes only the required permission and cannot open adjacent queues",async()=>{
  const probes:string[]=[];
  const f=fixture({
    identity:async()=>{probes.push("identity"); return true;},
    reviewer:async()=>{probes.push("credentials"); return true;},
    safety:async()=>{probes.push("moderation"); return active;},
  });
  for(const kind of ["identity","credentials","moderation"] as const){
    const admin=await f.open(kind);
    assert.deepEqual(probes.splice(0),[kind]);
    assert.ok(admin[kind]);
    assert.equal([admin.identity,admin.credentials,admin.moderation].filter(Boolean).length,1);
  }
});

test("Dashboard requests only authorized counts, preserving zero, unknown and session boundaries",async()=>{
  const counts:string[]=[];
  const config:Partial<JAdminBackend>={
    reviewer:async()=>true,
    count:async metric=>{counts.push(metric); return metric==="pending"?0:101;},
  };
  const reviewer=await fixture(config).open();
  reviewer.mobile({},()=>{});
  assert.deepEqual(counts,[]);
  assert.deepEqual(await reviewer.summary(),{alerts:null,pending:0});
  assert.deepEqual(counts,["pending"]);
  const combined=await fixture({...config,safety:async()=>active}).open();
  assert.deepEqual(await combined.summary(),{alerts:101,pending:0});
  const partial=await fixture({...config,safety:async()=>active,count:async key=>key==="pending"?208:unused()}).open();
  assert.deepEqual(await partial.summary(),{alerts:null,pending:208});
  let session=true;
  const stale=await fixture({...config,check:async()=>{if(!session)throw Error("session");},
    count:async()=>{session=false; return 1;}}).open();
  await assert.rejects(stale.summary(),/session/);
});

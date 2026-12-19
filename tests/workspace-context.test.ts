import test from "node:test";
import assert from "node:assert/strict";
import {parseWorkspaceMembership,workspaceMayShow,sharedWorkspaceContext,sameWorkspaceContext,type WorkspaceMembership} from "../src/lib/workspace-context.ts";
const id="d1111111-1111-4111-8111-111111111111";
const identity={owner:"actor",session:"session"};
const m:WorkspaceMembership={id,name:"Empresa de prueba",kind:"business",role:"supervisor",state:"active",revision:1};
test("workspace membership is distinct from identity and session",()=>{
 const a=sharedWorkspaceContext(identity,m)!;
 assert.deepEqual(a,{identity,space:{kind:"shared",id}});
 assert.equal(sameWorkspaceContext(a,sharedWorkspaceContext({...identity,session:"new"},m)!),false);
 assert.equal(sameWorkspaceContext(a,{identity,space:{kind:"personal"}}),false);
 assert.equal(sameWorkspaceContext(a,sharedWorkspaceContext(identity,{...m,id:"d2222222-2222-4222-8222-222222222222"})!),false);
});
test("pending and malformed membership never yields an active workspace",()=>{
 assert.equal(sharedWorkspaceContext(identity,{...m,state:"invited"}),null);
 assert.equal(parseWorkspaceMembership({...m,role:"owner",state:"invited"}),null);
 assert.equal(parseWorkspaceMembership({...m,revision:0}),null);
 assert.equal(workspaceMayShow({...m,state:"invited"},"teams.manage"),false);
});
test("workspace roles separate operations, membership administration and sales",()=>{
 assert.equal(workspaceMayShow(m,"teams.manage"),true);
 assert.equal(workspaceMayShow(m,"members.manage"),false);
 assert.equal(workspaceMayShow(m,"commercial.manage"),false);
 assert.equal(workspaceMayShow({...m,role:"sales"},"projects.manage"),false);
 assert.equal(workspaceMayShow({...m,role:"member"},"assigned.read"),true);
 assert.equal(workspaceMayShow({...m,role:"member"},"teams.manage"),false);
});

test("employment administration requires active owner/admin of a business, not collaboration",()=>{
 for(const role of ["owner","admin"] as const){assert.equal(workspaceMayShow({...m,role},"employment.manage"),true);assert.equal(workspaceMayShow({...m,role,kind:"collaboration"},"employment.manage"),false);}
 for(const role of ["supervisor","sales","member"] as const)assert.equal(workspaceMayShow({...m,role},"employment.manage"),false);
 assert.equal(workspaceMayShow({...m,role:"admin",state:"invited"},"employment.manage"),false);
});

test("company publishing is distinct from sales, supervision and private collaboration",()=>{
 for(const role of ["owner","admin"] as const){assert.equal(workspaceMayShow({...m,role},"content.publish"),true);assert.equal(workspaceMayShow({...m,role,kind:"collaboration"},"content.publish"),false);}
 for(const role of ["supervisor","sales","member"] as const)assert.equal(workspaceMayShow({...m,role},"content.publish"),false);
 assert.equal(workspaceMayShow({...m,role:"admin",state:"invited"},"content.publish"),false);
});

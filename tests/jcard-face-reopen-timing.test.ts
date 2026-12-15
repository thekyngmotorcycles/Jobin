import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {stripTypeScriptTypes} from "node:module";
import test from "node:test";
import {runInNewContext} from "node:vm";

const hookSource=stripTypeScriptTypes(readFileSync("src/state/useOwnJCardFace.ts","utf8"))
 .replace(/^import .*;$/gm,"").replace("export function useOwnJCardFace","function useOwnJCardFace");
function fixture(){
 type Selection={key:string;face:string};
 type Scope={owner:string;session:string};
 let state:Selection|null=null;
 let dispose:(()=>void)|undefined;
 let effectDeps:unknown[]=[];
 let next=0;
 const timers=new Map<number,()=>void>(), pending:{resolve:(value:string)=>void;reject:()=>void}[]=[];
 const writes:[Scope,string][]=[];
 const runHook: (scope:Scope|null,authSession:string|null,routeFace?:string)=>{face:string;ready:boolean;select:(face:string)=>void}
   =runInNewContext(hookSource+"\nuseOwnJCardFace",{
    AsyncStorage:{},assertMessageScope:()=>{},
    createOwnJCardFacePreference:()=>({
     read:()=>new Promise<string>((resolve,reject)=>pending.push({resolve,reject})),
     write:async(scope:Scope,face:string)=>{writes.push([scope,face]);},
    }),
    ownJCardFace:(face:string)=>face==="personal"||face==="business"?face:null,
    ownJCardFaceKey:(owner:string)=>owner,
    serializePrivateWrite:(_:string,task:()=>Promise<unknown>)=>task(),
    useState:()=>[state,(update:Selection|((old:Selection|null)=>Selection))=>{state=typeof update==="function"?update(state):update;}],
    useEffect:(effect:()=>void|(()=>void),deps:unknown[])=>{
     if(deps.some((v,i)=>v!==effectDeps[i])){dispose?.();effectDeps=deps;dispose=effect()||undefined;}
    },
    useCallback:(callback:unknown)=>callback,
    setTimeout:(run:()=>void)=>{timers.set(++next,run);return next;},
    clearTimeout:(id:number)=>timers.delete(id),
   });
 return {
  render:(owner="a",session="one",routeFace?:string)=>runHook({owner,session},session,routeFace),
  exit:()=>runHook(null,null),
  expire:()=>{for(const [id,run] of timers){timers.delete(id);run();}},
  pending,writes,
 };
}

test("A ready fallback must not erase a late verified own Business choice",async()=>{
 const f=fixture();
 assert.equal(f.render().ready,false);
 f.expire();
 assert.equal(f.render().ready,true);
 assert.equal(f.render().face,"personal");
 f.pending[0].resolve("business");await Promise.resolve();
 assert.equal(f.render().face,"business");
 assert.equal(f.writes.length,0);
});

test("A manual choice wins over a late read; explicit links skip the saved read",async()=>{
 const f=fixture();
 f.render();f.expire();
 f.render().select("personal");
 f.pending[0].resolve("business");await Promise.resolve();
 assert.equal(f.render().face,"personal");
 assert.equal(f.writes.length,1);
 assert.equal(f.render("a","one","business").face,"business");
 assert.equal(f.pending.length,1);
});

test("A late preference from a signed-out or previous session cannot replace the new value",async()=>{
 const f=fixture();
 f.render();f.expire();f.exit();
 assert.equal(f.render("b","two").ready,false);
 f.pending[0].resolve("business");await Promise.resolve();
 assert.equal(f.render("b","two").ready,false);
 f.pending[1].resolve("personal");await Promise.resolve();
 assert.equal(f.render("b","two").face,"personal");
 assert.equal(f.render("b","two").ready,true);
});

test("Fast choices appear immediately; a failed read does not leave the face pending",async()=>{
 const fast=fixture();
 assert.equal(fast.render().ready,false);
 fast.pending[0].resolve("business");await Promise.resolve();
 fast.expire();
 assert.equal(fast.render().face,"business");
 const failed=fixture();
 assert.equal(failed.render().ready,false);
 failed.pending[0].reject();await Promise.resolve();await Promise.resolve();
 assert.equal(failed.render().ready,true);
 assert.equal(failed.render().face,"personal");
 assert.equal(failed.writes.length,0);
});

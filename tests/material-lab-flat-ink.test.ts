import assert from "node:assert/strict";
import test from "node:test";
import {cpSync,mkdtempSync,mkdirSync,readFileSync,rmSync} from "node:fs";
import {tmpdir} from "node:os";
import {join} from "node:path";
import {execFileSync} from "node:child_process";
import {runInNewContext} from "node:vm";

test("Private material lab exports and renders all approved pigments, including flat Copper and Rose Gold",()=>{
 const root=mkdtempSync(join(tmpdir(),"jobin-lab-"));
 try{
  for(const path of ["scripts","src/theme","assets"])mkdirSync(join(root,path),{recursive:true});
  for(const path of ["scripts/build-material-lab.mjs","src/theme/jcard-material-finish.ts","assets/jcard"])cpSync(path,join(root,path),{recursive:true});
  execFileSync(process.execPath,["--experimental-strip-types",join(root,"scripts/build-material-lab.mjs")],{env:{...process.env,VERCEL_GIT_COMMIT_SHA:"test-fixture"}});
  const catalog=JSON.parse(readFileSync(join(root,"dist/material-lab-data/catalog.json"),"utf8"));
  const source=readFileSync("public/material-lab.js","utf8");
  for(const id of ["metal-brushed-copper","metal-rose-gold"]){
   const m=catalog.materials.find((x:{id:string})=>x.id===id);
   assert.ok(m.texture);
   assert.deepEqual(Object.values(m.inks),[null,null,null,null]);
   const result=runInNewContext(source.slice(0,source.indexOf("init().catch"))+
    "\n;data=catalog;const m=material(),d=defaults(m);({d,baseline:specimen(m,d,true,'a-'),candidate:specimen(m,d,false,'b-'),experiment:specimen(m,{...d,mode:'raised',depth:1},false,'c-')})",
    {catalog,document:{getElementById:(key:string)=>({value:key==="material"?id:key==="width"?"320":"personal"})}});
   assert.equal(result.d.depth,0);assert.equal(result.d.mode,"flat");
   assert.doesNotMatch(result.baseline+result.candidate,/<filter |filter="url\(#|NaN|undefined/);
   assert.match(result.experiment,/<filter /);assert.doesNotMatch(result.experiment,/NaN|undefined/);
  }
  assert.ok(catalog.materials.find((x:{id:string})=>x.id==="metal-brushed-silver").inks.secondary.depth>0);
 }finally{rmSync(root,{recursive:true,force:true})}
});

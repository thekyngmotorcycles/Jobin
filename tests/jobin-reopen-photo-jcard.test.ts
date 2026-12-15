import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {homePublicPhotoSource,HOME_PUBLIC_CACHE_ROWS} from "../src/lib/home-public-photo-cache.ts";
import {createOwnJCardFacePreference,ownJCardFaceKey} from "../src/lib/own-jcard-face-preference.ts";

const a="a1111111-1111-4111-8111-111111111111";
const b="b2222222-2222-4222-8222-222222222222";
const id="c3333333-3333-4333-8333-333333333333";
const newId="d4444444-4444-4444-8444-444444444444";
const marker=(owner:string,sessionId=id)=>"jobeen.session.started.v3."+owner+"."+sessionId;
const base="https://jobin-fixture.example";
const path="/storage/v1/object/public/photo-posts/"+a+"/"+id+".jpg";
const morning=Date.parse("2026-12-14T06:00:00Z");

test("Home reuses only selected canonical public asset versions for the same verified session",()=>{
 const source=(uri:string,session=marker(a),target=a,t=morning)=>homePublicPhotoSource(uri,base,a,target,session,t);
 const authorized=source(base+path);
 assert.ok(authorized);
 assert.deepEqual(source(base+path,marker(a),a,morning+60_000),authorized);
 assert.notEqual(source(base+path,marker(a,newId))?.cacheKey,authorized.cacheKey);
 assert.notEqual(source(base+path,marker(b),b)?.cacheKey,authorized.cacheKey);
 assert.notEqual(source(base+path,marker(a),a,morning+86_400_000)?.cacheKey,authorized.cacheKey);
 assert.notEqual(source(base+path.replace(id,newId))?.cacheKey,authorized.cacheKey);
 assert.equal(HOME_PUBLIC_CACHE_ROWS,6);
 assert.equal(source(base+path,marker(b),a),null);
 for(const uri of [
  base+path+"?token=fixture",base+path+"#fake",base+path.replace(a,b),
  "https://other.example"+path,base+path.replace("/public/photo-posts/","/sign/jobeen-private-post-photos/"),
  base+path.replace("/public/photo-posts/","/public/jshop-photos/"),
  base+path.replace(id,"editable-latest"),"data:image/jpeg;base64,eA==",
 ])assert.equal(source(uri),null,uri);
});

test("Only a face choice survives reopening; it does not follow the owner to a different session or account",async()=>{
 const values=new Map<string,string>();
 const store={getItem:async (key:string)=>values.get(key)??null,setItem:async (key:string,value:string)=>{values.set(key,value);}};
 const scopeA={owner:a,session:marker(a)},scopeB={owner:b,session:marker(b)},scopeANew={owner:a,session:marker(a,newId)};
 let active=scopeA;
 const verify=async(scope:typeof scopeA)=>{if(scope.owner!==active.owner||scope.session!==active.session)throw Error("session changed");};
 await createOwnJCardFacePreference(store,verify).write(scopeA,"business");
 assert.equal(values.get(ownJCardFaceKey(a)),scopeA.session+"|business");
 const reopened=createOwnJCardFacePreference(store,verify);
 assert.equal(await reopened.read(scopeA),"business");
 active=scopeB;
 assert.equal(await reopened.read(scopeB),"personal");
 await assert.rejects(reopened.read(scopeA),/session changed/);
 active=scopeANew;
 assert.equal(await reopened.read(scopeANew),"personal");
 values.set(ownJCardFaceKey(a),scopeANew.session+"|contacts");
 assert.equal(await reopened.read(scopeANew),"personal");
});

test("A delayed device read cannot restore the old face after the account changes",async()=>{
 const scope={owner:a,session:marker(a)};
 let changed=false;
 let complete!:(value:string|null)=>void;
 const data=new Promise<string|null>(resolve=>{complete=resolve;});
 const preference=createOwnJCardFacePreference({getItem:()=>data,setItem:async()=>{}},async()=>{
  if(changed)throw Error("session changed");
 });
 const pending=preference.read(scope);
 await Promise.resolve();
 changed=true;complete(scope.session+"|business");
 await assert.rejects(pending,/session changed/);
});

test("JShop shares the published first photo only and discards stale details in background",()=>{
 const detail=readFileSync("src/app/jshop/item/[id].tsx","utf8");
 assert.match(detail,/publicThumbnail=\{listing\?\.status==="published"&&selectedPhoto===0\}/);
 assert.match(detail,/if\(state==="background"\)\{[\s\S]*?controller.abort\(\);scopeRef.current=null;[\s\S]*?setItem\(null\);/);
 assert.match(detail,/if\(!current\(\)\|\|scopeRef.current!==scope\)return;\s*\/\/ Restore[\s\S]*?const retainedPhoto=[^\n]*\n\s*if\(retainedPhoto<0\)selectedPublicPhoto.current=null;\s*setViewer\(user\);setItem\(found\)/);
});

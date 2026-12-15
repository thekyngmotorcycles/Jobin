import {test} from "node:test";
import assert from "node:assert/strict";
import {displayJAdminCount,jadminModuleRows,JADMIN_MODULES} from "../src/lib/jadmin-mobile.ts";
test("JAdmin never displays modules before verified access",()=>{
 for(const status of ["loading","denied","error"] as const){
  assert.deepEqual(jadminModuleRows({status},["users","verification"]),[]);
 }
});
test("JAdmin preserves approved module order and filters unauthorized modules",()=>{
 const rows=jadminModuleRows({status:"ready",modules:["administrators","verification","users"]},["verification","finance"]);
 assert.deepEqual(rows.map(row=>[row.id,row.enabled]),[["users",false],["verification",true],["administrators",false]]);
 assert.equal(JADMIN_MODULES.length,6);
});
test("JAdmin distinguishes unknown totals from confirmed zero",()=>{
 for(const value of [null,NaN,Infinity,-1,1.5,Number.MAX_SAFE_INTEGER+1])assert.equal(displayJAdminCount(value),"—");
 assert.equal(displayJAdminCount(0),"0");assert.equal(displayJAdminCount(12),"12");
});

import test from "node:test";
import assert from "node:assert/strict";
import {parseManagedBusiness,businessManagementActions} from "../src/lib/business-management-model.ts";
const row={id:"d4444444-4444-4444-8444-444444444444",name:"Fixture",handle:"fixture",bio:"",city:null,region:null,industry:null,status:"draft",role:"owner",state:"active",membership_revision:1,profile_revision:1};
test("a draft is editable by authorized management but cannot select an operating context",()=>{
 const b=parseManagedBusiness(row)!;
 assert.ok(b);
 assert.deepEqual(businessManagementActions(b),{edit:true,select:false,requestPublication:true});
 assert.equal(parseManagedBusiness({...row,role:"sales"}),null);
 assert.equal(parseManagedBusiness({...row,state:"invited"}),null);
 assert.equal(parseManagedBusiness({...row,profile_revision:0}),null);
});
test("active business selection is distinct from ownership and editing",()=>{
 const b=parseManagedBusiness({...row,status:"active",role:"sales"})!;
 assert.deepEqual(businessManagementActions(b),{edit:false,select:true,requestPublication:false});
 assert.equal(parseManagedBusiness({...row,id:"fake"}),null);
});

import test from "node:test";
import assert from "node:assert/strict";
import {companyJShopPhotoPath,COMPANY_JSHOP_BUCKET} from "../src/lib/company-jshop-media.ts";
import {workspaceMayShow,type WorkspaceMembership} from "../src/lib/workspace-context.ts";
const company="d1111111-1111-4111-8111-111111111111",other="d2222222-2222-4222-8222-222222222222";
const photo=company+"/jshop/e1111111-1111-4111-8111-111111111111.jpg";
test("company JShop media is explicitly namespaced, never inferred from personal paths",()=>{
 assert.equal(companyJShopPhotoPath(company,photo),true);
 for(const path of [company+"/personal.jpg",other+"/jshop/e1111111-1111-4111-8111-111111111111.jpg",photo+"/extra",company+"/jshop/../file.jpg"])assert.equal(companyJShopPhotoPath(company,path),false);
 assert.notEqual(COMPANY_JSHOP_BUCKET,"jshop-photos");
});
test("sales roles manage company listings but not unrelated collaboration or professional credentials",()=>{
 const m:WorkspaceMembership={id:company,name:"Fixture",kind:"business",role:"sales",state:"active",revision:1};
 assert.equal(workspaceMayShow(m,"jshop.manage"),true);
 assert.equal(workspaceMayShow(m,"documents.manage"),false);
 assert.equal(workspaceMayShow({...m,kind:"collaboration"},"jshop.manage"),false);
 assert.equal(workspaceMayShow({...m,state:"invited"},"jshop.manage"),false);
 assert.equal(workspaceMayShow({...m,role:"supervisor"},"jshop.manage"),false);
});

import test from "node:test";
import assert from "node:assert/strict";
import {parseLegacyBusinessInventory,legacyPlanRequiresReview} from "../src/lib/legacy-business-transition-model.ts";
const value={sources:[{kind:"business-card",name:"Historical",handle:"historical"}],plans:[{sourceKind:"business-card",companyId:"d4444444-4444-4444-8444-444444444444",sourceName:"Historical",sourceHandle:"historical",targetHandle:"new_business",state:"planned",revision:1,sourceChanged:false,targetChanged:false}],dataRemainsOnAccount:true,accountData:{posts:true,videos:false,listings:true,followers:true,credentials:false,conversations:true}};
test("legacy transition is an explicit proposal and preserves the original account data",()=>{
 const parsed=parseLegacyBusinessInventory(value)!;
 assert.ok(parsed);
 assert.equal(legacyPlanRequiresReview(parsed.plans[0]),true);
 assert.equal(legacyPlanRequiresReview({...parsed.plans[0],state:"cancelled"}),false);
 assert.equal(parseLegacyBusinessInventory({...value,dataRemainsOnAccount:false}),null);
 assert.equal(parseLegacyBusinessInventory({...value,plans:[{...value.plans[0],state:"migrated"}]}),null);
});

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {businessContactEmails,businessEmailUri,businessPhoneUris} from "../src/lib/jcard-business-actions.ts";
import {jcardProfileBodyHeight,jcardProfilePortraitMetrics,jcardProfileIdentitySpace} from "../src/theme/jcard.ts";
test("Contact destinations are derived from the selected number, never the first number",()=>{
 assert.deepEqual(businessPhoneUris("305 555 0100","Miami FL"),{call:"tel:3055550100",whatsapp:"https://wa.me/13055550100"});
 assert.deepEqual(businessPhoneUris("1 (832) 555-0101","Miami FL"),{call:"tel:18325550101",whatsapp:"https://wa.me/18325550101"});
 assert.deepEqual(businessPhoneUris("+54 11 5555 0101"),{call:"tel:+541155550101",whatsapp:"https://wa.me/541155550101"});
 assert.equal(businessPhoneUris("3055550100","Unknown").whatsapp,null);
 assert.equal(businessPhoneUris("3055550100","somewhere in").whatsapp,null);
 for(const bad of ["javascript:5550100","https://wa.me/123","+1+3055550100","123","1234567890123456"])assert.deepEqual(businessPhoneUris(bad),{call:null,whatsapp:null});
});
test("Email selection works for secondary-only and duplicate contacts, no arbitrary schemes",()=>{
 assert.deepEqual(businessContactEmails("", " second@example.com "),["second@example.com"]);
 assert.deepEqual(businessContactEmails("first@example.com","second@example.com"),["first@example.com","second@example.com"]);
 assert.deepEqual(businessContactEmails("first@example.com"," first@example.com "),["first@example.com"]);
 assert.equal(businessEmailUri("a+b@example.com"),"mailto:a%2Bb%40example.com");
 assert.equal(businessEmailUri("https://example.com"),null);
});
test("Responsive shared footprint reserves space for reputation and contacts at standard and large font scales",()=>{
 for(const w of [288,328,358,370,408])for(const scale of [1,1.13,1.3,1.6,2]){
  const identity=jcardProfileIdentitySpace(jcardProfilePortraitMetrics(w),scale,"business").minHeight;
  const stacked=scale>1.3||w<300&&scale>1.12;
  assert.ok(jcardProfileBodyHeight(w,scale)>=identity+Math.max(20,Math.ceil((scale>1.15?30:20)*scale))+2*Math.max(48,Math.ceil(32*scale))+(stacked?2:1)*Math.max(48,Math.ceil(44*scale))+16);
 }
 const card=readFileSync("src/components/JobinCard.tsx","utf8");
 assert.doesNotMatch(card,/<ScrollView nestedScrollEnabled style=\{\{flex:1,minHeight:0\}\}/);
 assert.match(card,/testID="jcard-business-reputation"/);
 assert.match(card,/visibility\.business_show_email\?businessContactEmails/);
 assert.match(card,/if\(materialActive===false\)setSelection\(null\)/);
 assert.match(card,/const cardHeight=surface.height;/);
});

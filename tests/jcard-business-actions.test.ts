import assert from "node:assert/strict";
import test from "node:test";
import {visibleBusinessCardContacts} from "../src/lib/jcard-business-actions.ts";
import type {BusinessCardData} from "../src/lib/jcard";
import {
 jcardBusinessProfileMetrics,jcardBusinessProfileRows,jcardProfileIdentitySpace,jcardProfilePortraitMetrics,jcardSurfaceSize,
} from "../src/theme/jcard.ts";

const business:BusinessCardData={
 name:"Taller",opened:"2019",closed:"",services:[],location:"123 Main Street, Miami FL",licenseVerified:false,
 rating:null,reviewCount:0,email:"primero@example.org",emailSecondary:"segundo@example.org",
 phone:"305 555 0100",phoneSecondary:"+54 11 5555 0101",phoneLabel:"esp",phoneSecondaryLabel:"eng",
};
const visible={personal_enabled:true,personal_show_experience:true,business_enabled:true,business_show_phone:true,business_show_email:true};

test("Business contact actions use each authorized email and phone destination",()=>{
 const actions=visibleBusinessCardContacts(business,visible);
 assert.deepEqual(actions.emails.map(({uri})=>uri),["mailto:primero%40example.org","mailto:segundo%40example.org"]);
 assert.deepEqual(actions.phones.map(({label,call,whatsapp})=>[label,call,whatsapp]),[
  ["ESP","tel:3055550100","https://wa.me/13055550100"],
  ["ENG","tel:+541155550101","https://wa.me/541155550101"],
 ]);
 assert.equal(new URL(actions.map!).searchParams.get("query"),business.location);
 const hidden=visibleBusinessCardContacts(business,{...visible,business_show_phone:false,business_show_email:false});
 assert.deepEqual(hidden.phones,[]);
 assert.deepEqual(hidden.emails,[]);
 assert.equal(hidden.map,actions.map);
});

test("Secondary-only, duplicate and malformed contacts produce safe actions",()=>{
 const options=visibleBusinessCardContacts({...business,email:"x@example.org",emailSecondary:" x@example.org ",
  phone:"javascript:5550100",phoneSecondary:"3055550100",location:"somewhere in",
 },visible);
 assert.deepEqual(options.emails,[{email:"x@example.org",uri:"mailto:x%40example.org"}]);
 assert.equal(options.phones.length,1);
 assert.equal(options.phones[0].call,"tel:3055550100");
 assert.equal(options.phones[0].whatsapp,null);
 const secondary=visibleBusinessCardContacts({...business,email:"https://example.org",phone:null,location:" "},visible);
 assert.deepEqual(secondary.emails,[{email:"segundo@example.org",uri:"mailto:segundo%40example.org"}]);
 assert.equal(secondary.phones[0].whatsapp,"https://wa.me/541155550101");
 assert.equal(secondary.map,null);
});

test("Reference rows, contact squares and logo fit at viewer widths and 200% text",()=>{
 for(const screenWidth of [320,360,402,440])for(const fontScale of [1,1.3,2])for(const showReviews of [true,false]){
  const {width,height,radius}=jcardSurfaceSize({screenWidth,fontScale,theme:"light",profile:true});
  const metrics=jcardBusinessProfileMetrics(width);
  const portrait=jcardProfilePortraitMetrics(width);
  const identity=jcardProfileIdentitySpace(portrait,fontScale,"business");
  const rows=jcardBusinessProfileRows(portrait,fontScale,showReviews);
  const contactRight=width/2+(metrics.touchSize*3+metrics.contactGap*2)/2;
  assert.equal(radius,12*width/370);
  assert.ok(Math.abs(height/width-232/370)<1e-10);
  assert.ok(metrics.touchSize>=48&&metrics.touchSize>=metrics.contactSize);
  assert.ok(contactRight<width-metrics.logoRight-metrics.logoSize);
  if(showReviews){
   assert.ok(rows.identityTop+identity.minHeight<=rows.reviewTop+1e-8);
   assert.ok(rows.reviewTop+Math.ceil(metrics.reviewLine*fontScale)<=rows.contactTop+1e-8);
  }else assert.ok(rows.identityTop+identity.minHeight<=rows.contactTop);
  assert.ok(rows.contactTop+metrics.touchSize<=height);
 }
 const ref=jcardBusinessProfileMetrics(370);
 assert.deepEqual([ref.contactSize,ref.contactRadius,ref.contactIcon,ref.logoSize,ref.logoRight,ref.tenureSize,ref.tenureLeft,ref.tenureBottom],
  [44,8,24,60,16,13,16,20]);
 assert.equal(ref.logoRight,ref.logoBottom);
 assert.equal(ref.touchSize+ref.contactGap-ref.contactSize,24);
});

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {fitJCardProfileName,jcardProfileNameLimits,estimateJCardNameWidth,JCARD_NAME_BADGE_WIDTH,JCARD_NAME_BADGE_GAP,JCARD_PROFILE_NAME_MAX} from "../src/lib/jcard-profile-name.ts";
import {jcardProfilePortraitMetrics,jcardProfileIdentitySpace} from "../src/theme/jcard.ts";
const source=(p:string)=>readFileSync(p,"utf8");
test("Names use one line, maximum 20 visible characters and bounded Instagram-like type",()=>{
 for(const width of [250,288,328,382,520]){
  const portrait=jcardProfilePortraitMetrics(width),space=jcardProfileIdentitySpace(portrait,1),limits=jcardProfileNameLimits(width);
  const short=fitJCardProfileName("Luis J Salas",space.width,width,1);
  assert.equal(short.lines.length,1);assert.equal(short.fontSize,limits.max);
  for(const scale of [1,1.3,2])for(const name of ["Shoes Store","Maximiliano Acosta Beltran","abcdefghijklmnopqrst","W".repeat(80),"李".repeat(50)]){
   const s=jcardProfileIdentitySpace(portrait,scale),fit=fitJCardProfileName(name,s.width,width,scale);
   assert.equal(fit.lines.length,1);assert.ok(Array.from(fit.lines[0]).length<=JCARD_PROFILE_NAME_MAX);
   assert.ok(fit.fontSize>=limits.min&&fit.fontSize<=limits.max);
   assert.ok(estimateJCardNameWidth(fit.lines[0],fit.fontSize,scale)<=s.width-JCARD_NAME_BADGE_WIDTH-JCARD_NAME_BADGE_GAP+1e-6);
   if(fit.truncated)assert.ok(fit.lines[0].endsWith("…"));
   if(Array.from(name).length>=20)assert.ok(fit.fontSize<limits.max);
  }
 }
 const p=jcardProfilePortraitMetrics(288),s=jcardProfileIdentitySpace(p,1);
 assert.equal(fitJCardProfileName("Maximiliano Acosta Beltran",s.width,288,1).truncated,true);
});
test("Shared static header keeps fixed subtitle and inline badge without identity modal",()=>{
 const card=source("src/components/JobinCard.tsx"),header=source("src/components/JCardProfileIdentity.tsx");
 assert.ok(card.includes('<JCardProfileIdentity portrait={profilePortrait} side="personal"'));
 assert.ok(card.includes('<JCardProfileIdentity portrait={profilePortrait} side="business"'));
 assert.ok(header.includes("height:space.nameHeight")&&header.includes("height:space.subtitleHeight"));
 assert.ok(header.includes('numberOfLines={1} ellipsizeMode="tail"'));
 assert.ok(header.includes("minimumFontScale={fit.min/fit.fontSize}"));
 assert.ok(header.includes("{fit.lines[0]}")&&header.includes("{badge}"));
 assert.ok(!/Pressable|onPress|JobeenNoticeDialog|Modal/.test(header));
 assert.ok(header.includes("accessibilityLabel={name+"));
});
test("Standard private footprint is content independent with compact contacts and integrated employment metrics",()=>{
 const card=source("src/components/JobinCard.tsx");
 assert.ok(card.includes("const cardHeight=surface.height;"));
 assert.ok(!/measurePersonal|measureBusiness|personalHeight|businessHeight/.test(card));
 assert.ok(card.includes("profilePhones.map")&&card.includes('flexDirection:stackPhones?"column":"row"'));
 assert.ok(card.includes('id="jcard-work-status"')&&card.includes("metricControl"));
 assert.doesNotMatch(card,/<ScrollView nestedScrollEnabled style=\{\{flex:1,minHeight:0\}\}/);
});


test("Personal identity and experience use independent positions",()=>{
 const card=source("src/components/JobinCard.tsx"),header=source("src/components/JCardProfileIdentity.tsx");
 const identity=card.indexOf('testID="jcard-personal-identity"');
 const experience=card.indexOf('{experienceText&&<JCardBusinessPressable');
 assert.ok(identity>0&&experience>identity);
 assert.match(card.slice(experience,experience+650),/position:"absolute",left:personal\.experienceInset,bottom:0/);
 assert.ok(header.includes('textAlign:"center"')&&header.includes('justifyContent:"center"'));
});

test("Both profile faces scale from 370 × 238 while Personal fits its accessible controls",async()=>{
 const {jcardSurfaceSize,jcardProfilePortraitMetrics,jcardProfileIdentitySpace,jcardPersonalProfileMetrics}=await import("../src/theme/jcard.ts");
 for(const viewport of [320,360,402,440])for(const fontScale of [1,1.3,2]){
  const size=jcardSurfaceSize({screenWidth:viewport,fontScale,theme:"light",profile:true,horizontalInset:16});
  const portrait=jcardProfilePortraitMetrics(size.width),identity=jcardProfileIdentitySpace(portrait,fontScale);
  const type=jcardPersonalProfileMetrics(size.width);
  assert.ok(Math.abs(size.width/viewport-370/402)<1e-10);
  assert.ok(Math.abs(size.height/size.width-238/370)<1e-10);
  assert.equal(identity.paddingLeft,identity.paddingRight);
  const identityBottom=(size.height+identity.minHeight+48-type.experienceInset)/2;
  const footerTop=size.height-type.experienceInset-(type.experienceSize+3)*fontScale;
  assert.ok(footerTop>identityBottom,"Experience does not collide with the identity group");
 }
});

test("Unknown or nonpositive experience omits the footer",async()=>{
 const {primaryExperienceDisplay,primaryExperiencePillLabel}=await import("../src/lib/employment.ts");
 for(const months of [undefined,null,0,-1,NaN,Infinity,0.5])assert.equal(primaryExperiencePillLabel(months),null);
 for(const [months,label] of [[1,"1 Mes de experiencia"],[8,"8 Meses de experiencia"],[12,"1 Año de experiencia"],[61,"5+ Años de experiencia"]] as const)assert.equal(primaryExperiencePillLabel(months),label);
 const card=source("src/components/JobinCard.tsx");
 assert.deepEqual(primaryExperienceDisplay(61),{value:"5+",label:"Años de experiencia"});
 assert.deepEqual(primaryExperienceDisplay(1),{value:"1",label:"Mes de experiencia"});
 assert.equal(primaryExperienceDisplay(undefined),null);
 assert.ok(card.includes("{experienceText&&<JCardBusinessPressable"));
 assert.ok(card.includes("visible={experienceOpen&&experience!==null}"));
 assert.ok(!card.includes('"Sin experiencia"'));
});

test("Personal card scales at wider logical widths; compact and business identity stay stable",async()=>{
 const {jcardPersonalProfileMetrics,jcardProfileIdentitySpace,jcardProfilePortraitMetrics}=await import("../src/theme/jcard.ts");
 const compact=jcardPersonalProfileMetrics(288),mid=jcardPersonalProfileMetrics(370),wide=jcardPersonalProfileMetrics(408);
 assert.equal(compact.step,0);assert.equal(compact.profession,13);assert.equal(mid.profession,14);assert.equal(wide.profession,15);
 assert.deepEqual([mid.count,mid.countLabel],[14,10]);
 assert.deepEqual([mid.experienceSize,mid.experienceInset],[11,12]);
 assert.ok(compact.rowGap<mid.rowGap&&mid.rowGap<wide.rowGap);
 assert.equal(jcardProfileNameLimits(408,"business").max,15);assert.equal(jcardProfileNameLimits(408,"personal").max,17);
 assert.equal(jcardProfileIdentitySpace(jcardProfilePortraitMetrics(408),1,"business").subtitleSize,12);
 assert.equal(jcardProfileIdentitySpace(jcardProfilePortraitMetrics(408),1,"personal").subtitleSize,14);
});

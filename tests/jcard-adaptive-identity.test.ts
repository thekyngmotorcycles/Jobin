import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {fitJCardProfileName,jcardProfileNameLimits,estimateJCardNameWidth,jcardNameBadgeSpace,JCARD_PROFILE_NAME_MAX} from "../src/lib/jcard-profile-name.ts";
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
   assert.ok(estimateJCardNameWidth(fit.lines[0],fit.fontSize,scale)<=s.width-2*jcardNameBadgeSpace(width)+1e-6);
   if(fit.truncated)assert.ok(fit.lines[0].endsWith("…"));
   if(Array.from(name).length>=20)assert.ok(fit.fontSize<limits.max);
  }
 }
 const p=jcardProfilePortraitMetrics(288),s=jcardProfileIdentitySpace(p,1);
 assert.equal(fitJCardProfileName("Maximiliano Acosta Beltran",s.width,288,1).truncated,true);
});
test("Shared static header reserves equal space beside the name and a fixed gap before the badge",()=>{
 const card=source("src/components/JobinCard.tsx"),header=source("src/components/JCardProfileIdentity.tsx");
 assert.ok(card.includes('<JCardProfileIdentity portrait={profilePortrait} side="personal"'));
 assert.ok(card.includes('<JCardProfileIdentity portrait={profilePortrait} side="business"'));
 assert.ok(header.includes("height:space.nameHeight")&&header.includes("height:space.subtitleHeight"));
 assert.ok(header.includes('numberOfLines={1} ellipsizeMode="tail"'));
 assert.ok(header.includes("minimumFontScale={fit.min/fit.fontSize}"));
 assert.ok(header.includes("{fit.lines[0]}")&&header.includes("{badge}"));
 assert.ok(!/Pressable|onPress|JobeenNoticeDialog|Modal/.test(header));
 assert.ok(header.includes("accessibilityLabel={name+"));
 assert.equal(header.match(/width:badgeSpace/g)?.length,2);
 // Both approved identity rows use the lighter, cross-platform medium weight.
 assert.match(header,/fontWeight:"500",color:ink/);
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
 const experience=card.indexOf('{experience&&<JCardBusinessPressable testID="jcard-experience"');
 assert.ok(identity>0&&experience>identity);
 assert.match(card.slice(experience,experience+650),/position:"absolute",left:personal\.experienceInset,bottom:0/);
 const footer=card.slice(experience,card.indexOf("</JCardBusinessPressable>",experience));
 assert.match(footer,/\{experience\.value\}<\/JCardMaterialText>[\s\S]*?\{experienceText\}<\/JCardMaterialText>/);
 assert.ok(header.includes('textAlign:"center"')&&header.includes('justifyContent:"center"'));
});

test("Both profile faces scale from 370 × 232 while Personal fits its accessible controls",async()=>{
 const {jcardSurfaceSize,jcardProfilePortraitMetrics,jcardProfileIdentitySpace,jcardPersonalProfileMetrics,jcardPersonalIdentityTop}=await import("../src/theme/jcard.ts");
 for(const viewport of [320,360,402,440])for(const fontScale of [1,1.3,2]){
  const size=jcardSurfaceSize({screenWidth:viewport,fontScale,theme:"light",profile:true,horizontalInset:16});
  const portrait=jcardProfilePortraitMetrics(size.width),identity=jcardProfileIdentitySpace(portrait,fontScale);
  const type=jcardPersonalProfileMetrics(size.width);
  assert.ok(Math.abs(size.width/viewport-370/402)<1e-10);
  assert.ok(Math.abs(size.height/size.width-232/370)<1e-10);
  assert.equal(identity.paddingLeft,identity.paddingRight);
  const footerTop=size.height-type.experienceBottom-(type.experienceValueLine+type.experienceLabelLine)*fontScale;
  assert.ok(footerTop>=jcardPersonalIdentityTop(portrait,fontScale)+identity.minHeight+48-1e-8,"Experience keeps room for the identity and profession");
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
 assert.ok(card.includes("{experience&&<JCardBusinessPressable"));
 assert.ok(card.includes("visible={experienceOpen&&experience!==null}"));
 assert.ok(!card.includes('"Sin experiencia"'));
});

test("Personal card scales at wider logical widths; compact and business identity stay stable",async()=>{
 const {jcardPersonalProfileMetrics,jcardProfileIdentitySpace,jcardProfilePortraitMetrics}=await import("../src/theme/jcard.ts");
 const compact=jcardPersonalProfileMetrics(288),mid=jcardPersonalProfileMetrics(370),wide=jcardPersonalProfileMetrics(408);
 assert.equal(compact.step,0);assert.equal(compact.profession,10);assert.equal(mid.profession,12);assert.equal(wide.profession,12*(408/370));
 assert.deepEqual([mid.count,mid.countLabel],[13,11]);
 assert.deepEqual([mid.experienceValue,mid.experienceLabel,mid.experienceInset,mid.experienceBottom],[15,8.5,26,20]);
 const jelly=jcardPersonalProfileMetrics(370*320/402);
 assert.ok(jelly.profession<10.5&&jelly.professionIcon<12&&jelly.experienceLabel<8&&jelly.subtitle<10);
 assert.equal(mid.professionIcon,13);
 assert.equal(mid.professionLine,17.5);
 assert.ok(compact.rowGap<mid.rowGap&&mid.rowGap<wide.rowGap);
 assert.equal(jcardProfileNameLimits(370,"business").max,18.5);assert.equal(jcardProfileNameLimits(370,"personal").max,18.5);
 assert.equal(jcardProfileIdentitySpace(jcardProfilePortraitMetrics(408),1,"business").subtitleSize,13*(408/370));
 assert.equal(jcardProfileIdentitySpace(jcardProfilePortraitMetrics(408),1,"personal").subtitleSize,11.5*(408/370));
});

test("Approved reductions apply to both identities at all three viewer widths without moving the rows",async()=>{
 const {jcardSurfaceSize,jcardPersonalProfileMetrics,jcardBusinessProfileMetrics,jcardProfilePortraitMetrics,jcardProfileIdentitySpace}=await import("../src/theme/jcard.ts");
 for(const screenWidth of [320,360,402]){
  const {width,radius}=jcardSurfaceSize({screenWidth,fontScale:1,theme:"light",profile:true});
  const scale=width/370,p=jcardPersonalProfileMetrics(width),b=jcardBusinessProfileMetrics(width);
  const portrait=jcardProfilePortraitMetrics(width);
  assert.ok(Math.abs(radius-18*scale)<1e-10);
  assert.ok(Math.abs(portrait.faceRadius-radius)<1e-10);
  assert.ok(Math.abs(jcardProfileNameLimits(width,"personal").max-18.5*scale)<1e-10);
  assert.equal(jcardProfileNameLimits(width,"personal").max,jcardProfileNameLimits(width,"business").max);
  assert.ok(p.subtitle<Math.max(11,14*scale)&&p.profession<Math.max(10.5,13.2*scale));
  assert.ok(p.experienceValue<16.5*scale&&p.experienceLabel<Math.max(8,9.3*scale));
  assert.ok(b.tenureSize<Math.max(11,13*scale)&&b.categorySize<Math.max(12,15*scale)&&b.categoryIcon<Math.max(12,13*scale));
  for(const side of ["personal","business"] as const){
   const row=jcardProfileIdentitySpace(portrait,1,side);
   assert.equal(row.nameHeight,Math.ceil(Math.max(13,(side==="personal"?21.5:22)*scale)+3*scale));
   assert.equal(row.paddingLeft,row.paddingRight);
  }
 }
});

test("Inline profile counts respect portrait clearance and the full screen center",async()=>{
 const {jcardSurfaceSize,jcardProfilePortraitMetrics,jcardProfileCountGeometry}=await import("../src/theme/jcard.ts");
 for(const screenWidth of [320,360,402,440,600]){
  const {width}=jcardSurfaceSize({screenWidth,fontScale:1,theme:"light",profile:true});
  const p=jcardProfilePortraitMetrics(width),g=jcardProfileCountGeometry(p),s=width/370;
  assert.ok(g.left>=p.inset+p.width+12*s-1e-8);
  assert.ok(g.left+g.width<=width-16*s+1e-8);
  assert.ok(Math.abs(g.left-Math.max(p.inset+p.width+12*s,(width-g.width)/2))<1e-8);
  assert.equal(g.top,p.height/2);assert.equal(g.bottom,0);assert.ok(g.width/2>=48);
 }
 const counts=source("src/components/ProfileFollowCounts.tsx");
 assert.ok(counts.includes('testID={"profile-inline-"+item.id}')&&counts.includes('maxFontSizeMultiplier={2}'));
 assert.ok(counts.includes('notation:"compact"')&&counts.includes('accessibilityLabel={item.label+'));
});

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const source=(path:string)=>readFileSync(path,"utf8");

test("Skeleton and real JCard share identical responsive sizing calculations",()=>{
 const theme=source("src/theme/jcard.ts");
 const real=source("src/components/JobinCard.tsx");
 const skeleton=source("src/components/JCardLoadingSkeleton.tsx");
 assert.ok(theme.includes("export function jcardSurfaceSize("));
 assert.ok(theme.includes("lightHeight:330, darkHeight:400"));
 assert.ok(theme.includes("compactThreshold:350"));
 assert.ok(real.includes("jcardSurfaceSize({screenWidth:containerWidth||width,"));
 assert.ok(skeleton.includes("jcardSurfaceSize({screenWidth:containerWidth||screenWidth,fontScale,theme,profile:true,horizontalInset:profileInset})"));
 assert.ok(real.includes("setContainerWidth("));
 assert.ok(skeleton.includes("setContainerWidth("));
 assert.ok(real.includes("jcardSurfaceMetrics.maxWidth"));
 assert.ok(skeleton.includes("jcardSurfaceMetrics.maxWidth"));
 assert.ok(!skeleton.includes("height:450"));
 assert.ok(skeleton.includes('accessibilityLabel="Cargando JCard"'));
});

test("Skeleton mirrors the frameless portrait and centered summary with the hexagonal gears loader",()=>{
 const skeleton=source("src/components/JCardLoadingSkeleton.tsx");
 const gears=source("src/components/JobinLoadingGears.tsx");
 assert.ok(skeleton.includes("<JobinLoadingGears size={30} mode=\"loading\"/>"));
 assert.ok(skeleton.includes("height:portrait.height,borderRadius:portrait.radius"));
 assert.ok(!skeleton.includes("borderRadius:44,borderWidth:3"));
 assert.ok(!skeleton.includes(">JCard</Text>"));
 assert.ok(skeleton.includes("style={titleSpace}"));
 assert.ok(skeleton.includes('justifyContent:"space-evenly"'));
 assert.ok(!skeleton.includes("Idiomas"));
 assert.ok(gears.includes('mode="loading"'));
 assert.ok(gears.includes("useReducedMotion()"));
 assert.ok(gears.includes('if(mode!=="loading"||reducedMotion)return;'));
 assert.ok(gears.includes("withRepeat(withTiming(360"));
 assert.ok(gears.includes("<Polygon"));
 assert.ok(gears.includes("t.ink2"));
 assert.ok(!gears.includes("t.yellow"));
});

test("Offline gear indicator is static and has retry, cached JCard remains visible",()=>{
 const state=source("src/components/JCardConnectionState.tsx");
 const owner=source("src/app/(tabs)/profile.tsx");
 const publicCard=source("src/app/jcard.tsx");
 assert.ok(state.includes('mode="offline"'));
 assert.ok(state.includes("Reintentar"));
 assert.ok(state.includes("Mostrando la última JCard guardada"));
 assert.ok(state.includes("isJCardConnectivityError"));
 assert.ok(owner.includes("<JCardOfflineNotice retry={workspace.reload} cached/>"));
 assert.ok(owner.includes("<JCardLoadState loading={workspace.loading||"));
 assert.ok(publicCard.includes("<JCardLoadState loading={resource.loading}"));
 assert.ok(!publicCard.includes("<ProfessionalStatus loading={resource.loading}"));
});

test("No persistent flip handle or hand tutorial remains",()=>{
 const card=source("src/components/JobinCard.tsx");
 const flip=source("src/components/BusinessCard3D.tsx");
 assert.ok(!card.includes("Toca para ver datos personales"));
 assert.ok(!card.includes('accessibilityLabel="Girar a JCard de negocio"'));
 assert.ok(!card.includes('name="hand-left-outline"'));
 assert.ok(!card.includes('name="sync-outline"'));
 assert.ok(!card.includes("ghostPreview="));
 assert.ok(flip.includes("return()=>{cancelAnimation(previewAngle)"));
 assert.ok(flip.includes("onSide(next)"));
});


test("Personal portrait sits half over the fixed cover and finishes at the card edge",async()=>{
 const {jcardProfilePortraitMetrics,jcardProfileCoverGeometry}=await import("../src/theme/jcard.ts");
 for(const width of [250,288,310,390,520]){
  const m=jcardProfilePortraitMetrics(width);
  assert.equal(m.overlap,m.height/4);
  assert.ok(Math.abs(m.width/width-86/370)<1e-10);
  const {coverHeight,frameTop,bodyTop}=jcardProfileCoverGeometry(width+32,m);
  assert.ok(frameTop>=52,"Portrait stays clear of the cover editor");
  assert.equal(frameTop+m.height,bodyTop);
  assert.ok(Math.abs(coverHeight-frameTop-m.height/2)<1e-10);
  assert.ok(Math.abs(bodyTop-coverHeight-m.height/2)<1e-10);

 }
 const card=source("src/components/JobinCard.tsx"),flip=source("src/components/BusinessCard3D.tsx"),skeleton=source("src/components/JCardLoadingSkeleton.tsx");
 assert.ok(card.includes("jcardProfilePortraitMetrics(")&&skeleton.includes("jcardProfilePortraitMetrics(width)"));
 assert.ok(card.includes("left:profilePortrait.inset"));
 assert.ok(card.indexOf("<JCardProfileLayers")<card.indexOf("<BusinessCard3D height={cardHeight}"));
 assert.ok(card.includes("<JCardSharedCover target={ownerId}")&&!card.includes("source={{uri:card.business.bannerUrl}}"));
 assert.ok(flip.includes("height:totalHeight")&&flip.includes("marginTop:topInset,shadowColor"));
 assert.ok(flip.includes("{frontPortrait}")&&flip.includes("{backPortrait}"));
 assert.ok(skeleton.includes("paddingTop:portrait.height")&&skeleton.includes("top:0,width:portrait.width"));
 const layers=source("src/components/JCardProfileLayers.tsx");
 assert.ok(layers.includes('position:"absolute",top:0,left:0,right:0,height:geometry.coverHeight'));
 assert.ok(layers.includes("paddingTop:geometry.frameTop,zIndex:1"));
 assert.ok(layers.includes("{cover(geometry.coverHeight)}")&&layers.includes("{children}"));
 assert.ok(!layers.includes("marginBottom")&&!layers.includes("BusinessCard3D"));
 assert.ok(card.includes("<JCardProfileLayers")&&skeleton.includes("<JCardProfileLayers"));
});


test("Profile faces and skeleton share the same aspect ratio at all tested accessibility scales",async()=>{
 const {jcardSurfaceSize,jcardProfileBodyHeight}=await import("../src/theme/jcard.ts");
 for(const width of [250,288,310,390,520]){
  for(const theme of ["light","dark"] as const){
   const base={screenWidth:width+32,measuredWidth:width,fontScale:1,theme};
   const skeleton=jcardSurfaceSize({...base,profile:true});
   assert.equal(skeleton.height,jcardProfileBodyHeight(width));
   assert.equal(skeleton.width,width);
   assert.equal(skeleton.radius,18*skeleton.width/370);
   assert.ok(Math.abs(skeleton.height/width-232/370)<1e-10);
   assert.ok(jcardSurfaceSize({...base,profile:true,fontScale:2}).height===skeleton.height);
   assert.equal(jcardSurfaceSize(base).height,(theme==="light"?330:400)+(width<350?8:0));
   assert.equal(jcardSurfaceSize(base).radius,11);
  }
 }
 const card=source("src/components/JobinCard.tsx");
 assert.ok(card.includes("const cardHeight=surface.height;"));
 assert.match(card,/<BusinessCard3D\s+height=\{cardHeight\}/);
 assert.match(card,/back=\{<View\s+style=\{\{height:cardHeight\}\}>/);
 assert.ok(!card.includes("measurePersonal")&&!card.includes("measureBusiness"));
});

test("The full-width cover is exactly 90% of its previous height and retains the 5:2 upload crop", async()=>{
 const {jcardSurfaceSize,jcardProfilePortraitMetrics,jcardProfileCoverGeometry,JCARD_PROFILE_COVER_RATIO}=await import("../src/theme/jcard.ts");
 assert.equal(JCARD_PROFILE_COVER_RATIO,2.5);
 for(const [screenWidth,previousHeight] of [[320,128],[360,144],[390,156],[402,161],[414,166],[768,307]]){
  for(const horizontalInset of [16,20]){
   const size=jcardSurfaceSize({screenWidth,fontScale:1,theme:"light",profile:true,horizontalInset});
   const portrait=jcardProfilePortraitMetrics(size.width);
   const geometry=jcardProfileCoverGeometry(screenWidth,portrait);
   assert.equal(geometry.coverHeight,previousHeight*0.9);
   assert.equal(geometry.bodyTop,geometry.frameTop+portrait.height);
   assert.ok(Math.abs(geometry.frameTop+portrait.height/2-geometry.coverHeight)<1e-10);
  }
 }
 const card=source("src/components/JobinCard.tsx");
 assert.ok(card.includes("<JCardProfileLayers portrait={previewOnly?undefined:profilePortrait}"));
 assert.ok(card.includes("topInset={previewOnly?0:profilePortrait?.height??0}"),"Only the full profile reserves exterior portrait height.");
 assert.ok(!card.includes("marginBottom:-(profilePortrait.overlap"));
 const owner=source("src/app/(tabs)/profile.tsx"),visitor=source("src/app/jcard.tsx");
 for(const [screen,inset] of [[owner,16],[visitor,16]] as const){
  assert.ok(screen.includes('contentInsetAdjustmentBehavior="never"'));
  assert.ok(screen.includes('edges={{top:"off",left:"additive",right:"additive"}}'));
  assert.ok(!screen.includes('paddingTop:NAVIGATION_ROW_HEIGHT+12'));
  assert.ok(screen.includes(`profileInset={${inset}}`));
 }
});

test("Responsive identity uses symmetric insets for both faces",async()=>{
 const {jcardProfilePortraitMetrics,jcardProfileIdentitySpace}=await import("../src/theme/jcard.ts");
 for(const width of [250,280,288,328,390,520]){
  const portrait=jcardProfilePortraitMetrics(width);
  for(const fontScale of [1,1.3,2]){
   const p=jcardProfileIdentitySpace(portrait,fontScale,"personal"),b=jcardProfileIdentitySpace(portrait,fontScale,"business");
   assert.equal(p.paddingLeft,p.paddingRight);
   assert.equal(b.paddingLeft,b.paddingRight);
   const scale=width/370,leading=(fontScale>1.5?1.5:3)*scale;
   assert.equal(b.nameHeight,Math.ceil((Math.max(13,22*scale)+leading)*fontScale));
   assert.equal(p.nameHeight,Math.ceil((Math.max(13,21.5*scale)+leading)*fontScale));
   assert.equal(b.subtitleHeight,Math.ceil(Math.max(15,18*scale)*fontScale));
   assert.equal(p.subtitleHeight,Math.ceil(Math.max(14,17*scale)*fontScale));
   assert.ok(b.width>0&&b.minHeight>=b.nameHeight+b.subtitleHeight);
   assert.ok(p.width>0&&p.minHeight>=p.nameHeight+p.subtitleHeight);
   assert.ok(p.paddingLeft+p.paddingRight<width);
  }
 }
});

test("Business profile centers its five-star review row and uses engraved contact controls",()=>{
 const card=source("src/components/JobinCard.tsx");
 const contacts=source("src/components/JCardBusinessContacts.tsx");
 assert.ok(contacts.includes("<JCardMaterialMark")&&contacts.includes("borderTopColor:shade")&&contacts.includes("borderBottomColor:highlight"));
 for(const icon of ["mail-outline","logo-whatsapp","location-outline"]){
  assert.ok(contacts.includes('"'+icon+'"'));
 }
 assert.ok(card.includes('<JCardProfileIdentity portrait={profilePortrait} side="business"'));
 assert.ok(card.includes('<BusinessReviewSummary centered rating={rating} reviewCount={reviewCount} ink={finish.text} muted={finish.secondary} profileMetrics={metrics}'));
 const review=source("src/components/BusinessReviewSummary.tsx");
 assert.ok(review.includes("review.stars.map")&&review.includes('"star-half"')&&review.includes('"star-outline"')&&review.includes("review.countLabel"));
});
test("Profile faces show personal counts only and present languages and services in About",()=>{
 const card=source("src/components/JobinCard.tsx");
 const personal=card.slice(card.indexOf('testID="jcard-fixed-portrait"'),card.indexOf("   {showOwnerActions&&ownerQuickActions"));
 const business=card.slice(card.indexOf("export function BusinessFace"),card.indexOf("export function JobinCard"));
 assert.ok(personal.includes("<ProfileConnectionCountRow")&&personal.includes("divider={false}"));
 assert.ok(!business.includes("<ProfileConnectionCountRow"));
 assert.match(business,/testID="jcard-business-static"[\s\S]*?profileName[\s\S]*?profileCategory[\s\S]*?BusinessReviewSummary[\s\S]*?<JCardBusinessContacts/);
 assert.ok(card.includes('fit="contain"'));
 const image=source("src/components/ProfileImage.tsx");
 assert.ok(image.includes("contentFit={fit}")&&image.includes("resizeMode={fit}"));
 for(const path of ["src/app/(tabs)/profile.tsx","src/app/jcard.tsx"]){
  const app=source(path);
  assert.ok(app.includes("<ProfilePersonalLanguages languages={"));
  assert.ok(app.includes("<ProfilePersonalAvailability"));
  assert.ok(app.includes("<ProfileBusinessAbout business={"));
 }
});

test("Profile loading summary reuses the horizontal connection geometry",()=>{
 const card=source("src/components/JobinCard.tsx"),skeleton=source("src/components/JCardLoadingSkeleton.tsx");
 assert.ok(card.includes("jcardProfileCountGeometry(profilePortrait)"));
 assert.ok(skeleton.includes("jcardProfileCountGeometry(portrait)"));
 assert.ok(!skeleton.includes("countDrop"));
});

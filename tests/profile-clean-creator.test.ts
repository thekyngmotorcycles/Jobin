import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
test("Owner actions leave the banner clean and retain share and create routes",()=>{
 const owner=read("src/app/(tabs)/profile.tsx"),card=read("src/components/JobinCard.tsx"),posts=read("src/components/ProfileOwnedPosts.tsx"),home=read("src/components/SocialHeader.tsx");
 assert.ok(!owner.includes("topHeaderOffset"));
 assert.ok(owner.includes("onMore:openProfileMenu"));
 assert.ok(owner.includes('title="Compartir perfil / Mi QR"'));
 assert.ok(owner.includes("profileShareOwner===ownerId"));
 assert.ok(card.includes("ownerQuickActions.onMore??"));
 assert.ok(posts.includes('router.push("/post/create")'));
 assert.ok(home.includes("<NotificationBell compact/>"));
 assert.ok(home.includes("<JobeenCreateMenu compact/>"));
});
test("Creator invitations are owner-only and use existing routes and live safety gate",()=>{
 const owner=read("src/app/(tabs)/profile.tsx"),visitor=read("src/app/jcard.tsx"),cta=read("src/components/ProfileCreatorCard.tsx");
 assert.ok(owner.includes('<ProfileCreatorCard kind="flash"/>'));
 assert.ok(owner.includes('<ProfileCreatorCard kind="live" activeLive={currentLive}/>'));
 assert.ok(!visitor.includes("ProfileCreatorCard"));
 assert.ok(cta.includes('params:{mode:"flash"}'));
 assert.ok(cta.includes('router.push("/live")'));
 assert.ok(cta.includes("Las transmisiones requieren disponibilidad y supervisión"));
});
test("Compact chrome and editing marks preserve touch targets and private-only editing",()=>{
 const mark=read("src/components/ProfilePhotoEditMark.tsx"),surface=read("src/components/NavigationFade.tsx"),card=read("src/components/JobinCard.tsx"),cover=read("src/components/JCardSharedCover.tsx");
 assert.ok(surface.includes("top={7} bottom={7} radius={17}"));
 assert.ok(mark.includes("width:18,height:18"));
 assert.ok(mark.includes('pointerEvents="none"'));
 assert.ok(card.includes("showOwnerActions&&onEditPersonalPhoto&&<ProfilePhotoEditMark/>"));
 assert.ok(card.includes("disabled={!showOwnerActions||!onEditPersonalPhoto}"),"A profile mark must not enable editing.");
 const preview=read("src/components/JCardPremiumSample.tsx");
 assert.ok(preview.includes('pointerEvents="none"'));
 assert.ok(preview.includes("previewOnly previewAppearance={id}"));
 assert.ok(!preview.includes("ProfileFollowCounts"));
 assert.match(card,/!previewOnly&&profilePortrait&&personal[^\n]*testID="jcard-fixed-portrait"/);
 assert.ok(card.includes("!!onEdit&&<ProfilePhotoEditMark/>"));
 assert.ok(card.includes('onEdit={!previewOnly&&canEditMedia&&onEditMedia?()=>onEditMedia("avatar"):undefined}'));
 assert.ok(cover.includes("{owner&&<Pressable"));
});
test("Section compact threshold cannot depend on its own measured width",()=>{
 const tabs=read("src/components/ProfileSharedSections.tsx");
 assert.ok(tabs.includes("const margin=width<380?5:10"));
 assert.ok(tabs.includes("sectionSatinPath(envelopeWidth,height,margin,trackInset)"));
});

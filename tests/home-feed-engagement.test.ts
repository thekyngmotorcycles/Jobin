import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const source=(path:string)=>readFileSync(path,"utf8");

test("A single Publish press starts the upload without a second confirmation",()=>{
 const editor=source("src/app/post/create.tsx");
 assert.ok(editor.includes("onPress={()=>void submit()}"));
 assert.ok(editor.includes("Publicando..."));
 assert.ok(!editor.includes('Alert.alert("Publicar"'));
 assert.ok(editor.includes("await publishHomePost("));
});

test("Real Home posts have an interactive photo gallery and working social controls",()=>{
 const card=source("src/components/HomePublishedPosts.tsx");
 assert.ok(card.includes("<PhotoCarousel key={identity} active={ready} viewer={viewer} post="));
 assert.ok(card.includes("<PostEngagementRow likes="));
 assert.ok(!card.includes("toLocaleDateString"));
 assert.ok(!card.includes("feedPhotoCounterBg"));
 assert.ok(card.includes("setHomePostLike("));
 assert.ok(card.includes("loadHomePostComments("));
 assert.ok(card.includes("addHomePostComment("));
 assert.ok(card.includes("recordHomePostShare("));
 assert.ok(card.includes("onShared={()=>void confirmNativeShare()"));
  assert.ok(source("src/components/JCardShareSheet.tsx").includes("if(result.action===Share.sharedAction&&await verifyDeferred(task))onShared?.()"));
 const demo=source("src/components/PostCard.tsx");
 assert.ok(demo.includes("export function PostEngagementRow("));
 assert.ok(demo.includes('justifyContent:"flex-start"'));
 assert.ok(demo.includes('gap:compact?7:20,paddingHorizontal:compact?10:16'));
 assert.ok(demo.includes('name="heart-outline"') || demo.includes('"heart-outline"'));
 assert.ok(demo.includes('name="chatbubble-outline"'));
 assert.ok(demo.includes('name="arrow-redo-outline"'));
 assert.ok(demo.includes("<JobeenShareSheet"));
  assert.ok(!demo.includes("Share.share("));
 assert.ok(source("src/app/(tabs)/index.tsx").includes("shares={card.post.shares}"));
});

test("Home counters come from RLS-secured database rows, never demo counts",()=>{
 const sourceApi=source("src/lib/social-content.ts");
 const sql=source("supabase/migrations/20261118193123_jobeen_feed_engagement.sql");
 assert.ok(sourceApi.includes('from("jobeen_feed_engagement"'));
 assert.ok(sourceApi.includes('from("jobeen_feed_likes"'));
 assert.ok(sourceApi.includes('from("jobeen_feed_comments"'));
 assert.ok(sourceApi.includes('from("jobeen_feed_shares"'));
 assert.ok(!sourceApi.includes("FEED_POSTS"));
 assert.ok(sql.includes("security_invoker=true"));
 for(const table of ["jobeen_feed_likes","jobeen_feed_comments","jobeen_feed_shares"])
  assert.ok(sql.includes("alter table public."+table+" enable row level security"));
});

test("Home three-dot menu has no delete action; only the profile manages deletion",()=>{
 const home=source("src/components/HomePublishedPosts.tsx");
 const menu=source("src/components/FeedPostOptions.tsx");
 const profile=source("src/components/ProfileOwnedPosts.tsx");
 const profileScreen=source("src/app/(tabs)/profile.tsx");
 const api=source("src/lib/social-content.ts");
 assert.ok(home.includes("FeedPostOptions"));
 assert.ok(!home.includes("deleteHomePost"));
 assert.ok(!menu.includes("deleteHomePost"));
 assert.ok(!menu.includes("Eliminar publicación"));
 assert.ok(menu.includes("Guardar publicación"));
 assert.ok(menu.includes("Compartir enlace"));
 assert.ok(menu.includes("Ocultar publicación"));
 assert.ok(menu.includes("¿Por qué veo esta publicación?"));
 assert.ok(profile.includes("deleteHomePost("));
 assert.ok(profile.includes('Alert.alert("Eliminar publicación"'));
 assert.ok(profileScreen.includes('<ProfileOwnedPosts filter="all"/>'));
 assert.ok(api.includes('authorId?query.eq("author_id",authorId)'));
});
test("Saved posts can be revisited and shared links have a detail route",()=>{
 const prefs=source("src/lib/feed-preferences.ts");
 const profile=source("src/components/ProfileOwnedPosts.tsx");
 const home=source("src/components/HomePublishedPosts.tsx");
 const route=source("src/app/post/[id].tsx");
 assert.ok(prefs.includes("getSavedPostIds"));
 assert.ok(prefs.includes("getHiddenPostIds"));
 assert.ok(prefs.includes("setSavedPost"));
 assert.ok(profile.includes("Guardadas"));
 assert.ok(profile.includes('pathname:"/post/[id]"'));
 assert.ok(route.includes("loadHomePosts(user,undefined,id,undefined,0,scope)"));
 assert.ok(home.includes('Linking.createURL("post/"+post.id)'));
});

test("All Home post types use author-first structure and inline expandable captions",()=>{
 const demo=source("src/components/PostCard.tsx");
 const real=source("src/components/HomePublishedPosts.tsx");
 const caption=source("src/components/PostCaption.tsx");
 assert.ok(demo.indexOf('<Avatar uri={avatar}')<demo.indexOf('accessibilityLabel={"Abrir video de " + author}'));
 assert.ok(real.indexOf('{authorRow}')<real.indexOf('<PostCaption text={post.body}')&&real.indexOf('<PostCaption text={post.body}')<real.indexOf('post.kind==="photos"&&<PhotoCarousel'));
 assert.ok(!real.includes('{media&&authorRow}'));
 assert.ok(demo.includes("<PostCaption text={caption}/>"));
 assert.ok(demo.includes("<PostCaption text={post.caption}/>"));
 assert.ok(real.includes("<PostCaption text={post.body} mentions={post.mentions}/>"));
 assert.ok(caption.includes("numberOfLines={expanded?undefined:3}"));
 assert.ok(!caption.includes("<BottomSheet"));
 assert.ok(caption.includes("setExpanded(value=>!value)"));
 assert.ok(caption.includes('router.push({pathname:"/jcard"'));
 assert.ok(caption.includes("Linking.openURL(part)"));
 assert.ok(demo.includes("onSave={()=>toggleSave(id)}"));
 assert.ok(demo.includes("onSave={()=>toggleSave(post.id)}"));
 assert.ok(real.includes("saved={saved} onSave={()=>void toggleSaved()}"));
 assert.ok(demo.includes('marginLeft:"auto"'));
});

test("Creator profiles show Acerca de, Todo, En vivo and Videos; private JCards last for owners",()=>{
 const sections=source("src/components/ProfileSharedSections.tsx");
 const own=source("src/app/(tabs)/profile.tsx");
 const visitor=source("src/app/jcard.tsx");
 const grid=source("src/components/ProfileOwnedPosts.tsx");
 const api=source("src/lib/social-content.ts");
 const order=['id:"cv"','id:"grid"','id:"live"','id:"videos"','id:"jcards"'].map(key=>sections.indexOf(key));
 assert.ok(order.every((position,index)=>position>0&&(index===0||position>order[index-1])));
 assert.ok(own.includes('useProfileSectionNavigation('));
 assert.ok(visitor.includes('useProfileSectionNavigation('));
 assert.ok(own.includes('<ProfileOwnedPosts filter="all"/>'));
 assert.ok(own.includes('<ProfileOwnedPosts filter="videos"/>'));
 assert.ok(visitor.includes("<ProfilePublicPosts userId={resource.data.id}"));
 assert.ok(sections.includes("<ProfileSegmentedSelector options={showPrivateJCards?tabs:visitorTabs}"));
 assert.match(source("src/components/ProfileSegmentedSelector.tsx"),/<ScrollView[^>]* horizontal /);
 assert.ok(own.includes("stickyHeaderIndices={androidSticky?undefined:[1]}"));
 assert.ok(visitor.includes("stickyHeaderIndices={!androidSticky&&resource.data?[1]:undefined}"));
 assert.ok(grid.includes("loadAllProfilePosts(viewer,target,scope)"));
 assert.ok(grid.includes("loadPublishedMedia(scope)"));
 assert.ok(grid.includes('filter==="videos"?"video":"live"'));
 assert.ok(grid.includes("onOptions:editable?"));
 assert.ok(api.includes("for(let offset=0;;offset+=80)"));
 assert.ok(sections.includes('item.kind==="photos"'));
 assert.ok(sections.includes('item.kind==="text"'));
 assert.ok(!own.includes("DEMO_VIDEOS.map"));
});

test("own Profile loads saved posts only on demand and revalidates the current view before displaying it",()=>{
 const grid=source("src/components/ProfileOwnedPosts.tsx");
 assert.match(grid,/if\(showSaved\)\{\s*const ids=await getSavedPostIds\(viewer,scope\)/);
 assert.match(grid,/}\s*else\{\s*\[all,media\]=await Promise.all\(\[/);
 assert.match(grid,/scope\.session!==authSession/);
 assert.match(grid,/await assertMessageScope\(scope\);\s*if\(valid\(\)\)\{/);
 assert.match(grid,/verifiedView===viewKey&&!loading&&!error/);
 assert.match(grid,/\{canShow&&<ProfileMediaGrid/);
 assert.match(grid,/canShow&&!!selected/);
 assert.match(grid,/editable&&!showSaved&&recent\?\.viewKey===viewKey&&recent\.request===request/);
 assert.match(grid,/quiet\?setTimeout\(\(\)=>\{if\(valid\(\)\)setShowIndicator\(true\);\},PROFILE_RETURN_INDICATOR_MS\)/);
});

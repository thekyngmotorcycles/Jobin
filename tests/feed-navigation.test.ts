import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const load=(path:string)=>readFileSync(path,"utf8");

test("Flashes, Lives and Academy share the fixed vertical rail and scrollable category selector",()=>{
 const header=load("src/components/FeedTopBar.tsx");
 const videos=load("src/app/(tabs)/videos.tsx");
 const lives=load("src/app/(tabs)/streams.tsx");
 assert.ok(header.includes("numberOfLines={1}"));
 assert.doesNotMatch(header,/minimumFontScale|adjustsFontSizeToFit/);
 assert.ok(header.includes("horizontal showsHorizontalScrollIndicator={false}"));
 assert.ok(header.includes("fontSize:g.fontSize"));
 assert.ok(header.includes('fontWeight:"600",color:selected?textColor:muted'));
 assert.doesNotMatch(header,/WORK_FILTERS|onCategory|jobeenModalTokens|indicator/);
 assert.ok(header.includes("<JobeenFlashIcon"));
 assert.ok(header.includes('<Ionicons name="search-outline" size={icon}'));
 assert.ok(header.includes("width:touch,height:touch"));
 assert.ok(header.includes('accessibilityLabel="Buscar"'));assert.doesNotMatch(header,/disabled=\{academy\}/);
 assert.ok(load("src/app/(tabs)/academy.tsx").includes('<FeedTopBar section="academy"'));
 assert.doesNotMatch(videos,/WorkFilter|changeCategory/);
 assert.doesNotMatch(lives,/WorkFilter|matchesFilter/);
 assert.ok(!videos.includes("<WorkCategoryFilters"));
 assert.ok(!lives.includes("<WorkCategoryFilters"));
});
test("Lives continues selecting Videos in the five-icon bottom navigation",()=>{
 const navigation=load("src/app/(tabs)/_layout.tsx");
 assert.ok(navigation.includes('pathname==="/streams"||pathname.endsWith("/streams")'));
 const shared=load("src/components/SharedBottomNavigation.tsx");
 assert.ok(shared.includes('focused={active===item.id}'));
 assert.ok(shared.includes('<JobinTabIcon name={item.id}'));
 assert.ok(!navigation.includes("backgroundColor:selected?"));
 assert.ok(!navigation.includes('borderRadius:999,overflow:"hidden"'));
 assert.ok(navigation.includes('tabBarActiveTintColor:colors.ink,tabBarInactiveTintColor:colors.ink'));
 assert.ok(navigation.includes("tabBarActiveBackgroundColor:colors.transparent"));
});
test("Search remains one common route with contextual Streams preset",()=>{
 const home=load("src/components/SocialHeader.tsx");
 const videos=load("src/app/(tabs)/videos.tsx");
 const lives=load("src/app/(tabs)/streams.tsx");
 const search=load("src/app/search.tsx");
 assert.ok(home.includes('router.push("/search")'));
 assert.ok(videos.includes('params:{mode:"flash"}'));
 assert.ok(lives.includes('params:{mode:"live"}'));
 assert.ok(search.includes("searchKindForMode(mode)"));assert.ok(load("src/app/(tabs)/academy.tsx").includes('params:{mode:"academy"}'));
 assert.ok(search.includes("readRecentSearches"));
 assert.ok(search.includes("suggestionsForQuery(recent,query)"));
 assert.ok(search.includes("centerFilter(option,true)"));
 assert.ok(search.includes("numberOfLines={1}"));
 assert.ok(search.includes("height:48,minHeight:48"));
 assert.ok(home.includes('router.push("/search")'));
});

test("Live and Flashes use direct category tabs and media-safe transparent text",()=>{
 const header=load("src/components/FeedTopBar.tsx");
 assert.ok(header.includes("onPress={()=>{closeFormats();item.select();}}"));
 assert.ok(header.includes("backgroundColor:immersive?colors.transparent:colors.paper"));
 assert.ok(header.includes("textShadowColor:colors.mediaShadow"));
 assert.doesNotMatch(header,/Modal|LinearGradient|RadialGradient|chevron-up/);
});

test("immersive Flash progress does not compete with comments, creator and share sheets or retarget social actions",()=>{
 const feed=load("src/components/FeedVideo.tsx");
 const controls=load("src/components/VideoPlaybackControls.tsx");
 const videos=load("src/app/(tabs)/videos.tsx");
 assert.ok(feed.includes('{active&&ready&&!sheet&&!shareOpen&&<FlashProgress player={player} clipId={clip.id} active={active}'));
 assert.ok(feed.includes('const playing=active&&ready&&!paused&&!sheet&&!shareOpen;'));
 assert.ok(feed.includes('bindPlaybackLifecycle(player,playing,AppState.currentState'));
 assert.ok(feed.includes('social.addComment(clip.postId,name||"You",draft)'));
 assert.ok(feed.includes('social.toggleLike(clip.postId)'));
 assert.ok(feed.includes('social.toggleSave(clip.postId)'));
 assert.ok(feed.includes('social.toggleFollow(clip.creatorId)'));
 assert.ok(feed.includes('onShared={()=>social.addShare(clip.postId)}'));
 assert.ok(controls.includes('onScrubbingChange?.(clipId,false)'));
 assert.ok(controls.includes('onResponderTerminate={()=>finish()}'));
 assert.ok(videos.includes('current=>dragging?id:current===id?null:current'));
 assert.ok(videos.includes('active={focused && active === index}'));
});

test("Generic Videos entry remembers a section while direct Flash and Live links remain direct",()=>{
 const nav=load("src/app/(tabs)/_layout.tsx"),persistent=load("src/components/PersistentBottomTabs.tsx"),provider=load("src/state/VideoSectionNavigation.tsx");
 assert.ok(nav.includes('initialRouteName="streams"'));
 assert.ok(nav.includes('tabPress:event=>{event.preventDefault();openVideos();}'));
 assert.ok(load("src/components/DesktopShell.tsx").includes('item.id==="videos"?openVideos():router.navigate(item.path)'));
 assert.ok(persistent.includes('item.id==="videos"?openVideos():router.navigate(item.path)'));
 assert.ok(provider.includes("videoSectionForPath(path)"));
 assert.ok(provider.includes("preference.write(scope,section)"));
 assert.ok(provider.includes("request.current!==ticket||currentPath.current!==from"));
 assert.ok(provider.includes("sessionMarkerKey(session.user.id,session.access_token)!==authKey"));
 assert.ok(provider.includes("await assertAccountOwner(scope.owner,scope.session)"));
 const header=load("src/components/FeedTopBar.tsx");
 assert.ok(header.includes('if(section==="academy")router.navigate("/(tabs)/academy")'));
 assert.ok(header.includes('else if(section==="streams")router.navigate("/(tabs)/streams")'));
 assert.ok(header.includes('else router.navigate({pathname:"/(tabs)/videos",params:{post:""}})'));
 assert.ok(header.includes("if(section===props.section)"));
 assert.ok(header.includes("closeFormats();"));
 assert.ok(load("src/app/(tabs)/videos.tsx").includes('<FeedTopBar section="videos"'));
 assert.ok(load("src/app/(tabs)/streams.tsx").includes('<FeedTopBar section="streams"'));
 assert.ok(load("src/app/(tabs)/videos.tsx").includes('useLocalSearchParams<{ post?: string }>()'));
});

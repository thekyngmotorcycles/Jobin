import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {videoDemoAllowed} from "../src/lib/video-demo-policy.ts";

test("Home restricts sample media and interactions to the existing development demo policy",()=>{
 const home=readFileSync("src/app/(tabs)/index.tsx","utf8");
 assert.equal(videoDemoAllowed(false,"web",null,"0"),false);
 assert.equal(videoDemoAllowed(false,"android","production",undefined),false);
 assert.equal(videoDemoAllowed(false,"android","development",undefined),true);
 assert.match(home,/\(videoDemoEnabled\?PHOTO_POSTS:\[\]\).map/);
 assert.match(home,/videoDemoEnabled&&cards.length>0[^\n]+Contenido de ejemplo/);
});
test("An authorized empty Home feed stays refreshable and all post controls meet the touch target",()=>{
 const feed=readFileSync("src/components/HomePublishedPosts.tsx","utf8");
 const actions=readFileSync("src/components/PostCard.tsx","utf8");
 assert.match(feed,/!!scope&&!loading&&!waitingAudience&&!error&&!filterError&&!visible.length/);
 assert.match(feed,/Todavía no hay publicaciones recientes/);
 assert.match(feed,/accessibilityLabel="Actualizar publicaciones"/);
 assert.match(actions,/minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget/);
 assert.match(actions,/marginLeft:"auto",width:JOBEEN_CONTROL.touchTarget,minHeight:JOBEEN_CONTROL.touchTarget/);
});


test("Story publish and removal retain explicit confirmations and session guards on web and Android",()=>{
 const create=readFileSync("src/app/story/create.tsx","utf8"),viewer=readFileSync("src/app/story/[id].tsx","utf8");
 assert.doesNotMatch(create,/Alert.alert/);
 assert.doesNotMatch(viewer,/Alert.alert/);
 assert.match(create,/<JobeenNoticeDialog visible title="Publicar historia"/);
 assert.match(create,/scopeRef.current!==scope\|\|scope.owner!==userId/);
 assert.match(viewer,/<JobeenNoticeDialog visible title="Eliminar historia"/);
 assert.match(viewer,/current.id!==story\|\|current.authorId!==scope.owner/);
 assert.match(viewer,/if\(router.canGoBack\(\)\)router.back\(\);else router.replace\("\/\(tabs\)"\)/);
});

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

test("Post details use one server verification inside the existing scoped reader",()=>{
 const route=readFileSync("src/app/post/[id].tsx","utf8");
 const api=readFileSync("src/lib/social-content.ts","utf8");
 const load=api.slice(api.indexOf("export async function loadHomePosts("),api.indexOf("export async function loadAllProfilePosts("));
 assert.match(route,/<PostDetailScreen key=\{session\+":"\+id\}/);
 assert.doesNotMatch(route,/captureMessageScope|AsyncStorage|localStorage/);
 assert.match(route,/if\(!id\)return;[\s\S]*const scope=await readMessageScope\(\),user=scope.owner;\s*if\(!active\|\|scope.session!==session\)return;/);
 assert.match(route,/await loadHomePosts\(user,undefined,id,undefined,0,scope\);\s*await assertMessageScope\(scope\);\s*if\(active\)\{setPost\(loaded.find\(row=>row.id===id\)\?\?null\)/);
 assert.match(route,/return\(\)=>\{active=false;setPost\(null\);setViewer\(""\);\};/);
 assert.match(load,/await captureMessageScope\(expectedScope\)/);
 assert.match(load,/\.is\("removed_at",null\)/);
 assert.match(load,/postId\?query.eq\("id",postId\)/);
 assert.match(load,/createSignedUrls\(privatePaths,300\)/);
});

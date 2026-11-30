import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
test("Owner cold presentation waits for actual cover, appearance, counts and history; warm refresh does not clear",()=>{
 const hook=read("src/state/useOwnProfilePresentation.ts"),page=read("src/app/(tabs)/profile.tsx");
 assert.ok(hook.includes("if(appearance&&cover&&counts"));
 assert.ok(hook.includes("Promise.all([refreshOwnJCardAppearances"));
 assert.ok(hook.includes("if(live)setState({scope:verified,appearance:nextAppearance,cover:nextCover,counts:nextCounts})"));
 assert.ok(!hook.includes("setState(null)"));
 assert.ok(page.includes("heroReady=!!workspace.data?.card&&!!presentation.current&&!!ownHistory"));
 assert.ok(page.includes("workspace.data?.card&&heroReady&&presentation.current ?"));
 assert.ok(page.includes("retry={retryHero}"));
});
test("Owner-managed child resources use the already scoped presentation, no duplicate focus fetch",()=>{
 const card=read("src/components/JobinCard.tsx"),cover=read("src/components/JCardSharedCover.tsx"),counts=read("src/components/ProfileFollowCounts.tsx");
 assert.ok(card.includes("if(managedAppearance)return"));
 assert.ok(cover.includes("if(!managed&&target&&scope)"));
 assert.ok(counts.includes("if(managed&&expectedScope)scopeRef.current=expectedScope;else void refreshCounts()"));
 assert.ok(cover.includes("onOwnCoverChange?.(cover,origin)"));
 assert.ok(counts.includes("onOwnCountsChange?.(value,scope)"));
});
test("Warm history excludes contacts and exact owner session is required",()=>{
 const memory=read("src/lib/own-profile-memory.ts"),hook=read("src/state/useOwnProfilePresentation.ts");
 assert.ok(memory.includes("counts.clear();history.clear()"));
 assert.ok(memory.includes("({address,contact,...row})=>row"));
 assert.ok(hook.includes("value.scope.session===scope.session"));
});

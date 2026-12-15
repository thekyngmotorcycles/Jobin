import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

test("Production cannot render fake JCard data even if an old demo link reaches the screen",()=>{
 const source=readFileSync("src/app/demo-profile.tsx","utf8");
 assert.match(source,/export default function DemoPublicProfile\(\)\{\s*if\(!__DEV__\)return <Redirect href="\/\(tabs\)\/profile"\/>;\s*return <DevelopmentPublicProfile\/>;/);
});

test("The owner's web action row stays in flow under the existing accordion, without changing its native wrapper",()=>{
 const card=readFileSync("src/components/JobinCard.tsx","utf8");
 assert.match(card,/translateY:-profileHeroOffset\(scrollY.value\)/);
 assert.match(card,/if\(Platform.OS==="web"&&scrollY\)return <WebOwnerQuickActionRow/);
 assert.match(card,/<OwnerQuickActionRow scrollY=\{opticalScrollY\}/);
});


test("Wallet removal opens a supported dialog and reconfirms the same account and card",()=>{
 const wallet=readFileSync("src/components/SavedJCardsGallery.tsx","utf8");
 assert.doesNotMatch(wallet,/Alert.alert\("Quitar JCard"/);
 assert.match(wallet,/setRemoval\(\{item,scope,generation:revision.current\}\)/);
 assert.match(wallet,/if\(removal.generation===revision.current&&validAction\(removal.item,removal.scope\)\)void mutate/);
 assert.match(wallet,/<JobeenNoticeDialog visible title="Quitar JCard"[^]*?onCancel=\{\(\)=>setRemoval\(null\)\}/);
});

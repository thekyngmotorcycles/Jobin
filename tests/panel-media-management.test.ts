import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {URL} from "node:url";
import {panelMediaMatches} from "../src/lib/panel-workspace.ts";

test("panel media filters keep all real statuses visible without calling held media published",()=>{
 for(const status of ["pending","processing","moderating"])assert.equal(panelMediaMatches(status,"progress"),true);
 for(const status of ["held","blocked","failed"]){assert.equal(panelMediaMatches(status,"review"),true);assert.equal(panelMediaMatches(status,"published"),false);}
 assert.equal(panelMediaMatches("live","published"),true);
 assert.equal(panelMediaMatches("published","published"),true);
 assert.equal(panelMediaMatches("ended","ended"),true);
 assert.equal(panelMediaMatches("unknown","all"),true);
 assert.equal(panelMediaMatches("unknown","progress"),false);
});

test("studio media management fails closed before exposing private actions",()=>{
 const source=readFileSync(new URL("../src/components/MyWorkMedia.tsx",import.meta.url),"utf8");
 const gate=source.slice(source.indexOf("if(managementScope||studio)"),source.indexOf("return <View style={s.panel}"));
 assert.match(source,/useProfessionalData\(loadMyMedia,false,true\)/);
 assert.match(source,/useScopedProfessionalAction\(resource.reload,resource.scope\)/);
 assert.match(gate,/if\(resource.error\)return <PageState kind="error"/);
 assert.match(gate,/if\(resource.loading&&!items\)return <PageState kind="loading"/);
 assert.match(gate,/if\(!scopeMatches\|\|!resource.data\)return <PageState kind="info"/);
 assert.ok(source.indexOf("if(managementScope||studio)")<source.indexOf("items?.map"));
 assert.match(source,/m\.studioReady&&<Button/);
 assert.match(source,/await loadStudioLink\(m.id,scope\);await check\(\);await Linking.openURL\(url\)/);
 assert.match(source,/safetyMutation\("jobin_end_work_live",\{media:m.id\},scope\)/);
});

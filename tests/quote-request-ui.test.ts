import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {REQUEST_KINDS,CASE_SECTIONS,REQUEST_FILTERS,REQUEST_STATUS,requestKind,requestFilterMatches} from "../src/lib/quote-request-ui.ts";
const read=(path:string)=>readFileSync(path,"utf8");
test("Service request kinds and case sections are shared, closed and explicit",()=>{
 assert.deepEqual(REQUEST_KINDS.map(item=>item.id),["repair","replacement","maintenance","other"]);
 for(const kind of REQUEST_KINDS)assert.equal(requestKind(kind.id),kind);
 for(const input of [undefined,null,[],{},"__proto__","other/repair"])assert.equal(requestKind(input),null);
 assert.deepEqual(CASE_SECTIONS.map(item=>item.id),["details","conversation","files","quotes","history"]);
 for(const status of Object.keys(REQUEST_STATUS)){
  assert.ok(requestFilterMatches(status,"all"));
  assert.equal(REQUEST_FILTERS.filter(f=>f!=="all"&&requestFilterMatches(status,f)).length,1);
 }
 assert.equal(requestFilterMatches("__proto__","all"),false);
});
test("Inbox shows one authorized list and Panel still gates the submission workspace",()=>{
 const inbox=read("src/app/(tabs)/inbox.tsx"),panel=read("src/app/panel-module.tsx"),ui=read("src/components/QuoteRequestsWorkspace.tsx");
 assert.match(inbox,/<ServiceCaseInbox context="inbox" showFilters=\{false\} \{\.\.\.workspace\.requests\}/);
 assert.doesNotMatch(inbox,/QuoteRequestSheet|InboxCommercialShortcuts/);
 assert.match(inbox,/title="Presupuestos"[^]*?params:\{module:"quotes"\}/);
 assert.ok(panel.includes('<QuoteRequestsWorkspace context="panel"/>'));
 assert.ok(panel.indexOf("if(!item||!workspace.scope)")<panel.indexOf('item.id==="quotes"?<QuoteWorkspace'));
 assert.ok(ui.includes('title="Enviar solicitud · En preparación" disabled'));
 assert.ok(ui.includes("No se envía ni guarda información"));
 assert.ok(!/supabase|AsyncStorage|sendContactRequest|fetch\(/.test(ui));
 assert.ok(ui.includes("Zona aproximada (opcional)"));
 assert.ok(ui.includes("almacenamiento privado en preparación"));
});
test("Flash comments remain separate and only Live has a contextual request preview",()=>{
 const flash=read("src/components/FeedVideo.tsx"),live=read("src/app/stream/[id].tsx"),profile=read("src/app/creator/[id].tsx");
 assert.ok(flash.includes("if(!videoDemoEnabled)return null"));
 assert.doesNotMatch(flash,/QuoteRequestSheet|Solicitar presupuesto|MessageStarter|sendContactRequest/);
 assert.match(flash,/social\.addComment\(clip\.postId/);
 assert.ok(flash.includes("!paused&&!sheet&&!shareOpen"));
 assert.ok(live.includes("if(!videoDemoEnabled||!room)"));
 assert.ok(live.includes("focused&&!quoteOpen"));
 assert.ok(live.includes("focused&&quoteOpen&&<QuoteRequestSheet"));
 assert.doesNotMatch(profile,/QuoteRequestSheet|Solicitar presupuesto/);
});

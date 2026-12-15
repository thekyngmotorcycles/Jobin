import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {initialAssistSettings,selectedAssistChannels,assistChannelFilter,assistExamples,assistVisibleExamples,toggleAssistExample} from "../src/lib/jassist-preview.ts";
test("One assistant preview, separate channels, disabled defaults",()=>{
 const initial=initialAssistSettings();
 assert.deepEqual(initial,{enabled:false,services:false,jshop:false});
 assert.equal(selectedAssistChannels(initial),null);
 assert.equal(selectedAssistChannels({...initial,services:true}),"services");
 assert.equal(selectedAssistChannels({...initial,jshop:true}),"jshop");
 assert.equal(selectedAssistChannels({...initial,services:true,jshop:true}),"all");
 for(const invalid of [null,undefined,"personal","__proto__",["all"]])assert.equal(assistChannelFilter(invalid),null);
 assert.equal(assistChannelFilter("jshop"),"jshop");
});
test("Demo filters and human handoff never act on personal or real conversations",()=>{
 const rows=assistExamples();
 assert.equal(assistVisibleExamples(rows,"services","all").length,2);
 assert.equal(assistVisibleExamples(rows,"jshop","services").length,0);
 assert.equal(assistVisibleExamples(rows,"all","all",true).length,2);
 const taken=toggleAssistExample(rows,"example-review");
 assert.equal(taken.find(x=>x.id==="example-review")?.status,"manual");
 assert.equal(rows.find(x=>x.id==="example-review")?.status,"pending");
 assert.equal(toggleAssistExample(taken,"example-review").find(x=>x.id==="example-review")?.status,"attending");
 assert.deepEqual(toggleAssistExample(rows,"real-conversation"),rows);
});
test("Assistant preview remains in authorized Panel and explicit commercial example surface",()=>{
 const panel=readFileSync("src/app/panel-module.tsx","utf8"),inbox=readFileSync("src/app/(tabs)/inbox.tsx","utf8");
 const ui=readFileSync("src/components/JAssistPanel.tsx","utf8")+readFileSync("src/components/JAssistInboxPreview.tsx","utf8");
 assert.ok(panel.indexOf("if(!item||!workspace.scope)")<panel.indexOf('<JAssistPanel key='));
 assert.match(inbox,/tab==="commercial"&&!!previewChannel&&verified&&!loading/);
 assert.match(inbox,/assistVisible&&assistFiltered&&previewChannel\?<JAssistInboxPreview/);
 assert.match(inbox,/commercialFilter==="services"\?<JQuoteEntry preview=\{<QuoteRequestsWorkspace/);
 assert.match(ui,/title="Enviar · En preparación" disabled/);
 assert.doesNotMatch(ui,/requireSupabase|AsyncStorage|fetch\(|\.insert\(|\.upsert\(|sendContactRequest|loadJShopConversation/);
});

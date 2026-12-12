import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {MESSAGE_STARTERS} from "../src/lib/message-starters.ts";
const read=(p:string)=>readFileSync(p,"utf8");
test("Starter distinguishes personal text from commercial intent",()=>{
 assert.equal(MESSAGE_STARTERS.filter(item=>item.kind==="personal").length,1);
 assert.equal(MESSAGE_STARTERS.filter(item=>item.kind==="commercial").length,4);
 for(const item of MESSAGE_STARTERS)assert.ok(item.text.length<=500);
 const src=read("src/components/MessageStarter.tsx");
 assert.match(src,/if\(item.kind==="personal"\)onPersonalDraft\(item.text\);else setSelected\(item.id\)/);
 assert.match(src,/choice\?\.kind==="commercial"&&<QuoteRequestSheet source="message"/);
 assert.doesNotMatch(src,/sendContactRequest|requireSupabase|AsyncStorage|fetch\(/);
});
test("Private chat shows suggestions only for a verified empty composer and preserves existing authorization",()=>{
 const chat=read("src/components/ConversationPane.tsx");
 assert.match(chat,/showStarter=!conversation&&canCompose&&!busy&&valid&&!!me&&items.length===0&&!draft.trim\(\)&&!error/);
 assert.match(chat,/scopeRef.current\?\.owner===me&&showStarter/);
 assert.match(chat,/setDraft\(current=>current.trim\(\)\?current:text\)/);
 assert.match(chat,/await sendContactRequest\(user!,body,me,scope\)/);
 assert.match(chat,/fresh.kind!==contactAccess.kind/);
 assert.match(chat,/jshop_conversation_id:conversation\|\|null/);
});

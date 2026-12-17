import test from "node:test";
import assert from "node:assert/strict";
import {updateInboxPreview} from "../src/lib/message-inbox.ts";
import {readFileSync} from "node:fs";
const read=(path:string)=>readFileSync(path,"utf8");
test("Desktop and mobile use the same conversation implementation",()=>{
 const route=read("src/app/message.tsx"),inbox=read("src/app/(tabs)/inbox.tsx"),chat=read("src/components/ConversationPane.tsx");
 assert.ok(route.includes("<ConversationPane"));
 assert.ok(inbox.includes("<ConversationPane"));
 assert.ok(inbox.includes("desktopSplit(desktopMode,contentWidth)"));
 assert.ok(inbox.includes("focused&&verified&&!loading"));
 assert.ok(inbox.includes('personalThreads.find(thread=>thread.id===personalId)'));
 assert.ok(inbox.includes('availableContacts.find(contact=>contact.id===personalId)'));
 assert.ok(inbox.includes('visibleShopThreads.find(thread=>thread.id===selection.id)'));
 assert.ok(inbox.includes('pathname:"/message",params:{user:thread.id,name:thread.name}'));
 assert.ok(inbox.includes('pathname:"/message",params:{user:thread.otherId,name:thread.otherName,conversation:thread.id}'));
 assert.ok(chat.includes("await assertMessageScope(scope)"));
 assert.ok(chat.includes("loadContactAccess(user!,scope)"));
 assert.ok(chat.includes("loadJShopConversation(conversation,scope)"));
 assert.ok(chat.includes("revision.current++;scopeRef.current=null"));
 assert.ok(chat.includes("onClose()"));
 assert.doesNotMatch(route,/requireSupabase|\.insert\(|loadContactAccess/);
});

test("A confirmed desktop send updates and reorders the matching preview",()=>{
 const previous=[
  {id:"one",createdAt:"2026-12-01T00:00:02Z",body:"First"},
  {id:"two",createdAt:"2026-12-01T00:00:01Z",body:"Second"},
 ];
 const result=updateInboxPreview(previous,"two","2026-12-01T00:00:03Z",item=>item.createdAt,
  item=>({...item,createdAt:"2026-12-01T00:00:03Z",body:"Sent"}));
 assert.deepEqual(result.map(item=>[item.id,item.body]),[["two","Sent"],["one","First"]]);
 assert.equal(updateInboxPreview(result,"two","2026-12-01T00:00:01Z",item=>item.createdAt,item=>item),result);
 assert.equal(updateInboxPreview(result,"absent","2026-12-01T00:00:04Z",item=>item.createdAt,item=>item),result);
});

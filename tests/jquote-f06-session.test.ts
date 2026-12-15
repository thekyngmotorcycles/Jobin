import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {allowLocalJQuote,newJQuoteOperationId} from "../src/lib/jquote-local-config.ts";
import {parseDraftList} from "../src/lib/jquote-draft-list.ts";

test("F06 is inert without explicit opt-in and the exact local test origin",()=>{
 for(const host of ["localhost","127.0.0.1","10.0.2.2","[::1]"])assert.equal(allowLocalJQuote("1","http://"+host+":54321"),true);
 for(const url of ["https://localhost:54321","https://foo.supabase.co","http://localhost.evil.invalid:54321","http://localhost:54320","http://127.0.0.1:54321/else","http://u@127.0.0.1:54321","http://localhost:54321/?key=x"])
  assert.equal(allowLocalJQuote("1",url),false);
 assert.equal(allowLocalJQuote("0","http://localhost:54321"),false);
 assert.equal(allowLocalJQuote("1",undefined),false);
});
test("Idempotency keys are valid distinct v4 UUIDs",()=>{
 const keys=new Set(Array.from({length:64},newJQuoteOperationId));
 assert.equal(keys.size,64);
 for(const k of keys)assert.match(k,/^[\da-f]{8}-[\da-f]{4}-4[\da-f]{3}-[89ab][\da-f]{3}-[\da-f]{12}$/);
});
test("Recovery list is bounded, strict keyset and never returns private drafts inline",()=>{
 const a={id:"a1111111-1111-4111-8111-111111111111",revision:1,updatedAt:"2026-12-15T16:00:00Z",draft:{secret:"not projected"}};
 const b={...a,id:"b1111111-1111-4111-8111-111111111111"};
 assert.deepEqual(parseDraftList([a],null,1),{items:[{id:a.id,revision:1,updatedAt:a.updatedAt}],nextCursor:a.id});
 assert.equal(parseDraftList([b],a.id,2).nextCursor,null);
 for(const records of [[a,a],[b,a],[{...a,revision:0}]])assert.throws(()=>parseDraftList(records,null,20));
 assert.throws(()=>parseDraftList([a],a.id,20));
});
test("Transport keeps credential out of RPC args and disabled paths remain previews",()=>{
 const runtime=readFileSync("src/lib/jquote-runtime.ts","utf8");
 const entry=readFileSync("src/components/JQuoteEntry.tsx","utf8");
 const sheet=readFileSync("src/components/QuoteRequestsWorkspace.tsx","utf8");
 assert.match(runtime,/createScopedRpcClient\(\(\)=>readScopedMessageCredential\(scope\)\)/);
 assert.match(runtime,/jobin_quote_draft_list.*\.retry\(false\)/);
 assert.match(entry,/if\(!hostedJQuoteEnabled\|\|!session\|\|!focused\)return props.preview;/);
 assert.match(sheet,/\(source==="panel"\|\|source==="inbox"\)\?access:undefined/);
});

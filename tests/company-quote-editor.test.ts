import test from "node:test";
import assert from "node:assert/strict";
import {companyQuoteEditorCommand,COMPANY_QUOTE_EDITOR_RPC} from "../src/lib/company-quote-editor-model.ts";
test("company quote editor dispatches only explicit business RPCs",()=>{
 const company="d1111111-1111-4111-8111-111111111111";
 for(const operation of Object.keys(COMPANY_QUOTE_EDITOR_RPC) as (keyof typeof COMPANY_QUOTE_EDITOR_RPC)[]){
  const result=companyQuoteEditorCommand(company,operation,{target:"fixture"});
  assert.ok(result.name.startsWith("jobin_company_quote_"));
  assert.equal(result.args.p_company,company);
 }
 assert.throws(()=>companyQuoteEditorCommand(company,"draftRead",{p_company:"other"}));
 assert.throws(()=>companyQuoteEditorCommand(company,"draftRead",{owner_id:"other"}));
 assert.throws(()=>companyQuoteEditorCommand(company,"personal" as never,{}));
});

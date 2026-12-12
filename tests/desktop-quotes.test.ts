import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
test("Desktop quote preview shares the original editor state and customer price projection",()=>{
 const editor=readFileSync("src/components/ManualQuoteEditor.tsx","utf8"),smart=readFileSync("src/components/SmartQuoteWorkspace.tsx","utf8");
 assert.ok(editor.includes("desktopSplit(mode,contentWidth)"));
 assert.equal(editor.match(/quoteCustomerPreview\(lines,discount,tax,currency\)/g)?.length,1);
 assert.equal(editor.match(/quoteTotals\(lines,discount,tax\)/g)?.length,1);
 assert.ok(editor.includes("!split&&review&&ready&&customer?preview:editor"));
 assert.ok(editor.includes("{split&&<View"));
 assert.ok(editor.includes("customer.lines.map"));
 assert.ok(editor.includes("customer.breakdown&&"));
 assert.ok(editor.includes('title="Enviar presupuesto · En preparación" disabled'));
 assert.ok(smart.includes("<ManualQuoteEditor initialRecipient="));
 assert.doesNotMatch(editor,/requireSupabase|AsyncStorage|fetch\(|sendContactRequest/);
});

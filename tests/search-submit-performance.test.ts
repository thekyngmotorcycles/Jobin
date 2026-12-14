import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

test("Fuzzy search intent runs once on submit behind the unchanged session gate",()=>{
 const screen=readFileSync("src/app/search.tsx","utf8");
 assert.equal([...screen.matchAll(/interpretJobinSearch\(/g)].length,1);
 const submit=screen.slice(screen.indexOf(" async function runSearch"),screen.indexOf(' if(viewMode==="map"'));
 assert.match(submit,/if\(!valid\(\)\|\|mediaMode\)return;[\s\S]*interpretJobinSearch\(nextQuery,jobinSearchCities,catalog.data,specialtyCatalog.data\?\?undefined\)/);
 assert.match(submit,/findProfessionals\(term,city\|\|currentIntent.city,currentIntent.professionCode,specialty\|\|currentIntent.specialty,scope\)/);
});

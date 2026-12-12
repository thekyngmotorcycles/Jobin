import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=(path:string)=>readFileSync(path,"utf8");

test("STARTUP-01 uses the approved two wordmark paths and transform timings",()=>{
 const startup=read("src/components/StartupBoundary.tsx"),wordmark=read("src/components/JobinWordmark.tsx");
 assert.match(startup,/<JobinWordmarkSvg piece="job"\/>/);
 assert.match(startup,/<JobinWordmarkSvg piece="in"\/>/);
 assert.match(wordmark,/piece!=="in"&&<Path d=\{JOBIN_WORDMARK_INK\}/);
 assert.match(wordmark,/piece!=="job"&&<Path d=\{JOBIN_WORDMARK_GOLD\}/);
 assert.match(startup,/translateX:-distance\.value/);
 assert.match(startup,/translateX:distance\.value/);
 assert.match(startup,/duration:700,easing:Easing\.bezier\(\.20,\.75,\.25,1\)/);
 assert.match(startup,/duration:110,easing:Easing\.linear/);
 assert.match(startup,/if\(reducedMotion\)\{distance\.value=0;opacity\.value=1;return;\}/);
});

test("The root startup surface is once per runtime and dismisses by route or recovery",()=>{
 const layout=read("src/app/_layout.tsx"),startup=read("src/components/StartupBoundary.tsx");
 assert.equal(layout.match(/<StartupBoundary>/g)?.length,1);
 assert.match(layout,/<StartupBoundary><IconFontGate><AuthGate>/);
 assert.match(layout,/useFinishStartup\(!!error&&!loaded&&!recovered\)/);
 assert.match(layout,/if\(startupVisible&&!error\)return null/);
 assert.match(read("src/app/security-loading.tsx"),/if\(startupVisible\)return null/);
 assert.match(layout,/useFinishStartup\(failed\|\|\(phase!=="checking"&&!!route&&route!=="security-loading"\)\)/);
 assert.match(startup,/useState\(\(\)=>!startupShown\)/);
 assert.match(startup,/useLayoutEffect\(\(\)=>\{startupShown=true;\},\[\]\)/);
 assert.match(startup,/useLayoutEffect\(\(\)=>\{if\(ready\)finish\?\.\(\);\}/);
 assert.match(startup,/cancelAnimation\(distance\);cancelAnimation\(opacity\)/);
 assert.doesNotMatch(startup,/setTimeout|withDelay|runOnJS|preventAutoHideAsync/);
});

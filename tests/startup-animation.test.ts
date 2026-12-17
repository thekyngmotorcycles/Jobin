import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const read=(path:string)=>readFileSync(path,"utf8");

test("Startup uses the approved paths, proportional travel and original timings",()=>{
 const startup=read("src/components/StartupBoundary.tsx"),wordmark=read("src/components/JobinWordmark.tsx");
 assert.match(startup,/<JobinWordmarkSvg piece="job"\/>/);
 assert.match(startup,/<JobinWordmarkSvg piece="in"\/>/);
 assert.match(wordmark,/piece!=="in"&&<Path d=\{JOBIN_WORDMARK_INK\}/);
 assert.match(wordmark,/piece!=="job"&&<Path d=\{JOBIN_WORDMARK_GOLD\}/);
 assert.match(startup,/const \{width\}=useWindowDimensions\(\)/);
 assert.match(startup,/const logoWidth=Math.min\(width\*0\.48,180\)/);
 assert.match(startup,/width:logoWidth,maxWidth:"100%",aspectRatio:JOBIN_WORDMARK_ASPECT/);
 assert.match(startup,/const travel=logoWidth\*\(112\/240\)/);
 assert.match(startup,/translateX:-travel\*remaining\.value/);
 assert.match(startup,/translateX:travel\*remaining\.value/);
 assert.match(startup,/duration:700,easing:Easing\.bezier\(\.20,\.75,\.25,1\)/);
 assert.match(startup,/duration:110,easing:Easing\.linear/);
 assert.match(startup,/if\(reducedMotion\)\{remaining\.value=0;opacity\.value=1;return;\}/);
});

test("The root startup surface is once per runtime and dismisses by route or recovery",()=>{
 const layout=read("src/app/_layout.tsx"),startup=read("src/components/StartupBoundary.tsx");
 assert.equal(layout.match(/<StartupBoundary>/g)?.length,1);
 assert.match(layout,/<StartupBoundary><IconFontGate><AuthGate>/);
 assert.match(layout,/useFinishStartup\(!!error&&!loaded&&!recovered\)/);
 assert.match(layout,/if\(startupVisible&&!error\)return null/);
 const securityLoading=read("src/app/security-loading.tsx");
 // Hide only the pending-session indicator during startup, never the recovery error.
 assert.match(securityLoading,/if\(!failed&&startupVisible\)return null/);
 assert.match(securityLoading,/\{failed\?<PageState kind="error"[^>]*onAction=\{retry\}\/>:<JobinLoadingIndicator/);
 assert.doesNotMatch(securityLoading,/if\(startupVisible\)return null/);
 assert.match(layout,/useFinishStartup\(failed\|\|\(phase!=="checking"&&!!route&&route!=="security-loading"\)\)/);
 assert.match(startup,/useState\(\(\)=>!startupShown\)/);
 assert.match(startup,/useLayoutEffect\(\(\)=>\{startupShown=true;\},\[\]\)/);
 assert.match(startup,/useLayoutEffect\(\(\)=>\{if\(ready\)finish\?\.\(\);\}/);
 assert.match(startup,/cancelAnimation\(remaining\);cancelAnimation\(opacity\)/);
 assert.doesNotMatch(startup,/setTimeout|withDelay|runOnJS|preventAutoHideAsync/);
});

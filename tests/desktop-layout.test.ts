import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {desktopMode,desktopSplit,desktopDestination,desktopNavigationEligible} from "../src/lib/desktop-layout.ts";
test("Desktop layout uses approved web breakpoints and measured content for details",()=>{
 for(const width of [288,375,767])assert.equal(desktopMode("web",width),"mobile");
 for(const width of [768,1099])assert.equal(desktopMode("web",width),"intermediate");
 assert.equal(desktopMode("web",1100),"desktop");
 for(const platform of ["android","ios"])assert.equal(desktopMode(platform,1600),"mobile");
 assert.equal(desktopSplit("desktop",639),false);
 assert.equal(desktopSplit("desktop",640),true);
 assert.equal(desktopSplit("intermediate",900),false);
});
test("Global selection maps existing destinations, without authorization from paths",()=>{
 assert.deepEqual(["/","/shop","/streams","/message","/panel-module"].map(desktopDestination),["index","shop","videos","inbox","profile"]);
 assert.equal(desktopDestination("/login"),null);
});
test("Desktop shell reuses five existing destinations; context receives verified Panel access",()=>{
 const read=(p:string)=>readFileSync(p,"utf8");
 const shell=read("src/components/DesktopShell.tsx"),sidebar=read("src/components/DesktopPanelSidebar.tsx"),panel=read("src/app/panel-module.tsx"),team=read("src/components/JTeamWorkspace.tsx");
 assert.ok(shell.includes("bottomItems.map"));
 assert.ok(shell.includes('item.id==="videos"?openVideos()'));
 assert.ok(sidebar.includes("panelSections(access)"));
 assert.doesNotMatch(shell+sidebar,/useProfessionalData|loadWorkspace|supabase/);
 assert.ok(panel.indexOf("if(!item||!workspace.scope)")<panel.indexOf("<DesktopPanelSidebar"));
 assert.ok(team.includes("desktopSplit(mode,contentWidth)"));
 assert.ok(team.includes('row.id===memberId&&row.status==="approved"'));
});

test("Only signed-in non-immersive routes receive the persistent desktop navigation",()=>{
 for(const path of ["/","/shop","/streams","/panel","/panel-module","/jadmin","/identity-admin","/credential-review","/safety-review","/message","/company","/settings","/jshop/item/abc","/post/abc","/work-media/abc"])assert.equal(desktopNavigationEligible("signed-in",path,path==="/"?"(tabs)":path.slice(1).split("/")[0]),true);
 for(const path of ["/login","/live","/stream/abc","/story/abc","/jshop/location","/jshop/sale-location","/verify-identity","/settings/cierre-cuenta"])assert.equal(desktopNavigationEligible("signed-in",path,path.slice(1).split("/")[0]),false);
 for(const phase of ["checking","signed-out","onboarding"])assert.equal(desktopNavigationEligible(phase,"/panel","panel"),false);
 assert.equal(desktopNavigationEligible("signed-in","/","index"),false);
 assert.equal(desktopNavigationEligible("signed-in","/",undefined),false);
});
test("One desktop shell owns the signed-in stack; contextual frames do not duplicate global navigation",()=>{
 const read=(p:string)=>readFileSync(p,"utf8");
 const root=read("src/app/_layout.tsx"),tabs=read("src/app/(tabs)/_layout.tsx"),shell=read("src/components/DesktopShell.tsx"),bottom=read("src/components/PersistentBottomTabs.tsx");
 assert.equal(root.match(/<DesktopShell enabled=/g)?.length,1);
 assert.ok(root.includes("desktopNavigationEligible(phase,pathname,route)"));
 assert.ok(root.includes('<Stack.Protected guard={phase==="signed-in"}>'));
 assert.ok(root.includes("<StartupBoundary><IconFontGate><AuthGate>"));
 assert.doesNotMatch(tabs,/<DesktopShell/);
 assert.equal(shell.match(/<DesktopGlobalNavigation/g)?.length,1);
 assert.ok(bottom.includes('if(desktopMode(Platform.OS,width)!=="mobile")return null'));
 for(const path of ["src/app/panel.tsx","src/app/panel-module.tsx"])assert.ok(read(path).includes("<DesktopPanelFrame sidebar="));
});

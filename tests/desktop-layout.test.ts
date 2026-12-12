import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {desktopMode,desktopSplit,desktopDestination} from "../src/lib/desktop-layout.ts";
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

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {companyTeamLinks,teamSummary,teamRows,EXAMPLE_CANDIDATES,assignmentReadiness,confirmExampleAssignment,TEAM_LIVE_UNAVAILABLE,TEAM_LIVE_MEMBER_LABEL,TEAM_LIVE_PERIODS,type TeamLink} from "../src/lib/jteam-workspace.ts";
const row=(id:string,company_id:string,worker_id:string,status:TeamLink["status"]):TeamLink=>({id,company_id,worker_id,status,worker_name:id,requested_at:""});
test("Team summaries only use links belonging to the authorized company",()=>{
 const rows=[row("Ana","A","w1","approved"),row("Luis","A","w2","pending"),row("Sara","A","w3","ended"),row("Other","B","w4","approved"),row("Self","A","A","approved")];
 const owned=companyTeamLinks(rows,"A");
 assert.deepEqual(teamSummary(owned),{members:1,requests:1});
 assert.deepEqual(teamRows(owned,"members","ana").map(x=>x.id),["Ana"]);
 assert.deepEqual(teamRows(owned,"history").map(x=>x.id),["Sara"]);
 assert.deepEqual(companyTeamLinks(rows,""),[]);
});
test("Assignment example requires verified relevant skill and availability",()=>{
 assert.equal(assignmentReadiness(EXAMPLE_CANDIDATES[0]).selectable,true);
 assert.equal(assignmentReadiness(EXAMPLE_CANDIDATES[1]).selectable,false);
 assert.equal(confirmExampleAssignment("example-daniel"),null);
 assert.equal(confirmExampleAssignment("real-id"),null);
 assert.equal(confirmExampleAssignment("example-miguel"),"example-miguel");
});
test("Team stays inside verified company Panel and new modules do not mutate data",()=>{
 const panel=readFileSync("src/app/panel-module.tsx","utf8"),model=readFileSync("src/lib/panel-workspace.ts","utf8"),ui=readFileSync("src/components/JTeamWorkspace.tsx","utf8");
 assert.ok(panel.indexOf("if(!item||!workspace.scope)")<panel.indexOf("<JTeamWorkspace"));
 assert.match(model,/access.company\?\[entry\("team"/);
 assert.match(ui,/await captureMessageScope\(\{owner,session\}\)/);
 assert.match(ui,/await assertMessageScope\(origin\)/);
 assert.match(ui,/companyTeamLinks\(rows,owner\)/);
 assert.match(ui,/router.push\("\/employer-links"\)/);
 assert.doesNotMatch(ui,/professionalMutation|requireSupabase|AsyncStorage|\.insert\(|\.upsert\(|decideEmployer\(|endEmployer\(/);
});

test("TEAM-02 does not confuse unavailable activity with offline or zero",()=>{
 assert.equal(TEAM_LIVE_UNAVAILABLE.status,"unavailable");
 assert.equal(TEAM_LIVE_UNAVAILABLE.activeCount,null);
 assert.equal(TEAM_LIVE_UNAVAILABLE.startedAt,null);
 assert.equal(TEAM_LIVE_UNAVAILABLE.endedAt,null);
 assert.equal(TEAM_LIVE_UNAVAILABLE.durationSeconds,null);
 assert.equal(TEAM_LIVE_UNAVAILABLE.mode,null);
 assert.equal(TEAM_LIVE_UNAVAILABLE.history,null);
 assert.equal(TEAM_LIVE_UNAVAILABLE.totalSeconds,null);
 assert.match(TEAM_LIVE_MEMBER_LABEL,/no disponible/);
 assert.deepEqual(TEAM_LIVE_PERIODS,["day","week","month"]);
});
test("TEAM-02 uses existing verified member list and read-only activity surfaces",()=>{
 const ui=readFileSync("src/components/JTeamWorkspace.tsx","utf8");
 assert.ok(ui.includes('<TeamLiveOverview onOpen={()=>open("live")}/>'));
 assert.ok(ui.includes('description={TEAM_LIVE_MEMBER_LABEL}'));
 assert.ok(ui.includes('<TeamLiveDetail/>'));
 assert.ok(ui.includes('section="members" liveOnly'));
 assert.ok(ui.includes('row.id===memberId&&row.status==="approved"'));
 assert.ok(ui.includes('title="Ver transmisión" disabled'));
 assert.doesNotMatch(ui,/loadMyMedia|loadPublishedMedia|setInterval|\.subscribe\(|\.channel\(|fetch\(/);
});

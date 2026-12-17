import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import test from "node:test";

test("Work media shares the stack page and honest playback state without changing the active viewer",()=>{
 const route=readFileSync("src/app/work-media/[id].tsx","utf8");
 assert.match(route,/<PageFrame kind="management">/);
 assert.match(route,/<PageState kind=\{loading\?"loading":error\?"error":"info"\}/);
 assert.match(route,/maxWidth:405,alignSelf:"center",aspectRatio:9\/16/);
 assert.match(route,/media\?\.kind==="live"&&media\.status==="live"&&media\.playbackUrl/);
 assert.match(route,/<AuthorizedLiveViewer /);
 assert.match(route,/<EmployerReportButton /);
});

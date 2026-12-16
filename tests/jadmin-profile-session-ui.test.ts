import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";

const source=(path:string)=>readFileSync("src/"+path,"utf8");

test("JAdmin and Profile use the exact same overlay, not an inline panel",()=>{
 const profile=source("app/(tabs)/profile.tsx"),admin=source("components/JAdminFrame.tsx");
 assert.match(profile,/<ProfileOptionsDrawer visible={profileToolsOpen}/);
 assert.match(admin,/<ProfileOptionsDrawer visible={menu}/);
 assert.doesNotMatch(admin,/{menu&&<View/);
 const drawer=source("components/ProfileOptionsDrawer.tsx");
 assert.match(drawer,/<Modal visible={visible} transparent animationType="none" onRequestClose={onClose}/);
});

test("Verification navigation uses the shared pill with only authorized destinations",()=>{
 const frame=source("components/JAdminFrame.tsx");
 const selector=frame.slice(frame.indexOf("export function VerificationSelector"),frame.indexOf("export function ReviewPanes"));
 assert.match(selector,/filter\(option=>access\?\.\[option\.id\]\)/);
 assert.match(selector,/<ProfileSegmentedSelector options={options} value={kind}/);
});

test("Profile checks entry access ahead of opening the drawer without using that result for MFA",()=>{
 const profile=source("app/(tabs)/profile.tsx");
 const entry=source("components/JAdminProfileEntry.tsx");
 const guard=source("components/JAdminGuard.tsx");
 assert.match(profile,/const adminEntryAvailable=useJAdminProfileEntry\(readScope\)/);
 assert.match(entry,/readJAdminAccess\({owner,session}\)/);
 assert.match(entry,/data\?\.scope\.owner===owner&&data\.scope\.session===session/);
 assert.match(guard,/useProfessionalData\(readJAdminAccess,false,true\)/);
 assert.match(guard,/access\.expiresAt>Date\.now\(\)/);
 assert.match(guard,/if\(allowed&&access&&!unlocked\)return <Totp/);
});

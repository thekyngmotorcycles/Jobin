import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(path:string)=>readFileSync(path,"utf8");
test("Credential uploads check original scope after reading device bytes and before registering",()=>{
 const api=read("src/lib/professional-api.ts");
 const upload=api.slice(api.indexOf("export async function uploadCredential"),api.indexOf("export async function credentialPreview"));
 assert.ok(upload.includes("captureMessageScope(expectedScope)"));
 assert.match(upload,/await uploadSecuredFile\(scope,"report-evidence",file,"professional-certificates"\)/);
 const storage=read("src/lib/private-attachment-android.ts");
 assert.ok(storage.indexOf("assertEvidenceSession(file as PendingEvidence,scope)")<storage.indexOf(".upload(path,bytes"));
 assert.match(storage,/sessionMarkerKey\(scope.owner,session.access_token\)!==scope.session/);
 assert.doesNotMatch(upload,/arrayBuffer|file\.uri/);
 assert.ok(upload.includes('professionalMutation("jobin_submit_credential",{profession,path},scope)'));
 assert.match(read("src/lib/private-attachment.ts"),/PRIVATE_ATTACHMENT_LIMIT=2\*1024\*1024/);
 assert.ok(!upload.includes("Ruta para reintentar"));
});
test("The credential picker discards old selection after losing the initiating scope",()=>{
 const screen=read("src/app/certificates.tsx");
 assert.ok(screen.includes("selected.scope!==origin"));
 assert.ok(screen.includes("scopeRef.current===origin&&asset"));
 assert.ok(screen.includes("uploadCredential(selected.asset,profession,origin)"));
 assert.ok(screen.includes("scopeRef.current=null;setScope(null);setFile(null)"));
 assert.ok(screen.includes("r.owner_id===scope?.owner"));
});
test("Document review checks originating scope before opening or deciding",()=>{
 const screen=read("src/app/credential-review.tsx");
 const adapter=read("src/lib/jadmin-api.ts");
 const hook=read("src/state/useJAdminReview.ts");
 assert.ok(screen.includes('openReview("credentials")'));
 assert.ok(screen.includes('queue.data?.filter===filter'));
 assert.ok(screen.includes('queue.open(r.document!)'));
 assert.ok(screen.includes('queue.decide(()=>r.decide!'));
 assert.ok(adapter.includes("loadQueue(status,scope)")&&adapter.includes("credentialPreview(path,scope)"));
 assert.ok(hook.includes("resource.scope?.session===auth"));
 assert.ok(hook.includes("useScopedProfessionalAction(resource.reload,scope)"));
 assert.match(hook,/await link\(\);\s*await check\(\);[^;]*;\s*else await Linking.openURL\(url\)/);
 assert.ok(read("src/lib/professional-api.ts").includes("createSignedUrl(path,120)"));
});
test("Contextual reviewer navigation only receives the current unlocked administrative access",()=>{
 const guard=read("src/components/JAdminGuard.tsx");
 assert.match(guard,/data\?\.scope\.session===auth\?data:null/);
 assert.match(guard,/if\(unlocked&&!background\)return <JAdminNavigationAccess.Provider value=\{access\}>/);
 for(const [path,kind] of [["identity-admin","identity"],["credential-review","credentials"],["safety-review","moderation"]]){
  const route=read("src/app/"+path+".tsx");
  assert.ok(route.includes('<JAdminGuard kind="'+kind+'">'));
  assert.ok(route.includes('openReview("'+kind+'")'));
 }
 const screen=read("src/app/credential-review.tsx");
 assert.match(screen,/rows\.find\(row=>row.id===selected\)/);
 assert.ok(screen.indexOf("const detail=r?")<screen.indexOf('label="Motivo documentado de aprobación o rechazo"'));
});

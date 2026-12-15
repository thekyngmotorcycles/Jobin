import { JAdminPending, prepareJAdmin, type JAdminBackend } from "./jadmin-core";
import { assertMessageScope, captureMessageScope, type MessageScope } from "./message-session";
import { credentialPreview, loadQueue, loadWorkspace } from "./professional-api";
import { loadSafety, loadSafetyQueue, moderationPreview, reportEvidencePreview } from "./safety-api";
import { sessionMarkerKey } from "./session-lifetime";
import { requireSupabase } from "./supabase";

// Identity is used by identity-admin but absent from the generated Database.
// Keep the four ungenerated RPC signatures local to this adapter.
type IdentityRead = Parameters<JAdminBackend["identity"]>[0];
type IdentityRpc = (name:IdentityRead | "identity_review_decide", args?:Record<string, unknown>) =>
  ReturnType<ReturnType<typeof requireSupabase>["rpc"]>;

function result<T>({data,error}:{data:T;error:{code:string;message:string}|null}) {
  if (error?.code==="PGRST202" || error?.code==="42883") {
    throw new JAdminPending("Operación administrativa pendiente de habilitación.");
  }
  if (error) throw Error(error.message);
  return data;
}

/** Call only from the future authorized host. Never construct during app startup. */
export async function openJAdmin(expected?:MessageScope) {
  const scope = await captureMessageScope(expected);
  const db = requireSupabase();
  const check = ()=>assertMessageScope(scope);
  const identityRpc = db.rpc.bind(db) as unknown as IdentityRpc;

  // Bind the request to the checked login even if the singleton switches accounts
  // between the final check and fetch. A refreshed token for the same session is valid.
  async function authorization() {
    const {data:{session},error} = await db.auth.getSession();
    if (error || !session || session.user.id!==scope.owner ||
        sessionMarkerKey(scope.owner,session.access_token)!==scope.session) throw Error("La sesión cambió.");
    await check();
    return "Bearer "+session.access_token;
  }

  const backend:JAdminBackend = {
    owner:scope.owner, check,
    reviewer:async()=> (await loadWorkspace(scope))?.reviewer===true,
    safety:()=>loadSafety(scope),
    credentials:status=>loadQueue(status,scope),
    queue:()=>loadSafetyQueue(scope),
    reports:async()=>{
      const header = await authorization();
      const response = await db.from("reports").select("id,subject_id,video_id,reason,created_at,reporter_id")
        .eq("status","open").neq("reporter_id",scope.owner).order("created_at").limit(100)
        .setHeader("Authorization",header).retry(false);
      const rows = result(response);
      if (!rows) throw Error("No se pudo consultar la lista de denuncias.");
      return rows;
    },
    identity:async name=>{
      const header = await authorization();
      return result(await identityRpc(name).setHeader("Authorization",header).retry(false));
    },
    decide:async(...[name,args])=>{
      const header = await authorization();
      const request = name==="identity_review_decide" ? identityRpc(name,args) : db.rpc(name,args);
      return result(await request.setHeader("Authorization",header).retry(false));
    },
    document:async path=>{
      const {data,error} = await db.storage.from("identity-documents").createSignedUrl(path,60);
      if (error || !data.signedUrl) throw Error("No se pudo abrir el documento privado.");
      return data.signedUrl;
    },
    certificate:path=>credentialPreview(path,scope),
    evidence:path=>reportEvidencePreview(path,scope),
    media:process.env.EXPO_PUBLIC_SAFETY_API_URL ? id=>moderationPreview(id,scope) : null,
  };
  return prepareJAdmin(backend);
}

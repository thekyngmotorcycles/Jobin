import type { Database } from "./database.types.ts";
import type { CredentialRequest } from "./professional-types.ts";
import type { SafetyQueue, SafetyStatus } from "./safety-api.ts";

type Public = Database["public"];
type Decision = "jobin_decide_credential" | "jobin_review_employer_report" |
  "jobin_review_safety_appeal" | "jobin_confirm_held_media" | "jobin_clear_held_media";
type DecisionArgs = { [K in Decision]: Public["Functions"][K]["Args"] } & {
  identity_review_decide: {p_request:string; p_approve:boolean; p_notes:string|null};
};
type IdentityRead = "is_identity_reviewer" | "identity_review_queue" | "identity_review_history";
type Report = Pick<Public["Tables"]["reports"]["Row"],
  "id" | "subject_id" | "video_id" | "reason" | "created_at" | "reporter_id">;
export type Review = "identity" | "credentials" | "moderation";
export type Category = "nudity" | "sexual_content" | "minors" | "blood" | "violence";
type Module = "verification" | "moderation";
type Permission = "granted" | "denied" | "pending" | "error";
type Access = {status:"ready"; modules:readonly Module[]} | {status:"denied" | "error"};

/** Implementations are bound to one verified session. Never accept a role or owner from the view. */
export interface JAdminBackend {
  owner: string;
  check(): Promise<void>;
  identity(name:IdentityRead): Promise<unknown>;
  count(metric:"alerts"|"pending"): Promise<number|null>;
  reviewer(): Promise<boolean>;
  safety(): Promise<Pick<SafetyStatus,"moderator"|"accountBlocked"|"providersReady"> | null>;
  credentials(status:CredentialRequest["status"]): Promise<CredentialRequest[]>;
  queue(): Promise<SafetyQueue>;
  reports(): Promise<Report[]>;
  decide(...call:{[K in keyof DecisionArgs]:[name:K, args:DecisionArgs[K]]}[keyof DecisionArgs]): Promise<unknown>;
  document(path:string): Promise<string>;
  certificate(path:string): Promise<string>;
  evidence(path:string): Promise<string>;
  media: ((id:string)=>Promise<string>) | null;
}

export class JAdminPending extends Error {}

function reason(value:string, min:number) {
  const text = value.trim();
  if (text.length < min || text.length > 2000) throw Error("Revisa la longitud del motivo.");
  return text;
}

function rows(value:unknown): Record<string, unknown>[] {
  if (!Array.isArray(value) || value.some(item=>!item || typeof item!=="object")) {
    throw Error("Respuesta de identidad inválida.");
  }
  return value;
}

function field(value:unknown) {
  if (typeof value!=="string" || !value.trim()) throw Error("Faltan datos del expediente.");
  return value;
}

const optional = (value:unknown) => value == null ? null : field(value);
const activeModerator = (status:Awaited<ReturnType<JAdminBackend["safety"]>>) =>
  status?.moderator === true && status.accountBlocked === false;

async function permission(read:()=>Promise<boolean>): Promise<Permission> {
  try {
    return (await read()) === true ? "granted" : "denied";
  } catch (error) {
    return error instanceof JAdminPending ? "pending" : "error";
  }
}

export async function prepareJAdmin(api:JAdminBackend, only?:Review) {
  const {owner, check} = api;
  await check();
  let providersReady = false;
  const [identity, credentials, moderation] = await Promise.all([
    only && only!=="identity" ? "denied" : permission(async()=>await api.identity("is_identity_reviewer") === true),
    only && only!=="credentials" ? "denied" : permission(api.reviewer),
    only && only!=="moderation" ? "denied" : permission(async()=>{
      const status = await api.safety();
      providersReady = status?.providersReady===true;
      return activeModerator(status);
    }),
  ]);
  await check();
  const permissions = {identity, credentials, moderation, owner:"pending"} as const;
  const modules:Module[] = [];
  if (identity==="granted" || credentials==="granted") modules.push("verification");
  if (moderation==="granted") modules.push("moderation");
  const access:Access = modules.length ? {status:"ready",modules:Object.freeze(modules)} :
    {status:[identity,credentials,moderation].some(state=>state==="error" || state==="pending") ? "error" : "denied"};

  // Check again even on failure. Never deliver a previous account's result or error.
  async function run<T>(operation:()=>Promise<T>) {
    await check();
    try { return await operation(); }
    finally { await check(); }
  }

  // Capture identifiers and paths from the authorized queue, never from form input.
  function preview(path:unknown, subject:string, sign:(path:string)=>Promise<string>) {
    if (typeof path!=="string" || !path.startsWith(subject+"/") || path.includes("/deleted/") ||
        /[%?#\\]/.test(path) || path.split("/").some(part=>!part || part==="." || part==="..")) return null;
    return ()=>run(()=>sign(path));
  }
  function media(id:string) {
    const open = api.media;
    return open ? ()=>run(()=>open(id)) : null;
  }

  const identities = identity==="granted" ? {
    queue:()=>run(async()=>rows(await api.identity("identity_review_queue")).map(row=>{
      const id = field(row.id), user = field(row.user_id), status = field(row.status);
      const flags = row.validation_flags;
      return {
        id, user, status, name:field(row.legal_name), country:field(row.country_code),
        documentType:field(row.document_type), expires:optional(row.document_expires_on),
        submitted:field(row.submitted_at), reviewed:optional(row.reviewed_at), notes:optional(row.reviewer_notes),
        flags:flags && typeof flags==="object" ? Object.keys(flags).filter(k=>Reflect.get(flags,k)===true) : [],
        removed:typeof row.front_path==="string" && row.front_path.includes("/deleted/"),
        front:preview(row.front_path,user,api.document), back:preview(row.back_path,user,api.document),
        decide:status==="pending" && user!==owner ? (approve:boolean, notes="")=>run(async()=>{
          const result = await api.decide("identity_review_decide",{
            p_request:id, p_approve:approve, p_notes:reason(notes,approve ? 0 : 8) || null,
          });
          if (result!==true) throw Error("No se confirmó la decisión de identidad. Recarga la cola.");
        }) : null,
      };
    })),
    history:()=>run(async()=>rows(await api.identity("identity_review_history")).map(row=>({
      request:field(row.request_id), reviewer:field(row.reviewer_id), decision:field(row.decision),
      at:field(row.decided_at), notes:optional(row.notes),
    }))),
  } : null;

  const qualifications = credentials==="granted" ? {
    queue:(status:CredentialRequest["status"]="pending")=>run(async()=>
      (await api.credentials(status)).filter(row=>row.status===status).map(row=>{
        const {id,owner_id,owner:name,profession_code,label,request_kind,created_at,storage_path} = row;
        return {
          id,owner_id,name,profession_code,label,request_kind,created_at,status,reason:row.reason,
          document:preview(storage_path,owner_id,api.certificate),
          decide:status==="pending" && owner_id!==owner ? (approve:boolean, notes:string)=>run(async()=>{
            await api.decide("jobin_decide_credential",{request:id, approve, reason:reason(notes,5)});
          }) : null,
        };
      })),
  } : null;

  const safety = moderation==="granted" ? {
    providersReady,
    mediaPreview:api.media ? "configured" as const : "pending" as const,
    // reports_own also permits the reporter to read. Require active moderation here as well.
    reports:()=>run(async()=>{
      if (!activeModerator(await api.safety())) throw Error("Moderación no autorizada.");
      await check();
      return (await api.reports()).filter(r=>r.reporter_id!==owner && r.subject_id!==owner)
        .map(({id,subject_id,video_id,reason,created_at})=>({id,subject_id,video_id,reason,created_at}));
    }),
    queue:()=>run(async()=>{
      const {held,reports,appeals} = await api.queue();
      return {
        held:held.filter(m=>m.creator_id!==owner).map(({id,title,kind})=>({
          id,title,kind, preview:media(id),
          confirm:(category:Category, notes:string)=>run(async()=>{
            await api.decide("jobin_confirm_held_media",{media:id,category,reason:reason(notes,10)});
          }),
          clear:(reviewedAll:boolean, notes:string)=>run(async()=>{
            if (reviewedAll!==true) throw Error("Completa la revisión de las cinco categorías.");
            await api.decide("jobin_clear_held_media",{media:id,reviewed_all:reviewedAll,reason:reason(notes,10)});
          }),
        })),
        reports:reports.filter(r=>r.company_id!==owner && r.accused_id!==owner && r.work_media_id)
          .map(({id,company_id,description,evidence_path,work_media_id})=>({
            id,description, evidence:preview(evidence_path,company_id,api.evidence), preview:media(work_media_id),
            decide:(uphold:boolean, notes:string, incidentTime?:Date)=>run(async()=>{
              await api.decide("jobin_review_employer_report",{
                report:id,uphold,reason:reason(notes,10),
                ...(uphold && incidentTime ? {incident_time:incidentTime.toISOString()} : {}),
              });
            }),
          })),
        appeals:appeals.filter(a=>a.user_id!==owner && a.status==="pending")
          .map(({id,incident_id,reason:appealReason})=>({
            id,incident_id,reason:appealReason,
            decide:(accept:boolean, notes:string)=>run(async()=>{
              await api.decide("jobin_review_safety_appeal",{appeal:id,accept,reason:reason(notes,10)});
            }),
          })),
      };
    }),
  } : null;

  // Counts are requested only on the dashboard, never on profile or from capped queues.
  async function summary() {
    async function exact(metric:"alerts"|"pending") {
      try {
        const value = await api.count(metric);
        return value!==null && Number.isSafeInteger(value) && value>=0 ? value : null;
      } catch { return null; }
    }
    return run(async()=>{
      const [alerts,pending] = await Promise.all([
        safety ? exact("alerts") : null,
        qualifications ? exact("pending") : null,
      ]);
      return {alerts,pending};
    });
  }

  function mobile(handlers:Partial<Record<Module,()=>void>>, onError:(error:unknown)=>void) {
    const actions:Partial<Record<Module,()=>void>> = {};
    for (const moduleId of modules) {
      const open = handlers[moduleId];
      if (open) actions[moduleId] = ()=>{ void check().then(open).catch(onError); };
    }
    return {access,summary:{alerts:null,pending:null},actions};
  }
  return {permissions,summary,identity:identities,credentials:qualifications,moderation:safety,mobile};
}

export type JAdmin = Awaited<ReturnType<typeof prepareJAdmin>>;

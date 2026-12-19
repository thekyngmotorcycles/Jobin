import type {MessageScope} from "./session-continuity.ts";
export type WorkspaceRole="owner"|"admin"|"supervisor"|"sales"|"member";
export type WorkspaceKind="business"|"collaboration";
export type WorkspaceMembership={id:string;name:string;kind:WorkspaceKind;role:WorkspaceRole;state:"active"|"invited";revision:number};
export type WorkspaceContext={identity:Readonly<MessageScope>;space:{kind:"personal"}|{kind:"legacy-company"}|{kind:"shared";id:string}};
export type WorkspacePermission="workspace.read"|"members.manage"|"teams.manage"|"projects.manage"|"assignments.manage"|"commercial.manage"|"employment.manage"|"documents.manage"|"content.publish"|"jshop.manage"|"assigned.read";
const roles:readonly WorkspaceRole[]=["owner","admin","supervisor","sales","member"];
const uuid=(v:unknown):v is string=>typeof v==="string"&&/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v)&&v!=="00000000-0000-0000-0000-000000000000";
const obj=(v:unknown):v is Record<string,unknown>=>v!==null&&typeof v==="object"&&!Array.isArray(v);
export function parseWorkspaceMembership(v:unknown):WorkspaceMembership|null{
 if(!obj(v)||!uuid(v.id)||typeof v.name!=="string"||!v.name.trim()||v.name.length>120||(v.kind!=="business"&&v.kind!=="collaboration")||
 !roles.includes(v.role as WorkspaceRole)||(v.state!=="active"&&v.state!=="invited")||typeof v.revision!=="number"||!Number.isSafeInteger(v.revision)||v.revision<1||
 (v.role==="owner"&&v.state!=="active"))return null;
 return {id:v.id,name:v.name,kind:v.kind,role:v.role as WorkspaceRole,state:v.state,revision:v.revision};
}
/** Presentation only. Server must call private.jobin_workspace_require on every operation.
 * A context is not a credential, and membership does not authorize unrelated rows. */
export function workspaceMayShow(m:WorkspaceMembership,p:WorkspacePermission){
 if(m.state!=="active")return false;
 switch(p){
 case "workspace.read":case "assigned.read":return true;
 case "members.manage":return m.role==="owner";
 case "teams.manage":case "projects.manage":case "assignments.manage":return m.role==="owner"||m.role==="admin"||m.role==="supervisor";
 case "content.publish":case "documents.manage":case "employment.manage":return m.kind==="business"&&(m.role==="owner"||m.role==="admin");
 case "jshop.manage":return m.kind==="business"&&(m.role==="owner"||m.role==="admin"||m.role==="sales");
 case "commercial.manage":return m.role==="owner"||m.role==="admin"||m.role==="sales";
 default:return false;
 }
}
export function sharedWorkspaceContext(identity:Readonly<MessageScope>,membership:WorkspaceMembership):WorkspaceContext|null{
 if(!identity.owner||!identity.session||!parseWorkspaceMembership(membership)||membership.state!=="active")return null;
 return {identity:Object.freeze({...identity}),space:{kind:"shared",id:membership.id}};
}
export function sameWorkspaceContext(a:WorkspaceContext,b:WorkspaceContext){
 return a.identity.owner===b.identity.owner&&a.identity.session===b.identity.session&&a.space.kind===b.space.kind&&
 (a.space.kind!=="shared"||(b.space.kind==="shared"&&a.space.id===b.space.id));
}

import {parseWorkspaceMembership,workspaceMayShow,sameWorkspaceContext,type WorkspaceContext,type WorkspaceMembership,type WorkspacePermission} from "./workspace-context.ts";
import type {PanelModuleId} from "./panel-workspace.ts";
export type ConfirmedPanel={actorId:string;kind:"personal"|"legacy-company"|"shared";spaceId:string|null;name:string;accountType:"personal"|"company";membership:WorkspaceMembership|null;reviewer:boolean};
export function parseConfirmedPanel(value:unknown,context:WorkspaceContext):ConfirmedPanel|null{
 if(!value||typeof value!=="object")return null;
 const v=value as ConfirmedPanel;
 if(v.actorId!==context.identity.owner||v.kind!==context.space.kind||typeof v.name!=="string"||!v.name.trim()||
 (v.accountType!=="personal"&&v.accountType!=="company")||typeof v.reviewer!=="boolean")return null;
 if(context.space.kind==="shared"){
 const m=parseWorkspaceMembership(v.membership);
 if(!m||m.state!=="active"||m.id!==context.space.id||v.spaceId!==m.id||v.reviewer)return null;
 return {...v,membership:m};
 }
 return v.spaceId===null&&v.membership===null&&(v.kind!=="legacy-company"||v.accountType==="company")?v:null;
}
/** Reuse the existing Panel module identifiers. Never open a legacy route
 * with a selected company ID until that module supports scoped transport. */
const companyPermissions:Partial<Record<PanelModuleId,WorkspacePermission>>={
 company:"workspace.read",team:"assigned.read",quotes:"commercial.manage",clients:"commercial.manage",assistant:"commercial.manage",
 content:"content.publish",highlights:"content.publish",drafts:"content.publish",statistics:"content.publish"
};
export function sharedPanelModules(panel:ConfirmedPanel):{id:PanelModuleId;ready:false}[]{
 if(panel.kind!=="shared"||!panel.membership)return [];
 const m=panel.membership;
 return (Object.entries(companyPermissions) as [PanelModuleId,WorkspacePermission][]).filter(([id,p])=>(id!=="company"||m.kind==="business")&&workspaceMayShow(m,p)).map(([id])=>({id,ready:false}));
}
export function panelResponseStillCurrent(request:WorkspaceContext,current:WorkspaceContext){
 return sameWorkspaceContext(request,current);
}

import {useCallback} from "react";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {SettingsDrawerSection} from "./SettingsDrawerSurface";
import {openJAdmin} from "../lib/jadmin-api";
import type {MessageScope} from "../lib/message-session";
import {useProfessionalData} from "../state/useProfessionalData";

/** Mounted only while the owner's menu is open. No queue or global polling. */
export function JAdminProfileEntry({scope,onOpen}:{scope:MessageScope;onOpen:()=>void}){
 const load=useCallback(()=>openJAdmin(scope),[scope.owner,scope.session]); 
 const resource=useProfessionalData(load,false,true);
 const allowed=!resource.loading&&!resource.error&&resource.scope?.owner===scope.owner&&resource.scope?.session===scope.session&&resource.data?.mobile({},()=>{}).access.status==="ready";
 if(!allowed)return null;
 return <SettingsDrawerSection title="Administración"><SettingsMenuRow title="Administración de Jobin" icon="shield-checkmark-outline" onPress={onOpen}/></SettingsDrawerSection>;
}

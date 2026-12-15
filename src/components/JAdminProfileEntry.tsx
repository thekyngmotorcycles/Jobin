import {useCallback} from "react";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {SettingsDrawerSection} from "./SettingsDrawerSurface";
import {eligible,readJAdminAccess} from "../lib/jadmin-mfa";
import type {MessageScope} from "../lib/message-session";
import {useProfessionalData} from "../state/useProfessionalData";

/** Mounted only while the owner's menu is open. No queue or global polling. */
export function JAdminProfileEntry({scope,onOpen}:{scope:MessageScope;onOpen:()=>void}){
 const load=useCallback(()=>readJAdminAccess(scope),[scope]);
 const resource=useProfessionalData(load,false,true);
 const allowed=!resource.loading&&!resource.error&&resource.scope?.owner===scope.owner&&resource.scope?.session===scope.session&&resource.data&&eligible(resource.data);
 if(!allowed)return null;
 return <SettingsDrawerSection title="Administración"><SettingsMenuRow title="Administración de Jobin" icon="shield-checkmark-outline" onPress={onOpen}/></SettingsDrawerSection>;
}

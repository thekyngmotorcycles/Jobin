import {useCallback} from "react";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {SettingsDrawerSection} from "./SettingsDrawerSurface";
import {eligible,readJAdminAccess} from "../lib/jadmin-mfa";
import type {MessageScope} from "../lib/message-session";
import {useProfessionalData} from "../state/useProfessionalData";

/** Begin the server preflight on Profile focus, without waiting for the drawer
 * or the JCard workspace. This result only controls the entry's visibility. */
export function useJAdminProfileEntry(scope:MessageScope|null){
 const owner=scope?.owner,session=scope?.session;
 const load=useCallback(()=>{
  if(!owner||!session)throw Error("No hay una sesión válida.");
  return readJAdminAccess({owner,session});
 },[owner,session]);
 const {loading,error,data}=useProfessionalData(load,false,true,!!owner&&!!session);
 return !!(owner&&session&&!loading&&!error&&data?.scope.owner===owner&&data.scope.session===session&&eligible(data));
}

export function JAdminProfileEntry({onOpen}:{onOpen:()=>void}){
 return <SettingsDrawerSection title="Administración"><SettingsMenuRow title="Administración de Jobin" icon="shield-checkmark-outline" onPress={onOpen}/></SettingsDrawerSection>;
}

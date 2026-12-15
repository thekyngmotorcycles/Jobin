import {Redirect,router,Stack,useLocalSearchParams,type Href} from "expo-router";
import {useMemo} from "react";
import {LEGACY_SETTINGS_GROUPS,legacySettingsRoute} from "../../lib/jobin-settings-catalog";
import {PageFrame,PageState} from "../../components/ui";
export default function JobinSettings(){
 const {item}=useLocalSearchParams<{item:string}>();
 const found=useMemo(()=>LEGACY_SETTINGS_GROUPS.flatMap(group=>group.items).find(entry=>entry.id===item),[item]);
 if(item==="recuperar-acceso")return <><Stack.Screen options={{title:"Recuperar acceso"}}/><PageFrame kind="settings">
  <PageState kind="info" title="Recuperar acceso" message="Si no puedes iniciar sesión, elige «¿Olvidaste tu contraseña?» al entrar a Jobin. Si todavía tienes acceso a tu cuenta, puedes cambiar la contraseña sin cerrar sesión." actionLabel="Cambiar contraseña" onAction={()=>router.push("/change-password")}/>
 </PageFrame></>;
 const destination=legacySettingsRoute(item);
 if(destination)return <Redirect href={destination as Href}/>;
 return <><Stack.Screen options={{title:found?.title??"Configuración"}}/>
  <PageFrame kind="settings">
   <PageState kind="info" title="Próximamente" message="Esta función todavía no está disponible. No modifica datos de tu cuenta." actionLabel="Volver a Configuración" onAction={()=>router.replace("/menu/configuracion")}/>
  </PageFrame>
 </>;
}

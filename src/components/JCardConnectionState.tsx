import {Text,View} from "react-native";
import {Button,useUi} from "./ui";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {JobinLoadingGears} from "./JobinLoadingGears";
import {JCardLoadingSkeleton} from "./JCardLoadingSkeleton";
import {ProfessionalStatus} from "./ProfessionalStatus";
import {NAVIGATION_ROW_HEIGHT} from "../theme/navigation";

/** A failed request is not necessarily an offline phone; avoid false claims. */
export function isJCardConnectivityError(message:string){
 return /network|failed to fetch|fetch failed|offline|internet|connection|timed?\s*out|timeout|network request failed/i.test(message);
}

export function JCardOfflineNotice({retry,cached=false}:{retry:()=>void;cached?:boolean}){
 const {s}=useUi();
 return <View accessibilityRole="alert" style={[s.panel,{width:"100%",maxWidth:720,alignSelf:"center",alignItems:"center"}]}>
  <JobinLoadingGears mode="offline" size={36}/>
  <Text accessibilityRole="header" style={[s.h3,{textAlign:"center"}]}>
   {cached?"Mostrando la última JCard guardada":"No se pudo conectar con Jobeen"}
  </Text>
  <Text style={[s.muted,{textAlign:"center"}]}>
   {cached?"No pudimos actualizar tus datos. Comprueba la conexión.":"Revisa tu conexión a internet e inténtalo de nuevo."}
  </Text>
  <Button title="Reintentar" secondary label="Reintentar carga de JCard" onPress={retry}/>
 </View>;
}

export function JCardLoadState({loading,error,retry,profileInset}:{loading:boolean;error:string;retry:()=>void;profileInset:number}){
 const {top}=useSafeAreaInsets();
 if(loading)return <JCardLoadingSkeleton profileInset={profileInset}/>;
 return <View style={{paddingHorizontal:profileInset,paddingTop:top+NAVIGATION_ROW_HEIGHT+12}}>
  {error&&isJCardConnectivityError(error)?<JCardOfflineNotice retry={retry}/>:<ProfessionalStatus loading={false} error={error} retry={retry}/>}
 </View>;
}

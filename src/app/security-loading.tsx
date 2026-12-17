import {View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useAuthRecovery} from "../components/AuthGate";
import {useStartupVisible} from "../components/StartupBoundary";
import {JobinLoadingIndicator} from "../components/JobinLoadingGears";
import {PageState,useUi} from "../components/ui";
export default function SecurityLoading(){
 const {failed,retry}=useAuthRecovery();
 const startupVisible=useStartupVisible();
 const {s}=useUi();
 if(!failed&&startupVisible)return null;
 return <SafeAreaView style={[s.screen,{justifyContent:"center",paddingHorizontal:16}]}>
  <View style={{width:"100%",maxWidth:480,alignSelf:"center"}}>
   {failed?<PageState kind="error" message="No se pudo verificar tu sesión. Vuelve a intentarlo." actionLabel="Reintentar" onAction={retry}/>:<JobinLoadingIndicator size={28} label="Verificando sesión"/>}
  </View>
 </SafeAreaView>;
}

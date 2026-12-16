import {router} from "expo-router";
import {ScrollView,Text,View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {JAdminGuard} from "../components/JAdminGuard";
import {JAdminFrame,ReviewRow,reviewPath} from "../components/JAdminFrame";
import {PageState,useUi} from "../components/ui";
import {useAuthSessionKey} from "../components/AuthGate";
import {openJAdmin} from "../lib/jadmin-api";
import {displayJAdminCount} from "../lib/jadmin-mobile";
import {useProfessionalData} from "../state/useProfessionalData";

async function dashboard(){
 const admin=await openJAdmin();
 return {admin,summary:await admin.summary()};
}

export default function JAdminScreen(){
 return <JAdminGuard><Dashboard/></JAdminGuard>;
}

function Dashboard(){
 const {s,colors}=useUi(), auth=useAuthSessionKey();
 const resource=useProfessionalData(dashboard,false,true);
 const data=resource.scope?.session===auth&&!resource.error&&!resource.loading?resource.data:null;
 const verify=data?.admin.permissions.identity==="granted"?"identity":data?.admin.permissions.credentials==="granted"?"credentials":null;
 const moderate=data?.admin.permissions.moderation==="granted";
 return <JAdminFrame title="JAdmin" refresh={{title:"Actualizar resumen",disabled:resource.loading,onPress:resource.reload}}>
  <ScrollView contentContainerStyle={{padding:12,gap:12,width:"100%",maxWidth:820,alignSelf:"center"}}>
   {!data?<PageState kind={resource.error?"error":resource.loading?"loading":"empty"}
    message={resource.error?"No se pudo comprobar el acceso.":resource.loading?"Comprobando permisos…":"No hay módulos autorizados disponibles."}
    actionLabel={resource.error?"Reintentar":undefined} onAction={resource.error?resource.reload:undefined}/>:<>
    <View style={{flexDirection:"row",gap:8}}>
     {([{key:"alerts",title:"Alertas",icon:"flag-outline"},{key:"pending",title:"Pendientes",icon:"time-outline"}] as const).map(tile=><View key={tile.key} style={[s.panel,{flex:1,minWidth:0}]}>
      <Ionicons name={tile.icon} size={20} color={colors.ink}/>
      <Text accessibilityLabel={tile.title+" "+displayJAdminCount(data.summary[tile.key])} style={s.muted}>{tile.title}</Text>
      <Text style={s.h3}>{displayJAdminCount(data.summary[tile.key])}</Text>
     </View>)}
    </View>
    <Text style={s.muted}>Administración</Text>
    {!!verify&&<ReviewRow title="Verificaciones" icon="shield-checkmark-outline" description={data.admin.permissions.identity==="granted"&&data.admin.permissions.credentials==="granted"?"Identidad · Acreditaciones":verify==="identity"?"Identidad":"Acreditaciones"}
     selected={false} onPress={()=>router.push(reviewPath[verify])}/>}
    {moderate&&<ReviewRow title="Moderación" icon="flag-outline" description="Denuncias · Apelaciones" selected={false} onPress={()=>router.push(reviewPath.moderation)}/>}
    {!verify&&!moderate&&<PageState kind="empty" message="No hay módulos autorizados disponibles."/>}
   </>}
  </ScrollView>
 </JAdminFrame>;
}

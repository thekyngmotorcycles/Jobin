import type {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {Text,View} from "react-native";
import {PageFrame,useUi} from "../../components/ui";
import {SettingsMenuRow} from "../../components/SettingsMenuRow";
import {JOBEEN_TYPE} from "../../theme/typography";

type Item={label:string;detail:string;icon:React.ComponentProps<typeof Ionicons>["name"];route:string};
export default function AccountSecurity(){
 const {s}=useUi();
 const groups:{title:string;description:string;items:Item[]}[]=[
  {title:"Información de tu cuenta",description:"Mantén tus datos y tu perfil actualizados.",items:[
   {label:"Información personal",detail:"Nombre, correo electrónico y teléfono.",icon:"person-outline",route:"/settings/datos-personales"},
   {label:"Tipo de cuenta",detail:"Personal, empresa o ambas.",icon:"people-outline",route:"/settings/tipo-cuenta"},
   {label:"Editar JCard",detail:"",icon:"id-card-outline",route:"/professional"}]},
  {title:"Acceso y protección",description:"Opciones para mantener tu cuenta segura.",items:[
   {label:"Cambiar contraseña",detail:"Actualiza tu contraseña de acceso.",icon:"key-outline",route:"/change-password"},
   {label:"Verificar identidad",detail:"Envía tu documento de identidad para revisión privada.",icon:"id-card-outline",route:"/verify-identity"},
   {label:"Recuperar acceso",detail:"Opciones de recuperación de tu cuenta.",icon:"refresh-outline",route:"/settings/recuperar-acceso"}]},
  {title:"Administrar cuenta",description:"Acciones importantes sobre tu cuenta.",items:[
   {label:"Desactivar o eliminar cuenta",detail:"Consulta las opciones de cierre de cuenta.",icon:"alert-circle-outline",route:"/settings/cierre-cuenta"}]},
 ];
 return <PageFrame kind="settings" bottomPadding={48}>
  {groups.map(group=><View key={group.title} style={{gap:8}}>
   <Text accessibilityRole="header" style={[s.h3,{fontSize:JOBEEN_TYPE.sectionTitle,fontWeight:"800"}]}>{group.title}</Text>
   <View style={{gap:2}}>{group.items.map(item=><SettingsMenuRow key={item.label} icon={item.icon} title={item.label}
    onPress={()=>router.push(item.route as never)}/>)}</View>
  </View>)}
 </PageFrame>;
}

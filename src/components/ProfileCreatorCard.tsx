import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {Pressable,Text,View} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {JobeenFlashIcon} from "./JobeenFlashIcon";
export function ProfileCreatorCard({kind,activeLive=false}:{kind:"live"|"flash";activeLive?:boolean}){
 const {theme}=useTheme(),t=jobeenTokens(theme),{type,lineHeight}=useRoyalHiveTypography();
 const live=kind==="live";
 const open=()=>live?(activeLive?router.push({pathname:"/live",params:{view:"studio"}}):router.push("/live")):router.push({pathname:"/create",params:{mode:"flash"}});
 return <View style={{borderRadius:20,overflow:"hidden",borderWidth:1,borderColor:t.line,padding:16,gap:12,backgroundColor:t.surface}}>
  <LinearGradient colors={[t.cream,t.surface]} style={{position:"absolute",top:0,bottom:0,left:0,right:0}}/>
  <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
   <View style={{flex:1,minWidth:0,gap:6}}>
    <Text accessibilityRole="header" style={{fontSize:type.sectionTitle,lineHeight:lineHeight.sectionTitle,fontWeight:"700",color:t.ink}}>{live?(activeLive?"Tu transmisión en vivo":"Empieza una transmisión en vivo"):"Crea un Flash"}</Text>
    <Text style={{fontSize:type.body,lineHeight:lineHeight.body,color:t.ink2}}>{live?"Muestra tu trabajo, conecta con tu audiencia y responde en tiempo real.":"Comparte trabajos, avances y productos en formato rápido y vertical."}</Text>
   </View>
   <View pointerEvents="none" accessible={false} style={{width:66,height:80,borderRadius:14,backgroundColor:t.surface,borderWidth:1,borderColor:t.line,alignItems:"center",justifyContent:"center"}}>
    {live?<Ionicons name="radio-outline" size={38} color={t.ink}/>:<JobeenFlashIcon size={34}/>}
   </View>
  </View>
  <Pressable accessibilityRole="button" onPress={open} style={{minHeight:48,borderRadius:14,backgroundColor:t.yellow,alignItems:"center",justifyContent:"center",paddingHorizontal:10,paddingVertical:10}}>
   <Text style={{color:t.onYellow,fontWeight:"700",fontSize:type.action,lineHeight:lineHeight.action}}>{live?(activeLive?"Volver al Live":"Iniciar en vivo"):"Crear Flash"}</Text>
  </Pressable>
  {live?<><Pressable accessibilityRole="button" onPress={()=>router.push("/live")} style={{minHeight:48,alignItems:"center",justifyContent:"center"}}><Text style={{color:t.ink,fontWeight:"600",fontSize:type.action}}>Preparar transmisión</Text></Pressable><Text style={{color:t.ink2,fontSize:type.body,lineHeight:lineHeight.body}}>Los highlights automáticos están en preparación. Las transmisiones requieren disponibilidad y supervisión.</Text></>:<Text style={{color:t.ink2,fontSize:type.body,lineHeight:lineHeight.body}}>Tus flashes publicados podrán aparecer en tu perfil y en Videos según su visibilidad.</Text>}
 </View>;
}

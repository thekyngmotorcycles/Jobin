import { Ionicons } from "@expo/vector-icons";
import { ActivityIndicator, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Button,useUi } from "./ui";
import { displayJAdminCount,jadminModuleRows,type JAdminAccess,type JAdminModuleId,type JAdminSummary } from "../lib/jadmin-mobile";

type Props = {
 access:JAdminAccess;
 summary:JAdminSummary;
 actions:Partial<Record<JAdminModuleId,()=>void>>;
 onBack:()=>void;
 onRetry:()=>void;
 onSummary?:()=>void;
};
// Deliberately not a route: the future authorized host must verify session,
// permissions and every server operation. No private data is loaded here.
export function JAdminMobile({access,summary,actions,onBack,onRetry,onSummary}:Props){
 const {s,colors}=useUi(false);
 const ready=access.status==="ready";
 const rows=jadminModuleRows(access,(Object.keys(actions) as JAdminModuleId[]).filter(id=>typeof actions[id]==="function"));
 const summaryContent=<>
  <Text style={s.h3}>Resumen de plataforma</Text>
  <View style={{flexDirection:"row",flexWrap:"wrap",gap:12}}>
   <Text accessibilityLabel={"Denuncias generales abiertas: "+displayJAdminCount(summary.alerts)} style={s.muted}>Alertas {displayJAdminCount(summary.alerts)}</Text>
   <Text accessibilityLabel={"Acreditaciones pendientes: "+displayJAdminCount(summary.pending)} style={s.muted}>Pendientes {displayJAdminCount(summary.pending)}</Text>
  </View>
 </>;
 return <SafeAreaView style={{flex:1,backgroundColor:colors.paper}}>
  <View style={{minHeight:48,flexDirection:"row",alignItems:"center",paddingHorizontal:8,borderBottomWidth:1,borderColor:colors.line}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} style={{width:48,minHeight:48,alignItems:"center",justifyContent:"center"}}>
    <Ionicons name="chevron-back" size={22} color={colors.ink}/>
   </Pressable>
   <Text accessibilityRole="header" style={[s.h3,{flex:1,textAlign:"center"}]}>JAdmin</Text>
   <View style={{width:48}}/>
  </View>
  <ScrollView contentContainerStyle={{paddingHorizontal:12,paddingVertical:14,gap:12,width:"100%",maxWidth:600,alignSelf:"center"}} keyboardShouldPersistTaps="handled">
   {!ready?<View style={s.panel}>
    {access.status==="loading"?<><ActivityIndicator accessibilityLabel="Comprobando acceso" color={colors.ink}/><Text style={s.text}>Comprobando permisos…</Text></>:access.status==="denied"?<Text style={s.text}>No tienes acceso a la administración de Jobin.</Text>:<><Text style={s.text}>No se pudo comprobar el acceso.</Text><Button title="Reintentar" secondary onPress={onRetry}/></>}
   </View>:<>
    {onSummary?<Pressable accessibilityRole="button" accessibilityLabel="Resumen de plataforma" onPress={onSummary} style={[s.panel,{minHeight:48,borderColor:colors.primary}]}>{summaryContent}</Pressable>:<View style={[s.panel,{borderColor:colors.primary}]}>{summaryContent}</View>}
    <Text accessibilityRole="header" style={s.muted}>Administración</Text>
    {rows.map(row=>{
     const body=<>
      <View style={{width:36,height:36,borderRadius:10,alignItems:"center",justifyContent:"center",borderWidth:1,borderColor:colors.line}}>
       <Ionicons name={row.icon} size={20} color={colors.primary}/>
      </View>
      <View style={{flex:1,minWidth:0,gap:2}}>
       <Text style={s.h3}>{row.title}</Text>
       <Text style={s.muted}>{row.subtitle}</Text>
       {!row.enabled&&<Text style={s.muted}>Módulo en preparación</Text>}
      </View>
      {row.enabled&&<Ionicons name="chevron-forward" size={18} color={colors.muted}/>}
     </>;
     const style=[s.panel,{flexDirection:"row" as const,alignItems:"center" as const,minHeight:56,padding:10,gap:10}];
     return row.enabled?<Pressable key={row.id} accessibilityRole="button" accessibilityLabel={row.title} onPress={actions[row.id]} style={style}>{body}</Pressable>:<View key={row.id} style={style}>{body}</View>;
    })}
    {rows.length===0&&<Text style={s.muted}>No hay módulos autorizados disponibles.</Text>}
   </>}
  </ScrollView>
 </SafeAreaView>;
}

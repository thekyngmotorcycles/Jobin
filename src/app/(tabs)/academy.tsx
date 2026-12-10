import {Ionicons} from "@expo/vector-icons";
import {useIsFocused} from "@react-navigation/native";
import {router,useLocalSearchParams} from "expo-router";
import {ScrollView,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useAuthSessionKey} from "../../components/AuthGate";
import {ProfileSegmentedSelector} from "../../components/ProfileSegmentedSelector";
import {IconButton} from "../../components/social-ui";
import {PageState} from "../../components/ui";
import {useTheme} from "../../state/ThemeProvider";
import {ProfileTypographyScope,useRoyalHiveTypography} from "../../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL} from "../../theme/control-metrics";
import {jobeenTokens} from "../../theme/jobeen";
import {useTabClearance} from "../../theme/navigation";

const sections=[{id:"explore",label:"Explorar"},{id:"courses",label:"Mis cursos"}] as const;
const library=[{id:"progress",label:"En curso"},{id:"completed",label:"Completados"},{id:"certificates",label:"Certificados"}] as const;
type Section=typeof sections[number]["id"];
type Library=typeof library[number]["id"];

/** Only the navigation and honest availability states are enabled until Academy has authorized data contracts. */
export default function Academy(){
 const focused=useIsFocused(),session=useAuthSessionKey(),{theme}=useTheme();
 if(!focused||!session)return <View style={{flex:1,backgroundColor:jobeenTokens(theme).bg}}/>;
 return <ProfileTypographyScope><AcademyScreen key={session}/></ProfileTypographyScope>;
}
function AcademyScreen(){
 const {theme}=useTheme(),t=jobeenTokens(theme),{type,lineHeight}=useRoyalHiveTypography(),{contentBottom}=useTabClearance();
 const params=useLocalSearchParams<{view?:string;library?:string}>();
 const section:Section=params.view==="courses"?"courses":"explore";
 const tab:Library=params.library==="completed"?"completed":params.library==="certificates"?"certificates":"progress";
 const selectSection=(view:Section)=>router.setParams({view,library:"progress"});
 const selectLibrary=(library:Library)=>router.setParams({view:"courses",library});
 return <SafeAreaView edges={["top","left","right"]} style={{flex:1,backgroundColor:t.bg}}>
  <ScrollView contentContainerStyle={{paddingHorizontal:16,paddingTop:12,paddingBottom:contentBottom+12,gap:10,width:"100%",maxWidth:720,alignSelf:"center"}} keyboardShouldPersistTaps="handled">
   <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
    <Text accessibilityRole="header" style={{flex:1,minWidth:0,fontSize:type.pageTitle,lineHeight:lineHeight.pageTitle,fontWeight:"600",color:t.ink}}>JAcademy</Text>
    <IconButton icon="radio-outline" label="Abrir En vivo" onPress={()=>router.navigate("/(tabs)/streams")} size={JOBEEN_CONTROL.secondaryIcon}/>
    <IconButton icon="play-outline" label="Abrir Flashes" onPress={()=>router.navigate("/(tabs)/videos")} size={JOBEEN_CONTROL.secondaryIcon}/>
   </View>
   <ProfileSegmentedSelector options={sections} value={section} onSelect={selectSection} label="JAcademy" testID="academy-sections"/>
   {section==="explore"?<View style={{gap:12}}>
    <View accessibilityState={{disabled:true}} accessible accessibilityLabel="Buscar cursos, en preparación" style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:JOBEEN_CONTROL.inputHeight,borderRadius:JOBEEN_CONTROL.inputRadius,borderColor:t.line,borderWidth:1,paddingHorizontal:12}}>
     <Ionicons name="search-outline" color={t.ink2} size={JOBEEN_CONTROL.secondaryIcon}/>
     <Text style={{flex:1,color:t.ink2,fontSize:type.input,lineHeight:lineHeight.input}}>Buscar cursos</Text>
     <Ionicons name="lock-closed-outline" color={t.ink2} size={16}/>
    </View>
    <View style={{alignItems:"center",paddingTop:12}}>
     <Ionicons name="school-outline" size={28} color={t.ink2}/>
    </View>
    <PageState kind="info" title="Catálogo en preparación" message="La búsqueda y los cursos estarán disponibles cuando se habilite el servicio de formación."/>
   </View>:<View style={{gap:10}}>
    <ProfileSegmentedSelector options={library} value={tab} onSelect={selectLibrary} label="Mis cursos" testID="academy-library"/>
    <View style={{alignItems:"center",paddingTop:12}}>
     <Ionicons name={tab==="certificates"?"ribbon-outline":tab==="completed"?"checkmark-circle-outline":"book-outline"} size={28} color={t.ink2}/>
    </View>
    <PageState kind="info" title={tab==="progress"?"Aprendizaje en preparación":tab==="completed"?"Cursos completados en preparación":"Certificados de cursos en preparación"}
     message={tab==="certificates"?"Los certificados de JAcademy serán distintos de las licencias y acreditaciones profesionales.":"El historial y progreso aparecerán cuando esté disponible el servicio de aprendizaje."}/>
   </View>}
  </ScrollView>
 </SafeAreaView>;
}

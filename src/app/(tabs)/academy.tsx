import {Ionicons} from "@expo/vector-icons";
import {useIsFocused} from "@react-navigation/native";
import {router,useLocalSearchParams} from "expo-router";
import {ScrollView,Text,View} from "react-native";
import {useAuthSessionKey} from "../../components/AuthGate";
import {ProfileSegmentedSelector} from "../../components/ProfileSegmentedSelector";
import {FeedTopBar,useVideoCatalogLayout,useVideoFormatDismiss} from "../../components/FeedTopBar";
import {PageState} from "../../components/ui";
import {useTheme} from "../../state/ThemeProvider";
import {ProfileTypographyScope,useRoyalHiveTypography} from "../../theme/ProfileTypographyScope";
import {jobeenTokens} from "../../theme/jobeen";
import {useTabClearance} from "../../theme/navigation";

const library=[{id:"progress",label:"En curso"},{id:"completed",label:"Completados"},{id:"certificates",label:"Certificados"}] as const;
type Section="explore"|"courses";
type Library=typeof library[number]["id"];

/** Only the navigation and honest availability states are enabled until Academy has authorized data contracts. */
export default function Academy(){
 const focused=useIsFocused(),session=useAuthSessionKey(),{theme}=useTheme();
 if(!focused||!session)return <View style={{flex:1,backgroundColor:jobeenTokens(theme).bg}}/>;
 return <ProfileTypographyScope><AcademyScreen key={session}/></ProfileTypographyScope>;
}
function AcademyScreen(){
 const {theme}=useTheme(),t=jobeenTokens(theme),{type,lineHeight}=useRoyalHiveTypography(),{contentBottom}=useTabClearance();
 const layout=useVideoCatalogLayout();const dismiss=useVideoFormatDismiss();
 const params=useLocalSearchParams<{view?:string;library?:string}>();
 const section:Section=params.view==="courses"?"courses":"explore";
 const tab:Library=params.library==="completed"?"completed":params.library==="certificates"?"certificates":"progress";
 const selectSection=(view:Section)=>router.setParams({view,library:"progress"});
 const selectLibrary=(library:Library)=>router.setParams({view:"courses",library});
 return <View style={{flex:1,backgroundColor:t.bg}}>
  <View style={{flex:1}} onStartShouldSetResponderCapture={dismiss.onStartShouldSetResponderCapture} onTouchStart={dismiss.onTouchStart}>
  <ScrollView onScrollBeginDrag={dismiss.onScrollBeginDrag} style={layout.scrollStyle} contentContainerStyle={{paddingHorizontal:layout.padding,paddingTop:8,paddingBottom:contentBottom+12,gap:10,width:"100%",maxWidth:720,alignSelf:"center"}} keyboardShouldPersistTaps="handled">
   <Text accessibilityRole="header" style={{fontSize:type.pageTitle,lineHeight:lineHeight.pageTitle,fontWeight:"600",color:t.ink}}>JAcademy</Text>
   {section==="explore"?<View style={{gap:12}}>
    <View style={{alignItems:"center",paddingTop:12}}>
     <Ionicons name="school-outline" size={28} color={t.ink2}/>
    </View>
    <PageState kind="info" title="Catálogo en preparación" message="Puedes utilizar el buscador. Los cursos aparecerán cuando se habilite el catálogo de formación."/>
   </View>:<View style={{gap:10}}>
    <ProfileSegmentedSelector options={library} value={tab} onSelect={selectLibrary} label="Mis cursos" testID="academy-library"/>
    <View style={{alignItems:"center",paddingTop:12}}>
     <Ionicons name={tab==="certificates"?"ribbon-outline":tab==="completed"?"checkmark-circle-outline":"book-outline"} size={28} color={t.ink2}/>
    </View>
    <PageState kind="info" title={tab==="progress"?"Aprendizaje en preparación":tab==="completed"?"Cursos completados en preparación":"Certificados de cursos en preparación"}
     message={tab==="certificates"?"Los certificados de JAcademy serán distintos de las licencias y acreditaciones profesionales.":"El historial y progreso aparecerán cuando esté disponible el servicio de aprendizaje."}/>
   </View>}
  </ScrollView>
  </View>
  <FeedTopBar section="academy" tab={section} onTab={selectSection} onSearch={()=>router.push({pathname:"/search",params:{mode:"academy"}})}/>
 </View>;
}

import {ProfileSegmentedSelector} from "../components/ProfileSegmentedSelector";
import {useState} from "react";
import {Text,View} from "react-native";
import {Redirect,router,Stack} from "expo-router";
import {JobinCard} from "../components/JobinCard";
import {mockJCard} from "../mocks/jcard";
import {Button,PageFrame,PageState,useUi} from "../components/ui";
const sections=[
 {id:"cv",label:"Historial"},{id:"videos",label:"Videos"},{id:"live",label:"En vivo"}
] as const;
export default function DemoPublicProfile(){
 if(!__DEV__)return <Redirect href="/(tabs)/profile"/>;
 return <DevelopmentPublicProfile/>;
}
function DevelopmentPublicProfile(){
 const {s}=useUi();const [following,setFollowing]=useState(false);const [section,setSection]=useState<"cv"|"videos"|"live">("videos");const [notice,setNotice]=useState("");
 const card={...mockJCard("Sin reseñas","AVAILABLE"),name:"Alex Rivera",handle:"alex_profesional",role:"Electricista",years:7,avatar:undefined,profileUrl:"https://example.com/jobin/demo/alex_profesional",seals:[]};
 return <>
  <Stack.Screen options={{title:"Vista de otro perfil"}}/>
  <PageFrame>
   <Button title="Volver a mi perfil" variant="tertiary" onPress={()=>router.back()}/>
   <Text accessibilityRole="header" style={s.h3}>DEMOSTRACIÓN</Text>
   <Text style={s.muted}>Cuenta ficticia local. No corresponde a un usuario real y no genera cobros ni seguidores reales.</Text>
   <JobinCard card={card} onDemoSaveContact={()=>setNotice("Esta es una JCard de demostración. En un perfil real, Guardar contacto abre la agenda del teléfono con los datos públicos del profesional o negocio.")}/>
   <View style={s.row}>
    <Button title={following?"Siguiendo":"Seguir"} selected={following} onPress={()=>setFollowing(v=>!v)} style={{flexGrow:1}}/>
    <Button title="Mensaje" secondary onPress={()=>setNotice("Vista de demostración: no se pueden enviar mensajes a un perfil ficticio.")} style={{flexGrow:1}}/>
   </View>
   <ProfileSegmentedSelector options={sections} value={section} onSelect={setSection} label="Secciones del perfil de demostración" testID="demo-profile-section"/>
   <PageState kind="empty"
    title={section==="cv"?"Historial profesional":section==="videos"?"Videos profesionales":"Transmisiones en vivo"}
    message={section==="live"?"Este perfil ficticio no está transmitiendo.":section==="videos"?"Este perfil ficticio todavía no tiene videos.":"Este perfil ficticio no tiene empleos registrados."}/>
   {!!notice&&<Text accessibilityLiveRegion="polite" style={s.muted}>{notice}</Text>}
  </PageFrame>
 </>;
}

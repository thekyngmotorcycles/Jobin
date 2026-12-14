import {DesktopPanelFrame,useDesktopMode} from "../components/DesktopShell";
import {DesktopPanelSidebar,openPanelModule} from "../components/DesktopPanelSidebar";
import {Ionicons} from "@expo/vector-icons";
import {Platform,Text,View} from "react-native";
import {PageFrame,PageState,useUi} from "../components/ui";
import {SettingsMenuRow} from "../components/SettingsMenuRow";
import {loadWorkspace} from "../lib/professional-api";
import {panelAccess,panelSections} from "../lib/panel-workspace";
import {useProfessionalData} from "../state/useProfessionalData";

/** Private administrative workspace. Preview modules never claim operational availability. */
export default function Panel(){
 const {s,colors}=useUi();const mode=useDesktopMode();
 const workspace=useProfessionalData(loadWorkspace,false,true);
 const access=panelAccess(workspace.data,workspace.scope);
 if(workspace.loading&&!access)return <PageFrame kind="management"><PageState kind="loading"/></PageFrame>;
 if(workspace.error)return <PageFrame kind="management"><PageState kind="error" message={workspace.error} actionLabel="Reintentar" onAction={workspace.reload}/></PageFrame>;
 if(!access)return <PageFrame kind="management"><PageState kind="info" message="No se pudo verificar tu perfil." actionLabel="Reintentar" onAction={workspace.reload}/></PageFrame>;
 const content=<PageFrame kind="management">
  <View style={[s.panel,{flexDirection:"row",alignItems:"center"}]}>
   <Ionicons name={access.company?"business-outline":"person-circle-outline"} size={28} color={colors.ink}/>
   <View style={{flex:1}}><Text style={s.h3}>{access.company?"Cuenta empresarial":"Cuenta personal"}</Text><Text style={s.muted}>{workspace.data?.card.name}</Text></View>
  </View>
  {mode==="desktop"?<View style={s.panel}><Text style={s.h3}>Herramientas de gestión</Text><Text style={s.muted}>Selecciona una herramienta del menú administrativo.</Text></View>:panelSections(access).map(section=><View style={s.panel} key={section.title}>
   <Text accessibilityRole="header" style={s.h3}>{section.title}</Text>
   {section.items.map(item=><SettingsMenuRow key={item.id} title={item.title}
    icon={item.icon as keyof typeof Ionicons.glyphMap}
    value={item.ready?undefined:"En preparación"} onPress={()=>openPanelModule(item.id)}/>)}
  </View>)}
 </PageFrame>;
 return Platform.OS!=="web"?content:<DesktopPanelFrame sidebar={<DesktopPanelSidebar access={access}/>}>{content}</DesktopPanelFrame>;
}

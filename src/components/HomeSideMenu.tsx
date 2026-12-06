import {menuChrome} from "../theme/menu-chrome";
import {jobeenModalTokens} from "../theme/modals";
import {JOBEEN_TYPE} from "../theme/typography";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {useTheme} from "../state/ThemeProvider";
import {SettingsDrawerHeader} from "./SettingsDrawerHeader";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {SettingsDrawerSurface,SettingsDrawerViewport} from "./SettingsDrawerSurface";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {endJobinSession} from "./AuthGate";
import {captureMessageScope,type MessageScope} from "../lib/message-session";
import {JOBIN_SETTINGS_GROUPS,matchesLogout} from "../lib/jobin-settings-catalog";
import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {useEffect,useMemo,useRef,useState} from "react";
import {Animated,Keyboard,Modal,Pressable,Text,TextInput,View,useWindowDimensions} from "react-native";
import {useUi} from "./ui";
export const HOME_MENU_ITEMS=[
 {slug:"configuracion",label:"Configuración",icon:"person-circle-outline",description:"Preferencias generales de tu cuenta."},
 {slug:"normas-politicas",label:"Normas y políticas",icon:"shield-checkmark-outline",description:"Términos y seguridad."},
 {slug:"centro-privacidad",label:"Centro de privacidad",icon:"lock-closed-outline",description:"Controla quién puede ver tu información."},
 {slug:"administracion-tiempo",label:"Administración del tiempo",icon:"time-outline",description:"Gestiona cuánto tiempo utilizas Jobin."},
 {slug:"solicitudes-dispositivos",label:"Solicitudes de dispositivos",icon:"shield-checkmark-outline",description:"Revisa solicitudes y sesiones de dispositivos."},
 {slug:"actividad-publicitaria",label:"Tu actividad publicitaria",icon:"desktop-outline",description:"Consulta y administra tu actividad publicitaria."},
 {slug:"pedidos-pagos",label:"Pedidos y pagos",icon:"card-outline",description:"Consulta tus pedidos y métodos de pago."},
 {slug:"historial-enlaces",label:"Historial de enlaces",icon:"link-outline",description:"Consulta los enlaces que hayas abierto."},
 {slug:"modo-oscuro",label:"Modo oscuro",icon:"moon-outline",description:"Personaliza la apariencia de Jobin."},
 {slug:"idioma",label:"Idioma",icon:"globe-outline",description:"Elige el idioma de la aplicación."},
 {slug:"icono-app",label:"Ícono de la app",icon:"apps-outline",description:"Personaliza el ícono de Jobin."},
 {slug:"uso-datos",label:"Uso de datos del celular",icon:"phone-portrait-outline",description:"Administra el consumo de datos móviles."},
] as const;
export function HomeSideMenu({visible,onClose,onNavigate}:{visible:boolean;onClose:()=>void;onNavigate?:()=>void}){
 const {colors}=useUi();const {theme}=useTheme();const chrome=menuChrome(theme,colors);const modal=jobeenModalTokens(theme);const {width}=useWindowDimensions();const panelWidth=Math.min(width*0.88,410);
 const touchStart=useRef<{x:number;y:number}|null>(null);
 const [mounted,setMounted]=useState(visible);
 const [query,setQuery]=useState("");
 const [exitOpen,setExitOpen]=useState(false),[exitError,setExitError]=useState(""),[exitBusy,setExitBusy]=useState(false);
 const exitScope=useRef<MessageScope|null>(null),exitGuard=useRef(false);
 const danger=jobeenModalTokens(theme,"danger");
 const filtered=useMemo(()=>JOBIN_SETTINGS_GROUPS.map(group=>({...group,items:group.items.filter(entry=>(entry.title+" "+entry.description).toLowerCase().includes(query.trim().toLowerCase()))})).filter(group=>group.items.length>0),[query]);
 const slide=useRef(new Animated.Value(visible?1:0)).current;
 const backdrop=useRef(new Animated.Value(visible?1:0)).current;
 useEffect(()=>{
  if(visible)setMounted(true);
  backdrop.stopAnimation();
  backdrop.setValue(visible?1:0);
  slide.stopAnimation();
  Animated.timing(slide,{toValue:visible?1:0,duration:visible?160:130,useNativeDriver:true}).start(({finished})=>{
   if(finished&&!visible)setMounted(false);
  });
  return()=>slide.stopAnimation();
 },[visible,slide,backdrop]);
 const dismissExit=()=>{
  exitScope.current=null;
  setExitError("");
  setExitOpen(false);
  slide.stopAnimation();
  slide.setValue(0);
  setMounted(false);
  onClose();
 };
 const requestExit=async()=>{
  if(exitGuard.current)return;
  Keyboard.dismiss();
  exitGuard.current=true;
  exitScope.current=null;
  setExitError("");
  setExitBusy(true);
  setExitOpen(true);
  try{exitScope.current=await captureMessageScope();}
  catch{setExitError("No se pudo verificar la sesión actual.");}
  finally{exitGuard.current=false;setExitBusy(false);}
 };
 const signOut=async()=>{
  const scope=exitScope.current;
  if(exitGuard.current||!scope)return;
  exitGuard.current=true;
  setExitBusy(true);
  setExitError("");
  try{await endJobinSession(scope);dismissExit();}
  catch{setExitError("No se pudo cerrar sesión. Inténtalo de nuevo.");}
  finally{exitGuard.current=false;setExitBusy(false);}
 };
 return <Modal visible={mounted} transparent animationType="none" statusBarTranslucent navigationBarTranslucent
  onRequestClose={()=>{if(exitOpen){if(!exitGuard.current)dismissExit();}else onClose();}}>
  <SettingsDrawerViewport>
  {exitOpen?<JobeenNoticeDialog embedded visible title="Cerrar sesión" description={exitError||"¿Quieres salir de tu cuenta de Jobin?"}
   tone="warning" confirmLabel={exitError&&!exitScope.current?"Reintentar":"Cerrar sesión"} onCancel={dismissExit}
   onConfirm={()=>void (exitScope.current?signOut():requestExit())} busy={exitBusy}/>:
  <View style={{flex:1,flexDirection:"row"}}>
   <Animated.View pointerEvents="none" style={{position:"absolute",top:0,bottom:0,left:0,right:0,backgroundColor:modal.scrim,opacity:backdrop}}/>
   <Animated.View style={{width:panelWidth,transform:[{translateX:slide.interpolate({inputRange:[0,1],outputRange:[-panelWidth,0]})}]}}
    onTouchStart={event=>{touchStart.current={x:event.nativeEvent.pageX,y:event.nativeEvent.pageY};}}
    onTouchEnd={event=>{const start=touchStart.current;if(start&&start.x-event.nativeEvent.pageX>70&&Math.abs(start.y-event.nativeEvent.pageY)<70)onClose();touchStart.current=null;}}>
    <SettingsDrawerSurface side="left">
      <SettingsDrawerHeader title="Configuración" onClose={onClose}/>
      <View style={{flexDirection:"row",alignItems:"center",backgroundColor:chrome.action,borderWidth:1,borderColor:colors.outline,borderRadius:JOBEEN_CONTROL.inputRadius,paddingHorizontal:12,gap:10,marginBottom:10}}>
       <Ionicons name="search-outline" size={21} color={chrome.muted}/>
       <TextInput accessibilityLabel="Buscar configuración" value={query} onChangeText={setQuery} placeholder="Buscar configuración" placeholderTextColor={chrome.muted} style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,color:chrome.text,fontSize:JOBEEN_TYPE.input}}/>
      </View>
      {filtered.map(group=><View key={group.title} style={{gap:2,marginBottom:12}}>
       <Text accessibilityRole="header" style={{color:chrome.text,fontWeight:"700",fontSize:JOBEEN_TYPE.sectionTitle}}>{group.title}</Text>
       {group.items.map(entry=><SettingsMenuRow key={entry.id} icon={entry.icon} title={entry.title}
        onPress={()=>{onNavigate?.();onClose();if(entry.route){router.push(entry.route as any);}else{router.push({pathname:"/settings/[item]",params:{item:entry.id}});}}}/>)}
      </View>)}
      {matchesLogout(query)&&<Pressable accessibilityRole="button" accessibilityLabel="Cerrar sesión" onPress={()=>void requestExit()}
       style={({pressed})=>({marginTop:"auto",minHeight:JOBEEN_CONTROL.touchTarget,borderRadius:JOBEEN_CONTROL.buttonRadius,borderWidth:1,
        borderColor:colors.outline,backgroundColor:pressed?chrome.selected:chrome.action,flexDirection:"row",alignItems:"center",justifyContent:"center",padding:10,gap:8})}>
       <Ionicons name="log-out-outline" size={22} color={danger.icon}/>
       <Text style={{fontSize:JOBEEN_TYPE.body,fontWeight:"700",color:danger.icon,textAlign:"center",flexShrink:1}}>Cerrar sesión</Text>
      </Pressable>}
      {filtered.length===0&&!matchesLogout(query)&&<Text style={{color:chrome.muted}}>No encontramos opciones con ese nombre.</Text>}
    </SettingsDrawerSurface>
   </Animated.View>
   <Pressable accessibilityRole="button" accessibilityLabel="Cerrar menú tocando fuera" onPress={onClose} style={{flex:1}}/>
  </View>}
  </SettingsDrawerViewport>
 </Modal>;
}

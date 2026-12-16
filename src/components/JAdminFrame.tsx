import {useState,type ReactNode} from "react";
import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {Pressable,ScrollView,Text,View,type TextInputProps,TextInput} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {Button,PageState,useUi} from "./ui";
import {useDesktopMode} from "./DesktopShell";
import {useJAdminNavigationAccess} from "./JAdminNavigationAccess";
import {ProfileOptionsDrawer} from "./ProfileOptionsDrawer";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {SettingsDrawerSection} from "./SettingsDrawerSurface";
import {SettingsMenuRow} from "./SettingsMenuRow";
import type {Review} from "../lib/jadmin-core";
import {JOBEEN_CONTROL} from "../theme/control-metrics";

export const reviewPath={identity:"/identity-admin",credentials:"/credential-review",moderation:"/safety-review"} as const;
export const moduleTitle={verification:"Verificaciones",moderation:"Moderación"} as const;
export function leaveJAdmin(){if(router.canGoBack())router.back();else router.replace("/(tabs)/profile");}

export function AdminHeader({title,onBack,children}:{title:string;onBack:()=>void;children?:ReactNode}){
 const {s,colors}=useUi();const target=JOBEEN_CONTROL.touchTarget;
 return <View style={{flexDirection:"row",alignItems:"center",borderBottomWidth:1,borderColor:colors.line,paddingHorizontal:8}}>
  <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} style={{width:target,minHeight:target,alignItems:"center",justifyContent:"center"}}><Ionicons name="arrow-back" size={JOBEEN_CONTROL.icon} color={colors.ink}/></Pressable>
  <Text accessibilityRole="header" style={[s.h3,{flex:1,textAlign:"center"}]}>{title}</Text>
  <View style={{width:target}}>{children}</View>
 </View>;
}

export function JAdminFrame({kind,title,toolbar,children,onBack,refresh}:{kind?:Review;title:string;toolbar?:ReactNode;children:ReactNode;onBack?:()=>void;refresh?:{title:string;disabled?:boolean;onPress:()=>void}}){
 const {s,colors}=useUi();const mode=useDesktopMode(),access=useJAdminNavigationAccess();
 const [menu,setMenu]=useState(false);
 const verify=access?.identity?"identity":access?.credentials?"credentials":null;
 const current=kind==="moderation"?"moderation":kind?"verification":"summary";
 const items=[{id:"summary",label:"Resumen",path:"/jadmin" as const,icon:"grid-outline" as const},...(verify?[{id:"verification",label:moduleTitle.verification,path:reviewPath[verify],icon:"shield-checkmark-outline" as const}]:[]),
  ...(access?.moderation?[{id:"moderation",label:moduleTitle.moderation,path:reviewPath.moderation,icon:"flag-outline" as const}]:[])];
 const closeMenu=()=>setMenu(false);
 const rows=(variant:"navigation"|"action")=>items.map(item=><SettingsMenuRow key={item.id} title={item.label} icon={item.icon} variant={variant} selected={current===item.id}
  onPress={()=>{closeMenu();if(current!==item.id)router.navigate(item.path);}}/>);
 return <SafeAreaView edges={["top","bottom","left","right"]} style={s.screen} testID="jadmin-frame">
  <AdminHeader title={title} onBack={onBack??(kind?()=>{if(router.canGoBack())router.back();else router.replace("/jadmin");}:leaveJAdmin)}>
   <Pressable testID="jadmin-overflow" accessibilityRole="button" accessibilityLabel="Opciones de administración" accessibilityState={{expanded:menu}} onPress={()=>setMenu(true)} style={{minHeight:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}><Ionicons name="ellipsis-horizontal" size={JOBEEN_CONTROL.icon} color={colors.ink}/></Pressable>
  </AdminHeader>
  <ProfileOptionsDrawer visible={menu} title="Administración" dismissLabel="Cerrar menú de administración" onClose={closeMenu}>
   <SettingsDrawerSection>{rows("navigation")}</SettingsDrawerSection>
   {refresh&&<SettingsDrawerSection title="Opciones">
    <SettingsMenuRow title={refresh.title} variant="action" icon="refresh-outline" disabled={refresh.disabled}
     onPress={()=>{closeMenu();refresh.onPress();}}/>
   </SettingsDrawerSection>}
  </ProfileOptionsDrawer>
  <View style={{flex:1,minWidth:0,flexDirection:"row"}}>
   {mode==="desktop"&&<ScrollView testID="jadmin-sidebar" style={{width:196,flexGrow:0,borderRightWidth:1,borderColor:colors.line}} contentContainerStyle={{padding:12,gap:8}}>
    <SettingsDrawerSection title="Administración">{rows("action")}</SettingsDrawerSection>
   </ScrollView>}
   <View style={{flex:1,minWidth:0}}>
    {!!toolbar&&<View style={{paddingHorizontal:12,paddingVertical:8,borderBottomWidth:1,borderColor:colors.line}}>{toolbar}</View>}
    {children}
   </View>
  </View>
 </SafeAreaView>;
}

export function VerificationSelector({kind}:{kind:"identity"|"credentials"}){
 const access=useJAdminNavigationAccess();
 const options=([
  {id:"identity",label:"Identidad"},
  {id:"credentials",label:"Acreditaciones"},
 ] as const).filter(option=>access?.[option.id]);
 if(options.length===0)return null;
 return <ProfileSegmentedSelector options={options} value={kind} label="Tipo de verificación"
  testID="jadmin-verification-selector" onSelect={next=>{if(next!==kind)router.replace(reviewPath[next]);}}/>;
}

export function ReviewPanes({list,detail,onClose,notice}:{list:ReactNode;detail:ReactNode;onClose:()=>void;notice?:ReactNode}){
 const {s,colors}=useUi();const mode=useDesktopMode();
 const [width,setWidth]=useState(0);
 const split=mode==="desktop"&&width>=640;
 return <View style={{flex:1,minWidth:0}} onLayout={e=>setWidth(e.nativeEvent.layout.width)}>
  {notice}
  <View style={{flex:1,minWidth:0,flexDirection:split?"row":"column"}} testID={split?"jadmin-split":"jadmin-single"}>
   {(split||!detail)&&<ScrollView testID="jadmin-list" style={{flex:split?0.85:1,minWidth:0,borderRightWidth:split?1:0,borderColor:colors.line}} contentContainerStyle={{padding:12,gap:10}} keyboardShouldPersistTaps="handled">{list}</ScrollView>}
   {(split||!!detail)&&<ScrollView testID="jadmin-detail" style={{flex:1.45,minWidth:0}} contentContainerStyle={{padding:12,gap:12}} keyboardShouldPersistTaps="handled">
    {detail?<><Button title={split?"Cerrar expediente":"Volver a solicitudes"} secondary onPress={onClose}/>{detail}</>:<PageState kind="info" message="Selecciona un expediente para ver los detalles."/>}
   </ScrollView>}
  </View>
 </View>;
}

export function ReviewRow({title,description,selected,onPress,icon}:{title:string;description?:string;selected:boolean;onPress:()=>void;icon?:keyof typeof Ionicons.glyphMap}){
 const {s,colors}=useUi();
 return <View style={[s.panel,{padding:0,borderColor:selected?colors.primary:colors.line}]}>
  <SettingsMenuRow title={title} description={description} onPress={onPress} selected={selected} icon={icon}/>
 </View>;
}

export function AdminField({label,style,...props}:TextInputProps&{label:string}){
 const {s,colors}=useUi();
 return <View style={{gap:6}}><Text style={s.formLabel}>{label}</Text><TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.muted}
  style={[s.formInput,props.multiline&&{minHeight:72,textAlignVertical:"top"},style]}/></View>;
}

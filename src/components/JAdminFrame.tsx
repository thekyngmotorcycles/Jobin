import {useState,type ReactNode} from "react";
import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {Pressable,ScrollView,Text,View,type TextInputProps,TextInput} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {Button,useUi} from "./ui";
import {useDesktopMode} from "./DesktopShell";
import {useJAdminNavigationAccess} from "./JAdminNavigationAccess";
import {SettingsMenuRow} from "./SettingsMenuRow";
import type {Review} from "../lib/jadmin-core";
import {JOBEEN_CONTROL} from "../theme/control-metrics";

export const reviewPath={identity:"/identity-admin",credentials:"/credential-review",moderation:"/safety-review"} as const;
export const moduleTitle={verification:"Verificaciones",moderation:"Moderación"} as const;
export function leaveJAdmin(){if(router.canGoBack())router.back();else router.replace("/(tabs)/profile");}

export function AdminHeader({title,onBack,children}:{title:string;onBack:()=>void;children?:ReactNode}){
 const {s,colors}=useUi();
 return <View style={{flexDirection:"row",alignItems:"center",borderBottomWidth:1,borderColor:colors.line,paddingHorizontal:8}}>
  <Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack} style={{width:48,minHeight:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="chevron-back" size={22} color={colors.ink}/></Pressable>
  <Text accessibilityRole="header" style={[s.h3,{flex:1,textAlign:"center"}]}>{title}</Text>
  <View style={{width:48}}>{children}</View>
 </View>;
}

export function JAdminFrame({kind,title,toolbar,children,onBack,secondary}:{kind?:Review;title:string;toolbar?:ReactNode;children:ReactNode;onBack?:()=>void;secondary?:ReactNode}){
 const {s,colors}=useUi();const mode=useDesktopMode(),access=useJAdminNavigationAccess();
 const [menu,setMenu]=useState(false);
 const verify=access?.identity?"identity":access?.credentials?"credentials":null;
 const current=kind==="moderation"?"moderation":kind?"verification":"summary";
 const items=[{id:"summary",label:"Resumen",path:"/jadmin" as const},...(verify?[{id:"verification",label:moduleTitle.verification,path:reviewPath[verify]}]:[]),
  ...(access?.moderation?[{id:"moderation",label:moduleTitle.moderation,path:reviewPath.moderation}]:[])];
 const rows=items.map(item=><Button key={item.id} secondary={current!==item.id} selected={current===item.id} title={item.label}
  onPress={()=>{setMenu(false);if(current!==item.id)router.navigate(item.path);}}/>);
 return <SafeAreaView edges={["top","bottom","left","right"]} style={s.screen} testID="jadmin-frame">
  <AdminHeader title={title} onBack={onBack??(kind?()=>{if(router.canGoBack())router.back();else router.replace("/jadmin");}:leaveJAdmin)}>
   <Pressable testID="jadmin-overflow" accessibilityRole="button" accessibilityLabel="Opciones de administración" accessibilityState={{expanded:menu}} onPress={()=>setMenu(v=>!v)} style={{minHeight:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="ellipsis-vertical" size={20} color={colors.ink}/></Pressable>
  </AdminHeader>
  {menu&&<View style={[s.panel,{marginHorizontal:12,marginTop:8}]}>{rows}{secondary}</View>}
  <View style={{flex:1,minWidth:0,flexDirection:"row"}}>
   {mode==="desktop"&&<ScrollView testID="jadmin-sidebar" style={{width:196,flexGrow:0,borderRightWidth:1,borderColor:colors.line}} contentContainerStyle={{padding:12,gap:8}}>
    <Text style={s.muted}>Administración</Text>{rows}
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
 return <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
  {access?.identity&&<Button title="Identidad" secondary={kind!=="identity"} selected={kind==="identity"} onPress={()=>{if(kind!=="identity")router.replace(reviewPath.identity);}}/>}
  {access?.credentials&&<Button title="Acreditaciones" secondary={kind!=="credentials"} selected={kind==="credentials"} onPress={()=>{if(kind!=="credentials")router.replace(reviewPath.credentials);}}/>}
 </View>;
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
    {detail?<><Button title={split?"Cerrar expediente":"Volver a solicitudes"} secondary onPress={onClose}/>{detail}</>:<View style={s.panel}><Text style={s.muted}>Selecciona un expediente para ver los detalles.</Text></View>}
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
 return <View style={{gap:6}}><Text style={s.text}>{label}</Text><TextInput {...props} accessibilityLabel={label} placeholderTextColor={colors.muted}
  style={[s.text,{borderWidth:1,borderColor:colors.line,borderRadius:JOBEEN_CONTROL.buttonRadius,padding:10,minHeight:48},props.multiline&&{minHeight:72},style]}/></View>;
}

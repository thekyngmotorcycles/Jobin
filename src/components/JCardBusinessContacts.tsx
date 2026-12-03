import {useCallback,useContext,useEffect,useState,type ComponentRef} from "react";
import {Alert,Linking,Platform,Pressable,Text,View,type PressableProps} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {CardFlipInteractionContext} from "./BusinessCard3D";
import {JCardMaterialMark} from "./JCardMaterialDetails";
import {BottomSheet} from "./social-ui";
import {useTheme} from "../state/ThemeProvider";
import type {BusinessCardData} from "../lib/jcard";
import type {JCardVisibility} from "../lib/jcard-visibility";
import {visibleBusinessCardContacts} from "../lib/jcard-business-actions";
import {materialOpticalEdges,JCARD_MATERIAL_METRICS} from "../theme/jcard-material-finish";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import type {jcardBusinessProfileMetrics} from "../theme/jcard";

type ContactKind="email"|"phone";
type ContactIcon="mail-outline"|"logo-whatsapp"|"location-outline"|"call-outline";

/** The web gesture handler listens to pointerdown before React's press events. */
export function JCardBusinessPressable(props:PressableProps){
 const markInteractive=useContext(CardFlipInteractionContext);
 const bindWebPress=useCallback((node:ComponentRef<typeof Pressable>|null)=>{
  if(Platform.OS!=="web"||!node||props.disabled)return;
  const element=node as unknown as HTMLElement;
  const stop=(event:PointerEvent)=>event.stopPropagation();
  element.addEventListener("pointerdown",stop);
  return ()=>element.removeEventListener("pointerdown",stop);
 },[props.disabled]);
 return <Pressable ref={bindWebPress} onTouchStart={()=>markInteractive?.()} onPressIn={()=>markInteractive?.()} {...props}/>;
}

export function JCardBusinessContacts({business,visibility,appearance,ink,metrics,active,previewOnly,scopeKey}:{
 business?:BusinessCardData;visibility:JCardVisibility;appearance:string;ink:string;
 metrics:ReturnType<typeof jcardBusinessProfileMetrics>;active:boolean;previewOnly:boolean;scopeKey:string;
}){
 const {colors}=useTheme();
 const {emails,phones,location,map}=visibleBusinessCardContacts(business,visibility);
 const contactKey=JSON.stringify([scopeKey,emails,phones,location]);
 const [selection,setSelection]=useState<{kind:ContactKind;key:string}|null>(null);
 const selected=active&&selection?.key===contactKey?selection.kind:null;
 useEffect(()=>setSelection(null),[active,contactKey]);
 const {shade,highlight}=materialOpticalEdges(appearance);
 const close=()=>setSelection(null);
 function open(uri:string,action:string){
  if(!active||previewOnly)return;
  close();
  void Linking.openURL(uri).catch(()=>Alert.alert(action,"No se pudo abrir esta opción en el dispositivo."));
 }
 function contactButton(id:string,label:string,icon:ContactIcon,onPress:()=>void){
  return <JCardBusinessPressable testID={id} accessibilityRole="button" accessibilityLabel={label} disabled={previewOnly||!active}
    onPress={event=>{event.stopPropagation();onPress();}}
    style={{width:metrics.touchSize,height:metrics.touchSize,alignItems:"center",justifyContent:"center"}}>
   <View pointerEvents="none" testID={id+"-engraving"} style={{width:metrics.contactSize,height:metrics.contactSize,borderRadius:metrics.contactRadius,
    borderWidth:JCARD_MATERIAL_METRICS.bevel,borderTopColor:shade,borderLeftColor:shade,borderRightColor:highlight,borderBottomColor:highlight,
    alignItems:"center",justifyContent:"center"}}>
    <JCardMaterialMark color={ink}>{color=><Ionicons name={icon} size={metrics.contactIcon} color={color}/>}</JCardMaterialMark>
   </View>
  </JCardBusinessPressable>;
 }
 const choices=selected==="email"?emails.map(({email,uri})=>({label:"Enviar correo",detail:email,uri,icon:"mail-outline" as const})):
  selected==="phone"?phones.flatMap(({number,label,call,whatsapp})=>{
   const detail=label?label+" · "+number:number;
   return [{label:"Llamar",detail,uri:call,icon:"call-outline" as const},
    ...(whatsapp?[{label:"Enviar WhatsApp",detail,uri:whatsapp,icon:"logo-whatsapp" as const}]:[])];
  }):[];
 return <>
  <View testID="jcard-business-contacts" style={{minHeight:metrics.touchSize,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:metrics.contactGap}}>
   {emails.length>0&&contactButton("jcard-email","Email","mail-outline",()=>emails.length===1?open(emails[0].uri,"Correo electrónico"):setSelection({kind:"email",key:contactKey}))}
   {phones.length>0&&contactButton("jcard-whatsapp","WhatsApp y llamadas","logo-whatsapp",()=>setSelection({kind:"phone",key:contactKey}))}
   {map&&contactButton("jcard-location","Ubicación: "+location,"location-outline",()=>open(map,"Google Maps"))}
  </View>
  {selected&&choices.length>0&&<BottomSheet visible translucent title={selected==="email"?"Correo electrónico":"WhatsApp y llamadas"} onClose={close}>
   {choices.map(({label,detail,uri,icon},index)=><Pressable key={uri+index} accessibilityRole="button" accessibilityLabel={label+" "+detail}
    onPress={event=>{event.stopPropagation();open(uri,label);}} style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:12,paddingVertical:6}}>
    <Ionicons name={icon} size={22} color={colors.ink}/>
    <View style={{flex:1,minWidth:0}}><Text style={{color:colors.ink,fontWeight:"600"}}>{label}</Text><Text style={{color:colors.muted}}>{detail}</Text></View>
   </Pressable>)}
  </BottomSheet>}
 </>;
}

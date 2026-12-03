import {useWindowDimensions,Modal,Pressable,ScrollView,StyleSheet,Text,View,Platform,type ViewStyle} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {Ionicons} from "@expo/vector-icons";
import {JOBEEN_CONTROL} from "../theme/control-metrics";

export type ContactChoice={label:string;detail?:string;icon:"call-outline"|"logo-whatsapp"|"mail-outline";onPress:()=>void};
export function JCardContactSheet({visible,title,subtitle,choices,onClose,anchorY}:{visible:boolean;title:string;subtitle?:string;choices:ContactChoice[];onClose:()=>void;anchorY?:number}){
 const {height,fontScale}=useWindowDimensions();
 const estimate=102+choices.length*Math.max(52,Math.ceil(45*fontScale));
 const top=Math.max(12,Math.min((anchorY??height/2)-estimate/2,height-estimate-12));
 // Existing native gradient and alpha layers, not a new native blur dependency.
 // Web also uses a real backdrop filter when supported by its renderer.
 const webBlur=Platform.OS==="web"?({backdropFilter:"blur(10px) saturate(125%)"} as ViewStyle):{};
 return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
  <View style={{flex:1,backgroundColor:"rgba(19,29,39,0.14)"}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Cerrar opciones de contacto" onPress={onClose} style={StyleSheet.absoluteFillObject}/>
   <View accessibilityViewIsModal style={[{position:"absolute",top,left:16,right:16,maxWidth:390,alignSelf:"center",borderRadius:22,overflow:"hidden",borderWidth:1.5,borderTopColor:"rgba(255,255,255,.98)",borderLeftColor:"rgba(255,255,255,.85)",borderRightColor:"rgba(100,126,144,.38)",borderBottomColor:"rgba(86,111,128,.44)",backgroundColor:"rgba(245,249,252,.72)",maxHeight:Math.max(120,height-top-12)},webBlur]}>
    <LinearGradient pointerEvents="none" colors={["rgba(255,255,255,.52)","rgba(228,240,247,.08)","rgba(195,216,230,.29)"]} style={StyleSheet.absoluteFill}/>
    <ScrollView bounces={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{padding:14,gap:3}}><View style={{flexDirection:"row",alignItems:"center",gap:8}}> 
     <Text accessibilityRole="header" style={{flex:1,fontSize:16,fontWeight:"700",color:"#142635"}}>{title}</Text>
     <Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={onClose} style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}><Ionicons name="close-outline" size={23} color="#142635"/></Pressable>
    </View>
    {!!subtitle&&<Text style={{fontSize:13,color:"#304656",marginTop:-4,marginBottom:7}}>{subtitle}</Text>}
    {choices.map((choice,index)=><Pressable key={index} accessibilityRole="button" accessibilityLabel={choice.label+(choice.detail?" "+choice.detail:"")} onPress={choice.onPress} style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:12,paddingHorizontal:10,paddingVertical:8,borderTopWidth:index?StyleSheet.hairlineWidth:0,borderTopColor:"rgba(31,53,67,.22)",backgroundColor:pressed?"rgba(255,255,255,.52)":"transparent"})}>
     <Ionicons name={choice.icon} size={23} color={choice.icon==="logo-whatsapp"?"#176745":"#142635"}/>
     <View style={{flex:1,minWidth:0}}><Text style={{color:"#142635",fontSize:14,fontWeight:"600"}}>{choice.label}</Text>{!!choice.detail&&<Text style={{color:"#304656",fontSize:12}}>{choice.detail}</Text>}</View>
     <Ionicons name="chevron-forward-outline" size={17} color="#304656"/>
    </Pressable>)}
    </ScrollView>
   </View>
  </View>
 </Modal>;
}

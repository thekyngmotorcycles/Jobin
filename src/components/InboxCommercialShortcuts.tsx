import {Ionicons} from "@expo/vector-icons";
import {Pressable,Text,View} from "react-native";
import {useUi} from "./ui";

const entries=[
 {id:"pending",label:"Pendientes",icon:"mail-unread-outline"},
 {id:"quotes",label:"Presupuestos",icon:"document-text-outline"},
 {id:"followup",label:"Seguimiento",icon:"time-outline"},
] as const;
export type CommercialShortcut=typeof entries[number]["id"];

// Only mounted after JQuote grants access; an unknown total is not zero.
export function InboxCommercialShortcuts({onSelect}:{onSelect:(id:CommercialShortcut)=>void}){
 const {s,colors}=useUi();
 return <View style={{flexDirection:"row",gap:4}}>
  {entries.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityLabel={item.label} onPress={()=>onSelect(item.id)}
   style={({pressed})=>({flex:1,minWidth:48,minHeight:52,paddingVertical:6,paddingHorizontal:2,alignItems:"center",justifyContent:"center",gap:2,opacity:pressed?0.65:1})}>
   <Ionicons name={item.icon} size={20} color={colors.ink}/>
   <Text style={[s.muted,{color:colors.ink,textAlign:"center"}]}>{item.label}</Text>
  </Pressable>)}
 </View>;
}

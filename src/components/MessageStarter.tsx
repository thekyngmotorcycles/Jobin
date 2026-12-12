import {useState} from "react";
import {Pressable,Text,View} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {QuoteRequestSheet} from "./QuoteRequestsWorkspace";
import {useUi} from "./ui";
import {MESSAGE_STARTERS,type MessageStarterId} from "../lib/message-starters";

/** Local suggestions only. Personal drafts follow the existing chat send guard.
 * Commercial selections enter a non-submittable preview, never a personal or JShop send. */
export function MessageStarter({onPersonalDraft}:{onPersonalDraft:(text:string)=>void}){
 const {s,colors}=useUi();
 const [expanded,setExpanded]=useState(false);
 const [selected,setSelected]=useState<MessageStarterId|null>(null);
 const choice=MESSAGE_STARTERS.find(item=>item.id===selected);
 return <View style={{paddingHorizontal:12,paddingBottom:4,gap:6}}>
  {expanded&&<View style={s.panel}>
   {MESSAGE_STARTERS.map(item=><SettingsMenuRow key={item.id} title={item.title} description={item.kind==="commercial"?"Vista previa comercial":undefined} icon={item.icon} onPress={()=>{setExpanded(false);if(item.kind==="personal")onPersonalDraft(item.text);else setSelected(item.id);}}/>)}
   <Text style={s.muted}>Las solicitudes comerciales aún no se envían. Los mensajes personales conservan sus permisos.</Text>
  </View>}
  <Pressable accessibilityRole="button" accessibilityLabel="Mensajes sugeridos" accessibilityState={{expanded}} onPress={()=>setExpanded(current=>!current)} style={({pressed})=>[s.chip,{alignSelf:"flex-start",flexDirection:"row",alignItems:"center",gap:8,opacity:pressed?.82:1}]}>
   <Ionicons name="chatbox-ellipses-outline" size={16} color={colors.muted}/><Text style={s.chipText}>Mensajes sugeridos</Text><Ionicons name={expanded?"chevron-down":"chevron-up"} size={14} color={colors.muted}/>
  </Pressable>
  {choice?.kind==="commercial"&&<QuoteRequestSheet source="message" initialKind={choice.requestKind} initialDescription={choice.text} onClose={()=>setSelected(null)}/>}
 </View>;
}

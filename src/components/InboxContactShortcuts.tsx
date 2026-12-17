import {Pressable,Text,View} from "react-native";
import {Avatar} from "./social-ui";
import {useUi} from "./ui";
import type {QuickContact} from "../lib/inbox-quick-contacts";

export function InboxContactShortcuts({contacts,onOpen}:{contacts:QuickContact[];onOpen:(contact:QuickContact)=>void}){
 const {s,colors}=useUi();
 if(contacts.length===0)return null;
 return <View accessibilityLabel="Acceso rápido a contactos" style={{gap:4}}>
  <Text accessibilityRole="header" style={s.h3}>Contactos rápidos</Text>
  <View style={{flexDirection:"row",gap:3,flexWrap:"wrap"}}>
   {contacts.map(contact=><Pressable key={contact.id} accessibilityRole="button" accessibilityLabel={"Abrir contacto rápido: "+contact.name}
    onPress={()=>onOpen(contact)} style={({pressed})=>({flexBasis:48,flexGrow:1,maxWidth:84,minHeight:56,alignItems:"center",justifyContent:"center",gap:3,opacity:pressed?0.7:1})}>
    <Avatar name={contact.name} size={34} framed={false}/>
    <Text numberOfLines={1} style={[s.muted,{textAlign:"center",color:colors.ink,maxWidth:"100%"}]}>{contact.name.split(/\s+/)[0]}</Text>
   </Pressable>)}
  </View>
 </View>;
}

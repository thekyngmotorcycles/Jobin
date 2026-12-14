import {useState} from "react";
import {Text,View,Pressable} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {router} from "expo-router";
import {Button,PageState,useUi} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {BottomSheet} from "./social-ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {assistExamples,assistVisibleExamples,toggleAssistExample,ASSIST_STATUS,ASSIST_CHANNEL,type AssistFilter,type AssistExample} from "../lib/jassist-preview";
/** This control is only mounted on an explicit preview visit; never labels real messages. */
export function JAssistInboxBar({selected,onSelect,onClose}:{selected:boolean;onSelect:()=>void;onClose:()=>void}){
 const {s,colors}=useUi();
 return <View style={[s.panel,{flexDirection:"row",alignItems:"center",gap:4,padding:4}]}>
  <Pressable accessibilityRole="button" accessibilityLabel="Filtrar demostración JAssist" accessibilityState={{selected}} onPress={onSelect} style={{flex:1,minWidth:0,minHeight:48,flexDirection:"row",gap:8,alignItems:"center",paddingHorizontal:8}}>
   <Ionicons name="sparkles-outline" size={JOBEEN_CONTROL.secondaryIcon} color={colors.primary}/>
   <View style={{flex:1,minWidth:0}}><Text style={s.h3}>JAssist</Text><Text style={s.muted}>{selected?"Conversaciones de prueba":"Ver demostración"}</Text></View>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel="Configuración JAssist" onPress={()=>router.push({pathname:"/panel-module",params:{module:"assistant"}})} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="settings-outline" size={JOBEEN_CONTROL.secondaryIcon} color={colors.ink}/></Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel="Cerrar demostración" onPress={onClose} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="close-outline" size={JOBEEN_CONTROL.secondaryIcon} color={colors.muted}/></Pressable>
 </View>;
}
export function JAssistInboxPreview({enabled,filter,initialPending}:{enabled:AssistFilter;filter:AssistFilter;initialPending:boolean}){
 const {s,colors}=useUi();
 const [rows,setRows]=useState<AssistExample[]>(assistExamples);
 const [pending,setPending]=useState(initialPending);
 const [selected,setSelected]=useState<string|null>(null);
 const channelRows=assistVisibleExamples(rows,enabled,filter);
 const visible=assistVisibleExamples(rows,enabled,filter,pending);
 const current=channelRows.find(row=>row.id===selected);
 return <View style={{gap:12}}>
  <Text style={s.muted}>Demostración aislada · no son clientes ni mensajes reales.</Text>
  <View style={s.panel}>
   <Text style={s.muted}>{channelRows.filter(x=>x.status==="attending").length} atendiendo · {channelRows.filter(x=>x.status==="pending").length} pendientes (ejemplos)</Text>
   <Button title={pending?"Ver todas":"Pendientes"} secondary selected={pending} onPress={()=>{setPending(v=>!v);setSelected(null);}}/>
   {!visible.length&&<PageState kind="info" message="Sin ejemplos para este filtro."/>}
   {visible.map(row=><SettingsMenuRow key={row.id} title={row.name} description={row.subject+" · "+ASSIST_CHANNEL[row.channel]} value={ASSIST_STATUS[row.status]} icon={row.status==="pending"?"alert-circle-outline":row.status==="manual"?"person-outline":"sparkles-outline"} onPress={()=>setSelected(row.id)}/>)}
  </View>
  {current&&<BottomSheet visible title={current.name} onClose={()=>setSelected(null)}><View style={{gap:12}}>
   <Text style={s.muted}>Conversación ficticia · {ASSIST_CHANNEL[current.channel]} · sin envío.</Text>
   <View style={[s.panel,{flexDirection:"row",alignItems:"center",gap:8}]}>
    <Ionicons name={current.status==="manual"?"person-outline":"sparkles-outline"} size={JOBEEN_CONTROL.secondaryIcon} color={colors.primary}/>
    <View style={{flex:1,minWidth:0}}><Text style={s.text}>{current.status==="manual"?"Control manual":"JAssist · "+ASSIST_STATUS[current.status]}</Text></View>
    <Button title={current.status==="manual"?"Delegar":"Tomar"} secondary onPress={()=>setRows(old=>toggleAssistExample(old,current.id))}/>
   </View>
   <View style={[s.panel,{alignSelf:"flex-start",maxWidth:"90%"}]}><Text style={s.text}>{current.question}</Text></View>
   <View style={[s.panel,{alignSelf:"flex-end",maxWidth:"90%"}]}><Text style={[s.muted,{color:colors.primary}]}>JAssist · ejemplo</Text><Text style={s.text}>{current.reply}</Text></View>
   <View style={[s.panel,{alignSelf:"flex-start",maxWidth:"90%"}]}><Text style={s.text}>{current.followup}</Text></View>
   {current.channel==="services"&&<SettingsMenuRow title="Presupuesto" value="Revisión humana" icon="document-text-outline" onPress={()=>{setSelected(null);router.push({pathname:"/panel-module",params:{module:"quotes",quote:"ai"}});}}/>}
   {current.status==="pending"&&<Text style={s.muted}>La consulta requiere confirmación del profesional.</Text>}
   <Button title="Enviar · En preparación" disabled onPress={()=>{}}/>
   <Button title="Cerrar" secondary onPress={()=>setSelected(null)}/>
  </View></BottomSheet>}
 </View>;
}

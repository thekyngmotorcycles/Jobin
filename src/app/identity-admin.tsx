import {JAdminGuard} from "../components/JAdminGuard";
import {useCallback,useState} from "react";
import {useFocusEffect} from "expo-router";
import {ActivityIndicator,Image,Pressable,ScrollView,Text,TextInput,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {Notice,useUi} from "../components/ui";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {openReview} from "../lib/jadmin-api";

import {useJAdminReview} from "../state/useJAdminReview";

async function loadIdentity(){
 const review=await openReview("identity");
 const [rows,history]=await Promise.all([review.queue(),review.history().catch(()=>null)]);
 return {rows,history};
}
type Request=Awaited<ReturnType<typeof loadIdentity>>["rows"][number];

export default function IdentityAdmin(){
 return <JAdminGuard kind="identity"><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s,colors}=useUi();
 const resource=useJAdminReview(loadIdentity);
 const [filter,setFilter]=useState<"pending"|"approved"|"rejected"|"all">("pending");
 const [notes,setNotes]=useState<Record<string,string>>({});
 const [images,setImages]=useState<Record<string,string>>({});
 const [choice,choose]=useState<{row:Request;approve:boolean}|null>(null);
 const {rows,history}=resource.data??{rows:[],history:null};
 useFocusEffect(useCallback(()=>()=>{
  choose(null);setImages({});setNotes({});
 },[]));
 const reload=()=>{choose(null);setImages({});resource.reload();};
 function confirm(){
  if(!choice||!rows.includes(choice.row)||!choice.row.decide)return;
  const {row,approve}=choice;
  choose(null);
  void resource.decide(()=>row.decide!(approve,notes[row.id]),"Decisión registrada.");
 }
 return <SafeAreaView edges={["bottom"]} style={s.screen}><ScrollView contentContainerStyle={{padding:20,gap:16,paddingBottom:65}}>
  <Text style={s.h2}>Revisión de identidad</Text>
  {resource.loading&&<ActivityIndicator color={colors.ink}/>}
  {!!resource.error&&<Text style={s.muted}>{resource.error}</Text>}
  {!!resource.notice&&<Notice text={resource.notice} onClose={resource.clear}/>}
  <Pressable accessibilityRole="button" disabled={resource.busy||resource.loading} onPress={reload} style={{padding:10}}><Text style={s.text}>Actualizar solicitudes</Text></Pressable>
  {resource.data&&<>
   <Text style={s.muted}>Revisa la legibilidad, vigencia y correspondencia del nombre. La aprobación confirma una revisión manual, no una validación gubernamental.</Text>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{(["pending","approved","rejected","all"] as const).map(value=><Pressable key={value} onPress={()=>setFilter(value)} style={{padding:10,borderRadius:10,borderWidth:1,borderColor:colors.line,backgroundColor:filter===value?colors.line:colors.paper}}><Text style={s.text}>{value==="pending"?"Pendientes":value==="approved"?"Aprobadas":value==="rejected"?"Rechazadas":"Todas"} ({value==="all"?rows.length:rows.filter(r=>r.status===value).length})</Text></Pressable>)}</View>
   {rows.filter(row=>filter==="all"||row.status===filter).length===0&&<Text style={s.muted}>No hay solicitudes en esta categoría.</Text>}
   {rows.filter(row=>filter==="all"||row.status===filter).map(row=><View key={row.id} style={[s.panel,{gap:10}]}>
    <Text style={s.h3}>{row.name}</Text>
    <Text style={s.muted}>{row.country} · {row.documentType} · {row.status} · {new Date(row.submitted).toLocaleDateString()}</Text>
    <Text style={s.muted}>Usuario: {row.user}</Text>
    <Text style={s.muted}>Vencimiento declarado: {row.expires??"No indicado"}</Text>
    {row.flags.length>0&&<Text style={s.muted}>Alertas automáticas: {row.flags.join(", ")}</Text>}
    {(["front","back"] as const).map(side=>{
     const preview=row[side],key=row.id+side;
     return preview&&<View key={key} style={{gap:7}}>
      <Pressable accessibilityRole="button" disabled={resource.busy} onPress={()=>resource.open(preview,url=>setImages(prev=>({...prev,[key]:url})))}>
       <Text style={[s.text,{textDecorationLine:"underline"}]}>{side==="front"?"Ver frente":"Ver reverso"} (enlace temporal)</Text>
      </Pressable>
      {images[key]&&<Image source={{uri:images[key]}} resizeMode="contain" style={{height:220,width:"100%",backgroundColor:colors.paper}}/>}
     </View>;
    })}
    {row.removed&&<Text style={s.muted}>Fotografías eliminadas conforme al plazo de conservación. Se mantiene el historial de revisión.</Text>}
    {row.decide?<>
     <TextInput accessibilityLabel="Notas de revisión" placeholder="Motivo o notas (opcional)" placeholderTextColor={colors.muted} maxLength={2000} multiline value={notes[row.id]??""} onChangeText={v=>setNotes(n=>({...n,[row.id]:v}))} style={{borderWidth:1,borderColor:colors.line,borderRadius:9,padding:10,color:colors.ink,minHeight:55}}/>
     <View style={{flexDirection:"row",gap:12}}>
      <Pressable accessibilityRole="button" disabled={resource.busy} onPress={()=>void choose({row,approve:true})} style={{padding:12,borderRadius:9,borderWidth:1,borderColor:colors.line}}><Text style={s.text}>Aprobar</Text></Pressable>
      <Pressable accessibilityRole="button" disabled={resource.busy} onPress={()=>void choose({row,approve:false})} style={{padding:12,borderRadius:9,borderWidth:1,borderColor:colors.line}}><Text style={s.text}>Rechazar</Text></Pressable>
     </View>
    </>:row.status==="pending"?null:<Text style={s.muted}>Revisado: {row.reviewed?new Date(row.reviewed).toLocaleDateString():"—"} · {row.notes??"Sin notas"}</Text>}
   </View>)}
   <Text style={s.h3}>Historial de decisiones</Text>
   {history===null?<Text style={s.muted}>Historial no disponible.</Text>:history.length===0&&<Text style={s.muted}>Todavía no hay decisiones registradas.</Text>}
   {history?.map(item=><View key={item.request} style={[s.panel,{gap:5}]}><Text style={s.text}>{item.decision==="approved"?"Aprobada":"Rechazada"} · {new Date(item.at).toLocaleString()}</Text><Text style={s.muted}>Solicitud: {item.request}</Text><Text style={s.muted}>Revisor: {item.reviewer}</Text>{!!item.notes&&<Text style={s.muted}>Notas: {item.notes}</Text>}</View>)}
  </>}
 </ScrollView>
 {choice&&rows.includes(choice.row)&&<JobeenNoticeDialog visible title={choice.approve?"Aprobar identidad":"Rechazar solicitud"}
  description={choice.approve?"¿Confirmás que revisaste el documento y corresponde a esta persona?":"¿Confirmás el rechazo de esta solicitud?"}
  confirmLabel="Confirmar" onCancel={()=>choose(null)} onConfirm={confirm}/>}
 </SafeAreaView>;
}

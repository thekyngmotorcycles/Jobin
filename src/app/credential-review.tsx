import {JAdminGuard} from "../components/JAdminGuard";
import {useCallback,useState} from "react";
import {Text,TextInput,View} from "react-native";
import {Button,Chips,Notice,Screen,useUi} from "../components/ui";
import {ProfessionalStatus} from "../components/ProfessionalStatus";
import {CREDENTIAL_STATUS} from "../lib/professional-types";
import {openReview} from "../lib/jadmin-api";
import {useJAdminReview} from "../state/useJAdminReview";

export default function CredentialReview(){
 return <JAdminGuard kind="credentials"><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s,colors}=useUi();
 const [filter,setFilter]=useState<"pending"|"approved"|"rejected">("pending");
 const [reason,setReason]=useState("");
 const queue=useJAdminReview(useCallback(async()=>{
  const review=await openReview("credentials");
  return {filter,rows:await review.queue(filter)};
 },[filter]));
 const rows=queue.data?.filter===filter?queue.data.rows:[];
 return <Screen demo={false} title="Revisión de acreditaciones." subtitle="Acceso reservado al equipo de revisión documental.">
 {!!queue.notice&&<Notice text={queue.notice} onClose={queue.clear}/>}
 {!queue.data?<ProfessionalStatus loading={queue.loading} error={queue.error} retry={queue.reload}/>:<>
  <Chips values={["pending","approved","rejected"] as const} value={filter} onChange={setFilter} label="Estado de solicitudes"/>
  <View style={s.panel}><Text style={s.muted}>Hasta 200 solicitudes del estado seleccionado, en orden de llegada.</Text><Text style={s.h3}>Motivo de decisión</Text><TextInput accessibilityLabel="Motivo documentado de aprobación o rechazo" value={reason} onChangeText={setReason} multiline style={{padding:12,minHeight:80,color:colors.ink,borderColor:colors.line,borderWidth:1,borderRadius:10}}/>
  <Text style={s.muted}>Contrasta el documento con la autoridad emisora. En organizaciones, confirma también el tipo de institución y el alcance profesional solicitado.</Text></View>
  {rows.map(r=><View key={r.id} style={s.panel}>
   <Text style={s.h3}>{r.name} · {r.label}</Text><Text style={s.tag}>{CREDENTIAL_STATUS[r.status]}</Text><Text style={s.muted}>{r.request_kind==="organization"?"Acreditación de organización":"Licencia personal"}</Text>
   {r.document&&<Button secondary disabled={queue.busy} title="Abrir documento privado (enlace temporal)" onPress={()=>queue.open(r.document!)}/>}
   {!!r.reason&&<Text style={s.text}>{r.reason}</Text>}
   {r.decide&&<View style={{gap:8}}>
    <Button disabled={queue.busy} title={queue.busy?"Procesando…":"Aprobar"} onPress={()=>void queue.decide(()=>r.decide!(true,reason),"Acreditación aprobada.")}/>
    <Button secondary disabled={queue.busy} title="Rechazar" onPress={()=>void queue.decide(()=>r.decide!(false,reason),"Solicitud rechazada con motivo.")}/>
   </View>}
  </View>)}
  {rows.length===0&&<Text style={s.muted}>No hay solicitudes en este estado.</Text>}
 </>}
 </Screen>;
}

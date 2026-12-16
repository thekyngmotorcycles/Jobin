import {JAdminGuard} from "../components/JAdminGuard";
import {AdminField,JAdminFrame,ReviewPanes,ReviewRow,VerificationSelector} from "../components/JAdminFrame";
import {useCallback,useState} from "react";
import {Text,View} from "react-native";
import {Button,Chips,Notice,PageState,useUi} from "../components/ui";
import {ProfessionalStatus} from "../components/ProfessionalStatus";
import {CREDENTIAL_STATUS} from "../lib/professional-types";
import {openReview} from "../lib/jadmin-api";
import {useJAdminReview} from "../state/useJAdminReview";

export default function CredentialReview(){
 return <JAdminGuard kind="credentials"><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s}=useUi();
 const [filter,setFilter]=useState<"pending"|"approved"|"rejected">("pending");
 const [reason,setReason]=useState("");
 const [selected,setSelected]=useState<string|null>(null);
 const queue=useJAdminReview(useCallback(async()=>{
  const review=await openReview("credentials");
  return {filter,rows:await review.queue(filter)};
 },[filter]));
 const rows=queue.data?.filter===filter?queue.data.rows:[];
 const r=rows.find(row=>row.id===selected);
 function select(id:string|null){setSelected(id);setReason("");}
 const list=<>
  <Chips values={["pending","approved","rejected"] as const} value={filter} onChange={value=>{select(null);setFilter(value);}} label="Estado e historial" getLabel={v=>v==="pending"?"Pendientes":v==="approved"?"Aprobadas":"Rechazadas"}/>
  {(queue.loading||!!queue.error)&&<ProfessionalStatus loading={queue.loading} error={queue.error} retry={queue.reload}/>}
  {rows.map(item=><ReviewRow key={item.id} title={item.name+" · "+item.label} description={CREDENTIAL_STATUS[item.status]} selected={selected===item.id} onPress={()=>select(item.id)}/>)}
  {!queue.loading&&!queue.error&&queue.data?.filter===filter&&rows.length===0&&<PageState kind="empty" message="No hay solicitudes en este estado."/>}
 </>;
 const detail=r?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{r.name} · {r.label}</Text><Text style={s.tag}>{CREDENTIAL_STATUS[r.status]}</Text>
  <Text style={s.muted}>{r.request_kind==="organization"?"Acreditación de organización":"Licencia personal"}</Text>
  {r.document&&<Button secondary disabled={queue.busy} title="Abrir documento privado" onPress={()=>queue.open(r.document!)}/>}
  {!!r.reason&&<Text style={s.text}>{r.reason}</Text>}
  {r.decide&&<>
   <Text style={s.muted}>Contrasta el documento con la autoridad emisora. Para organizaciones, verifica también su tipo y alcance profesional.</Text>
   <AdminField label="Motivo documentado de aprobación o rechazo" value={reason} onChangeText={setReason} multiline/>
   <Button busy={queue.busy} title="Aprobar" onPress={()=>void queue.decide(()=>r.decide!(true,reason),"Acreditación aprobada.")}/>
   <Button secondary disabled={queue.busy} title="Rechazar" onPress={()=>void queue.decide(()=>r.decide!(false,reason),"Solicitud rechazada con motivo.")}/>
  </>}
 </View>:null;
 return <JAdminFrame title="Verificaciones" kind="credentials" onBack={detail?()=>select(null):undefined} toolbar={<VerificationSelector kind="credentials"/>}
  refresh={{title:"Actualizar solicitudes",disabled:queue.busy||queue.loading,onPress:()=>{select(null);queue.reload();}}}>
   <ReviewPanes list={list} detail={detail} onClose={()=>select(null)} notice={!!queue.notice&&<Notice text={queue.notice} onClose={queue.clear}/>}/>
 </JAdminFrame>;
}

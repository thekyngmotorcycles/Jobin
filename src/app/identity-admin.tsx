import {useCallback,useState} from "react";
import {Image,Text,View} from "react-native";
import {JAdminGuard} from "../components/JAdminGuard";
import {AdminField,JAdminFrame,ReviewPanes,ReviewRow,VerificationSelector} from "../components/JAdminFrame";
import {Button,Chips,Notice,PageState,useUi} from "../components/ui";
import {ProfessionalStatus} from "../components/ProfessionalStatus";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {openReview} from "../lib/jadmin-api";
import {useJAdminReview} from "../state/useJAdminReview";

const filters=["pending","approved","rejected","all","history"] as const;
const labels={pending:"Pendientes",approved:"Aprobadas",rejected:"Rechazadas",all:"Todas",history:"Historial"};
const documentLabels:Record<string,string>={passport:"Pasaporte",national_id:"Documento nacional de identidad",driver_license:"Licencia de conducir",residence_permit:"Permiso de residencia",ID:"Documento de identidad"};
type Request=Awaited<ReturnType<Awaited<ReturnType<typeof openReview<"identity">>>["queue"]>>[number];

export default function IdentityAdmin(){
 return <JAdminGuard kind="identity"><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s,colors}=useUi();
 const [filter,setFilter]=useState<(typeof filters)[number]>("pending");
 const [selected,setSelected]=useState<string|null>(null);
 const [notes,setNotes]=useState("");
 const [images,setImages]=useState<Record<string,string>>({});
 const [choice,choose]=useState<boolean|null>(null);
 const historyMode=filter==="history";
 const resource=useJAdminReview(useCallback(async()=>{
  const review=await openReview("identity");
  return historyMode?{rows:[],history:await review.history()}:{rows:await review.queue(),history:null};
 },[historyMode]));
 const rows=resource.data?.rows??[];
 const visible=rows.filter(row=>filter==="all"||row.status===filter);
 const row=visible.find(r=>r.id===selected);
 const history=resource.data?.history;
 const event=history?.find(r=>r.request===selected);

 function select(id:string|null){setSelected(id);setNotes("");setImages({});choose(null);}
 function confirm(){
  if(choice===null||!row?.decide)return;
  const action=row.decide,approve=choice;
  choose(null);
  void resource.decide(()=>action(approve,notes),"Decisión registrada.");
 }
 function status(row:Request){
  return row.status==="approved"?"Aprobada":row.status==="rejected"?"Rechazada":row.status==="pending"?"Pendiente":"Estado no disponible";
 }
 const list=<>
  <Chips values={filters} value={filter} onChange={value=>{select(null);setFilter(value);}} label="Estado de solicitudes" getLabel={value=>labels[value]}/>
  {(resource.loading||!!resource.error)&&<ProfessionalStatus loading={resource.loading} error={resource.error} retry={resource.reload}/>}
  {!resource.loading&&!resource.error&&!!resource.data&&(historyMode?<>{history?.map(item=><ReviewRow key={item.request} title={item.decision==="approved"?"Aprobada":"Rechazada"} description={new Date(item.at).toLocaleString()} selected={selected===item.request} onPress={()=>select(item.request)}/>)}{history?.length===0&&<PageState kind="empty" message="Todavía no hay decisiones registradas."/>}</>:<>
   {visible.map(item=><ReviewRow key={item.id} title={item.name} description={status(item)+" · "+new Date(item.submitted).toLocaleDateString()} selected={selected===item.id} onPress={()=>select(item.id)}/>)}
   {visible.length===0&&<PageState kind="empty" message="No hay solicitudes en esta categoría."/>}
  </>)}
 </>;
 const detail=row?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{row.name}</Text>
  <Text style={s.muted}>{row.country} · {documentLabels[row.documentType]??"Tipo de documento no indicado"} · {status(row)} · {new Date(row.submitted).toLocaleDateString()}</Text>
  <Text style={s.text}>Usuario: {row.user}</Text><Text style={s.muted}>Vencimiento declarado: {row.expires??"No indicado"}</Text>
  {row.flags.length>0&&<Text style={s.muted}>Alertas automáticas: {row.flags.join(", ")}</Text>}
  {(["front","back"] as const).map(side=>{
   const preview=row[side],key=row.id+side;
   return preview&&<View key={side} style={{gap:8}}>
    <Button secondary disabled={resource.busy} title={side==="front"?"Ver frente":"Ver reverso"} onPress={()=>resource.open(preview,url=>setImages(prev=>({...prev,[key]:url})))}/>
    {!!images[key]&&<Image source={{uri:images[key]}} resizeMode="contain" style={{height:220,width:"100%",backgroundColor:colors.paper}}/>}
   </View>;
  })}
  {row.removed&&<Text style={s.muted}>Las fotografías se eliminaron conforme al plazo de conservación. El historial se mantiene.</Text>}
  {row.decide?<><Text style={s.muted}>Comprueba legibilidad, vigencia y nombre. Es una revisión manual, no una validación gubernamental.</Text>
   <AdminField label="Notas de revisión" placeholder="Motivo o notas (opcional)" maxLength={2000} multiline value={notes} onChangeText={setNotes}/>
   <Button disabled={resource.busy} title="Aprobar" onPress={()=>choose(true)}/>
   <Button secondary disabled={resource.busy} title="Rechazar" onPress={()=>choose(false)}/>
  </>:row.status==="pending"?null:<Text style={s.muted}>Revisado: {row.reviewed?new Date(row.reviewed).toLocaleDateString():"—"} · {row.notes??"Sin notas"}</Text>}
 </View>:event?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{event.decision==="approved"?"Aprobada":"Rechazada"}</Text>
  <Text style={s.muted}>{new Date(event.at).toLocaleString()}</Text><Text style={s.text}>Solicitud: {event.request}</Text>
  <Text style={s.text}>Revisor: {event.reviewer}</Text>{!!event.notes&&<Text style={s.text}>Notas: {event.notes}</Text>}
 </View>:null;
 return <JAdminFrame title="Verificaciones" kind="identity" onBack={detail?()=>select(null):undefined} toolbar={<VerificationSelector kind="identity"/>}
  refresh={{title:"Actualizar solicitudes",disabled:resource.loading||resource.busy,onPress:()=>{select(null);resource.reload();}}}>
  <ReviewPanes list={list} detail={detail} onClose={()=>select(null)} notice={!!resource.notice&&<Notice text={resource.notice} onClose={resource.clear}/>}/>
  {choice!==null&&row&&<JobeenNoticeDialog visible title={choice?"Aprobar identidad":"Rechazar solicitud"}
   description={choice?"¿Confirmás que revisaste el documento y corresponde a esta persona?":"¿Confirmás el rechazo de esta solicitud?"}
   confirmLabel="Confirmar" onCancel={()=>choose(null)} onConfirm={confirm}/>}
 </JAdminFrame>;
}

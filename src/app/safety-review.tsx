import {JAdminGuard} from "../components/JAdminGuard";
import {AdminField,JAdminFrame,ReviewPanes,ReviewRow} from "../components/JAdminFrame";
import {useCallback,useState} from "react";
import {Pressable,Text,View} from "react-native";
import {openReview} from "../lib/jadmin-api";
import type {Category} from "../lib/jadmin-core";
import {Button,Chips,Notice,PageState,useUi} from "../components/ui";
import {ProfessionalStatus} from "../components/ProfessionalStatus";
import {SAFETY_LABELS} from "../lib/safety-api";
import {useJAdminReview} from "../state/useJAdminReview";

const sections=["general","reports","appeals","held"] as const;
const names={general:"Denuncias generales",reports:"Denuncias de empleador",appeals:"Apelaciones",held:"Hallazgos de baja confianza"};
const empty={general:"Sin denuncias generales abiertas.",reports:"Sin denuncias pendientes.",appeals:"Sin apelaciones pendientes.",held:"Sin hallazgos pendientes."};
const categories=["nudity","sexual_content","minors","blood","violence"] as const;

export default function SafetyReview(){
 return <JAdminGuard kind="moderation"><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s}=useUi();
 const [section,setSection]=useState<(typeof sections)[number]>("general");
 const [expanded,setExpanded]=useState(false);
 const [selected,setSelected]=useState<string|null>(null);
 const [reviewedAll,setReviewedAll]=useState(false);
 const [reason,setReason]=useState("");
 const [incidentTime,setIncidentTime]=useState("");
 const [category,setCategory]=useState<Category>("violence");
 const generalMode=section==="general";
 const resource=useJAdminReview(useCallback(async()=>{
  const review=await openReview("moderation");
  return generalMode?{general:await review.reports(),queue:null,mediaPending:false}:
    {general:null,queue:await review.queue(),mediaPending:review.mediaPreview==="pending"};
 },[generalMode]));
 const data=resource.data;
 function select(id:string|null){setSelected(id);setReason("");setIncidentTime("");setReviewedAll(false);setCategory("violence");}
 const general=section==="general"?data?.general?.find(r=>r.id===selected):null;
 const report=section==="reports"?data?.queue?.reports.find(r=>r.id===selected):null;
 const appeal=section==="appeals"?data?.queue?.appeals.find(r=>r.id===selected):null;
 const held=section==="held"?data?.queue?.held.find(r=>r.id===selected):null;
 const rows: {id:string;title:string;description?:string}[]|undefined=section==="general"?data?.general?.map(r=>({id:r.id,title:r.reason,description:new Date(r.created_at).toLocaleString()})):
  section==="reports"?data?.queue?.reports.map(r=>({id:r.id,title:r.description})):
  section==="appeals"?data?.queue?.appeals.map(r=>({id:r.id,title:r.reason})):data?.queue?.held.map(r=>({id:r.id,title:r.title}));
 const motive=<AdminField label="Motivo de decisión de moderación" value={reason} onChangeText={setReason} multiline/>;
 const mediaNote=data?.mediaPending?<Text style={s.muted}>La vista audiovisual no está disponible.</Text>:null;
 const detail=general?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{general.reason}</Text><Text style={s.muted}>{new Date(general.created_at).toLocaleString()} · {general.id}</Text>
  <Text style={s.muted}>Denuncia de solo consulta.</Text>
 </View>:report?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{report.description}</Text>
  <Text style={s.muted}>Una denuncia no demuestra suplantación. Contrasta las pruebas y la aprobación laboral. No puedes decidir sobre tu propio caso.</Text>
  {report.evidence&&<Button secondary disabled={resource.busy} title="Abrir prueba privada" onPress={()=>resource.open(report.evidence!)}/>}
  {report.preview&&<Button secondary disabled={resource.busy} title="Ver contenido" onPress={()=>resource.open(report.preview!)}/>}
  {mediaNote}{motive}
  <AdminField label="Momento de grabación verificado para el video" placeholder="YYYY-MM-DDTHH:mm:ssZ" value={incidentTime} onChangeText={setIncidentTime}/>
  <Text style={s.muted}>Publicar después de salir de una empresa no demuestra suplantación. La ausencia de un registro no prueba que no hubo empleo.</Text>
  <Button disabled={resource.busy} title="Confirmar suplantación" onPress={()=>void resource.decide(()=>report.decide(true,reason,incidentTime.trim()?new Date(incidentTime):undefined),"Decisión registrada.")}/>
  <Button secondary disabled={resource.busy} title="Desestimar denuncia" onPress={()=>void resource.decide(()=>report.decide(false,reason),"Denuncia desestimada.")}/>
 </View>:appeal?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{appeal.reason}</Text>{motive}
  <Button disabled={resource.busy} title="Aceptar apelación y recalcular sanción" onPress={()=>void resource.decide(()=>appeal.decide(true,reason),"Apelación aceptada. El contenido no se republica automáticamente.")}/>
  <Button secondary disabled={resource.busy} title="Rechazar apelación" onPress={()=>void resource.decide(()=>appeal.decide(false,reason),"Apelación resuelta.")}/>
 </View>:held?<View style={s.panel}>
  <Text accessibilityRole="header" style={s.h3}>{held.title}</Text>
  <Text style={s.muted}>Contenido fuera de publicación. No genera una sanción automática.</Text>
  {held.preview&&<Button secondary disabled={resource.busy} title="Abrir contenido para revisión privada" onPress={()=>resource.open(held.preview!)}/>}
  {mediaNote}{motive}
  <Chips values={categories} value={category} onChange={setCategory} label="Tipo de infracción" getLabel={value=>SAFETY_LABELS[value]}/>
  <Pressable accessibilityRole="checkbox" accessibilityState={{checked:reviewedAll}} onPress={()=>setReviewedAll(v=>!v)} style={{minHeight:48,justifyContent:"center"}}>
   <Text style={s.text}>{reviewedAll?"☑":"☐"} Revisé todo el contenido y las cinco categorías prohibidas.</Text>
  </Pressable>
  <Button secondary disabled={resource.busy||!held.preview} title="Descartar hallazgo tras revisión humana" onPress={()=>void resource.decide(()=>held.clear(reviewedAll,reason),"Revisión humana registrada. Un Live no se reinicia; el video aún requiere confirmación del proveedor.")}/>
  <Button disabled={resource.busy||!held.preview} title="Confirmar infracción tras revisar las pruebas" onPress={()=>void resource.decide(()=>held.confirm(category,reason),"Infracción confirmada.")}/>
 </View>:null;
 return <JAdminFrame title="Moderación" kind="moderation" onBack={detail?()=>select(null):undefined} toolbar={<>
   <Button secondary title={names[section]+" ▾"} label="Cambiar sección de moderación" onPress={()=>setExpanded(v=>!v)}/>
   {expanded&&<Chips values={sections} value={section} label="Secciones de moderación" getLabel={id=>names[id]} onChange={value=>{select(null);setExpanded(false);setSection(value);}}/>}
  </>} refresh={{title:"Actualizar expedientes",disabled:resource.loading||resource.busy,onPress:()=>{select(null);resource.reload();}}}>
   <ReviewPanes list={<>
    {(resource.loading||!!resource.error)&&<ProfessionalStatus loading={resource.loading} error={resource.error} retry={resource.reload}/>}
    {rows?.map(row=><ReviewRow key={row.id} title={row.title} description={row.description} selected={row.id===selected} onPress={()=>select(row.id)}/>)}
    {!resource.loading&&!resource.error&&rows?.length===0&&<PageState kind="empty" message={empty[section]}/>}
   </>} detail={detail} onClose={()=>select(null)} notice={!!resource.notice&&<Notice text={resource.notice} onClose={resource.clear}/>}/>
 </JAdminFrame>;
}

import {JAdminGuard} from "../components/JAdminGuard";
import { useState } from "react";
import { Pressable,Text,TextInput,View } from "react-native";
import {openReview} from "../lib/jadmin-api";
import type {Category} from "../lib/jadmin-core";
import { Button,Notice,Screen,useUi } from "../components/ui";
import { ProfessionalStatus } from "../components/ProfessionalStatus";
import { SAFETY_LABELS } from "../lib/safety-api";
import {useJAdminReview} from "../state/useJAdminReview";

async function loadModeration(){
 const review=await openReview("moderation");
 const [queue,general]=await Promise.all([review.queue(),review.reports().catch(()=>null)]);
 return {...queue,general,mediaPending:review.mediaPreview==="pending"};
}
export default function SafetyReview(){
 return <JAdminGuard kind="moderation"><AuthorizedReview/></JAdminGuard>;
}

function AuthorizedReview(){
 const {s,colors}=useUi();const resource=useJAdminReview(loadModeration);
 const [reviewedAll,setReviewedAll]=useState<Record<string,boolean>>({});const [reason,setReason]=useState("");const [incidentTime,setIncidentTime]=useState("");const [category,setCategory]=useState<Category>("violence");
 return <Screen demo={false} title="Revisión de seguridad." subtitle="Decisiones independientes, documentadas y verificadas en el servidor.">
 {!!resource.notice&&<Notice text={resource.notice} onClose={resource.clear}/>}
 {!resource.data?<ProfessionalStatus loading={resource.loading} error={resource.error} retry={resource.reload}/>:<>
  <View style={s.panel}><Text style={s.h3}>Motivo documentado de la decisión</Text><TextInput accessibilityLabel="Motivo de decisión de moderación" value={reason} onChangeText={setReason} multiline style={{color:colors.ink,borderColor:colors.line,borderWidth:1,padding:12,minHeight:90,borderRadius:10}}/>
  <TextInput accessibilityLabel="Momento de grabación verificado para el video" placeholder="Grabación verificada: YYYY-MM-DDTHH:mm:ssZ" placeholderTextColor={colors.muted} value={incidentTime} onChangeText={setIncidentTime} style={{color:colors.ink,borderColor:colors.line,borderWidth:1,padding:12,borderRadius:10}}/>
  <Text style={s.muted}>Para videos, verifica cuándo se grabaron: publicar después de salir de una empresa no demuestra suplantación. La ausencia de un registro tampoco prueba por sí sola que no existió empleo.</Text>
  <Text style={s.muted}>Una denuncia no demuestra suplantación. Revisa las pruebas y la aprobación laboral en el momento del contenido. No puedes resolver tu propio caso.</Text></View>
  <Text style={s.h2}>Denuncias generales</Text>
  {resource.data.general===null?<Text style={s.muted}>No se pudieron consultar las denuncias generales.</Text>:<>
   <Text style={s.muted}>Solo consulta de las primeras 100 denuncias abiertas.</Text>
   {resource.data.general.map(r=><View key={r.id} style={s.panel}><Text style={s.text}>{r.reason}</Text><Text style={s.muted}>{new Date(r.created_at).toLocaleString()} · {r.id}</Text></View>)}
   {!resource.data.general.length&&<Text style={s.muted}>Sin denuncias generales abiertas.</Text>}
  </>}
  {resource.data.mediaPending&&<Text style={s.muted}>Vista audiovisual pendiente de habilitación del servicio privado.</Text>}
  <Text style={s.h2}>Denuncias de empleador</Text>
  {resource.data.reports.map(r=><View key={r.id} style={s.panel}>
   <Text style={s.text}>{r.description}</Text>
   {r.evidence&&<Button secondary disabled={resource.busy} title="Abrir prueba privada" onPress={()=>resource.open(r.evidence!)}/>}
   {r.preview&&<Button secondary disabled={resource.busy} title="Ver contenido" onPress={()=>resource.open(r.preview!)}/>}
   <Button disabled={resource.busy} title="Confirmar suplantación" onPress={()=>void resource.decide(()=>r.decide(true,reason,incidentTime.trim()?new Date(incidentTime):undefined),"Decisión registrada.")}/>
   <Button disabled={resource.busy} secondary title="Desestimar denuncia" onPress={()=>void resource.decide(()=>r.decide(false,reason),"Denuncia desestimada.")}/>
  </View>)}
  {!resource.data.reports.length&&<Text style={s.muted}>Sin denuncias pendientes.</Text>}
  <Text style={s.h2}>Apelaciones</Text>
  {resource.data.appeals.map(a=><View key={a.id} style={s.panel}><Text style={s.text}>{a.reason}</Text>
   <Button disabled={resource.busy} title="Aceptar apelación y recalcular sanción" onPress={()=>void resource.decide(()=>a.decide(true,reason),"Apelación aceptada. El contenido no se republica automáticamente.")}/>
   <Button disabled={resource.busy} secondary title="Rechazar apelación" onPress={()=>void resource.decide(()=>a.decide(false,reason),"Apelación resuelta.")}/>
  </View>)}
  {!resource.data.appeals.length&&<Text style={s.muted}>Sin apelaciones pendientes.</Text>}
  <Text style={s.h2}>Hallazgos de baja confianza</Text>
  <Text style={s.muted}>Se mantienen fuera de publicación. No generan un strike automático.</Text>
  {resource.data.held.map(m=><View key={m.id} style={s.panel}><Text style={s.h3}>{m.title}</Text>
   {m.preview&&<Button secondary disabled={resource.busy} title="Abrir contenido para revisión privada" onPress={()=>resource.open(m.preview!)}/>}
   {(["nudity","sexual_content","minors","blood","violence"] as const).map(c=><Button key={c} secondary title={(category===c?"✓ ":"")+SAFETY_LABELS[c]} onPress={()=>setCategory(c)}/>)}
   <Pressable accessibilityRole="checkbox" accessibilityState={{checked:!!reviewedAll[m.id]}} onPress={()=>setReviewedAll(values=>({...values,[m.id]:!values[m.id]}))} style={{minHeight:44,justifyContent:"center"}}><Text style={s.text}>{reviewedAll[m.id]?"☑":"☐"} Revisé el contenido completo y las cinco categorías prohibidas.</Text></Pressable>
   <Button disabled={resource.busy||!m.preview} secondary title="Descartar hallazgo tras revisión humana" onPress={()=>void resource.decide(()=>m.clear(!!reviewedAll[m.id],reason),"Revisión humana registrada. Un Live no se reinicia; el video aún requiere confirmación del proveedor.")}/>
   <Button disabled={resource.busy||!m.preview} title="Confirmar infracción tras revisar las pruebas" onPress={()=>void resource.decide(()=>m.confirm(category,reason),"Infracción confirmada.")}/>
  </View>)}
 </>}
 </Screen>;
}

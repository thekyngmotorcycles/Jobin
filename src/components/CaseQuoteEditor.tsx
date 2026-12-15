import {useEffect,useRef,useState,type SetStateAction} from "react";
import {Text,TextInput,View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Button,PageState,useUi} from "./ui";
import {BottomSheet} from "./social-ui";
import {ManualQuoteEditor} from "./ManualQuoteEditor";
import type {QuoteDraft} from "../lib/quote-draft";
import type {CaseEditorContext,CaseQuoteEditorFlow,CaseQuoteReview} from "../lib/quote-case-editor-flow";
import type {PrivateQuoteLibraryRepository,WritablePrivateQuoteLibraryRepository} from "../lib/quote-library";
import {isCaseDraftDirty,preserveCaseDraftEdits,parseQuoteExpiryInput,canConfirmCaseQuoteReview} from "../lib/quote-case-editor-state";

type Props={flow:CaseQuoteEditorFlow;caseId:string;draftId:string;operationId:()=>string;onClose:()=>void;catalogRepository?:PrivateQuoteLibraryRepository;templateRepository?:WritablePrivateQuoteLibraryRepository};
/** Both entry points will supply the explicitly selected draft and the same
 * session-bound flow. Focus loss destroys editor memory; no transport is created here. */
export function CaseQuoteEditor(props:Props){
 const focused=useIsFocused();
 return focused?<SelectedCaseEditor {...props}/>:null;
}
function SelectedCaseEditor(props:Props){
 const {flow,caseId,draftId,onClose}=props;
 const [result,setResult]=useState<{flow:CaseQuoteEditorFlow;caseId:string;draftId:string;context:CaseEditorContext|null}|null>(null);
 useEffect(()=>{
  let active=true;setResult(null);
  void flow.open(caseId,draftId).then(context=>{if(active)setResult({flow,caseId,draftId,context});},()=>{if(active)setResult({flow,caseId,draftId,context:null});});
  return ()=>{active=false;};
 },[flow,caseId,draftId]);
 const current=result?.flow===flow&&result.caseId===caseId&&result.draftId===draftId?result:null;
 if(!current)return <PageState kind="loading"/>;
 if(!current.context)return <View style={{gap:12}}><PageState kind="info" message="Borrador no disponible."/><Button title="Cerrar" secondary onPress={onClose}/></View>;
 return <EditorSession key={caseId+":"+draftId} {...props} initial={current.context}/>;
}
function EditorSession({flow,initial,operationId,onClose,catalogRepository,templateRepository}:Props&{initial:CaseEditorContext}){
 const {s}=useUi();
 const [context,setContext]=useState(initial),[draft,setDraft]=useState(initial.draft);
 const [saving,setSaving]=useState(false),[unconfirmed,setUnconfirmed]=useState(false),[closeConfirm,setCloseConfirm]=useState(false);
 const [sendOpen,setSendOpen]=useState(false),[expiryInput,setExpiryInput]=useState(""),[prepared,setPrepared]=useState<CaseQuoteReview|null>(null);
 const [reviewError,setReviewError]=useState(false),[sentVersion,setSentVersion]=useState<number|null>(null),[sendUnknown,setSendUnknown]=useState(false);
 const pending=useRef(false),alive=useRef(true),blocked=useRef(false);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
 const dirty=isCaseDraftDirty(context,draft);
 function change(value:SetStateAction<QuoteDraft>){
  if(blocked.current||sendOpen)return;
  setDraft(old=>typeof value==="function"?value(old):value);
 }
 async function save(){
  if(pending.current||blocked.current||!dirty)return;
  pending.current=true;setSaving(true);
  const submitted=draft;
  try{
   const confirmed=await flow.save(context,submitted,operationId());
   if(alive.current){setContext(confirmed);setDraft(edited=>preserveCaseDraftEdits(edited,submitted,confirmed));}
  }catch{
   // A transport failure may have committed. Never blindly create another operation.
   blocked.current=true;if(alive.current)setUnconfirmed(true);
  }finally{pending.current=false;if(alive.current)setSaving(false);}
 }
 async function prepareSend(){
  const now=new Date().toISOString(),expiresAt=parseQuoteExpiryInput(expiryInput,now);
  if(pending.current||blocked.current||dirty||!expiresAt)return;
  pending.current=true;setSaving(true);setReviewError(false);setPrepared(null);
  try{const reviewed=await flow.review(context,operationId(),expiresAt,now);if(alive.current)setPrepared(reviewed);}
  catch{if(alive.current)setReviewError(true);}
  finally{pending.current=false;if(alive.current)setSaving(false);}
 }
 async function confirmSend(){
  if(pending.current||blocked.current||!prepared||!canConfirmCaseQuoteReview(context,draft,prepared,new Date().toISOString()))return;
  pending.current=true;setSaving(true);
  try{const confirmed=await flow.send(prepared);blocked.current=true;if(alive.current){setSentVersion(confirmed.version);setSendOpen(false);setPrepared(null);}}
  catch{blocked.current=true;if(alive.current){setSendUnknown(true);setSendOpen(false);setPrepared(null);}}
  finally{pending.current=false;if(alive.current)setSaving(false);}
 }
 function cancelSend(){if(pending.current)return;setSendOpen(false);setPrepared(null);setReviewError(false);setExpiryInput("");}
 function close(){
  if(pending.current)return;
  if(dirty&&!closeConfirm){setCloseConfirm(true);return;}
  onClose();
 }
 return <View style={{gap:12}}>
  {sendUnknown?<PageState kind="info" message="No se pudo confirmar el envío. Vuelve al expediente y consulta el historial antes de intentar otra operación."/>:sentVersion===null?<ManualQuoteEditor catalogRepository={catalogRepository} templateRepository={templateRepository} caseEditor={{draft,onChange:change,onSave:()=>{void save();},dirty,saving,unconfirmed,onRequestSend:()=>{if(!pending.current&&!blocked.current&&!dirty){setSendOpen(true);setCloseConfirm(false);}}}}/>:<PageState kind="info" message={"Presupuesto enviado · Versión "+sentVersion+". Vuelve al expediente para consultar su estado."}/>}
  {sendOpen&&<BottomSheet visible title="Confirmar presupuesto" onClose={cancelSend}>
   <View style={{gap:12}}>
    {!prepared?<><Text style={s.formLabel}>Vencimiento (UTC)</Text><TextInput accessibilityLabel="Vencimiento UTC" style={s.formInput} value={expiryInput} editable={!saving} maxLength={16} placeholder="AAAA-MM-DD HH:mm" onChangeText={setExpiryInput}/><Text style={s.muted}>Indica fecha y hora UTC. Debe ser posterior al momento actual y coherente con la vigencia escrita.</Text>
    {reviewError&&<PageState kind="error" message="No se pudo preparar la versión. Verifica el expediente y vuelve a intentarlo."/>}
    <Button title={saving?"Verificando…":"Revisar envío"} disabled={saving||!parseQuoteExpiryInput(expiryInput,new Date().toISOString())} onPress={()=>{void prepareSend();}}/></>:<>
    <Text style={s.h3}>Versión {prepared.latestVersion+1} · Cliente del expediente</Text>
    <Text style={s.muted}>Vence: {prepared.command.expiresAt.slice(0,16).replace("T"," ")} UTC</Text>
    {prepared.customer.lines.map(line=><View key={line.id} style={{gap:4}}><Text style={s.text}>{line.description}</Text><Text style={s.muted}>{line.quantity+" "+line.unit}{line.unitPrice!==undefined?" × "+line.unitPrice+" · "+line.amount:""}</Text></View>)}
    {prepared.customer.breakdown&&<><Text style={s.muted}>Subtotal: {prepared.customer.breakdown.subtotal}</Text><Text style={s.muted}>Descuento: {prepared.customer.breakdown.discount}</Text><Text style={s.muted}>Impuestos: {prepared.customer.breakdown.tax}</Text></>}
    <Text style={s.h3}>Total: {prepared.customer.total}</Text><Text style={s.text}>Garantía: {prepared.customer.warranty||"No indicada"}</Text><Text style={s.text}>Condiciones: {prepared.customer.conditions||"No indicadas"}</Text><Text style={s.text}>Vigencia: {prepared.customer.validity||"No indicada"}</Text>
    <Button title={saving?"Confirmando…":"Confirmar y enviar"} disabled={saving||!canConfirmCaseQuoteReview(context,draft,prepared,new Date().toISOString())} onPress={()=>{void confirmSend();}}/>
    </>}
    <Button title="Cancelar" secondary disabled={saving} onPress={cancelSend}/>
   </View>
  </BottomSheet>}
  {closeConfirm&&<PageState kind="info" message="Hay cambios sin confirmar. Si cierras, tendrás que volver a consultar el borrador."/>}
  <Button title={closeConfirm?"Cerrar sin guardar":"Cerrar"} secondary disabled={saving} onPress={close}/>
  {closeConfirm&&<Button title="Seguir editando" secondary onPress={()=>setCloseConfirm(false)}/>}
 </View>;
}

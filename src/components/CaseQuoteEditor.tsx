import {useEffect,useRef,useState,type SetStateAction} from "react";
import {View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Button,PageState} from "./ui";
import {ManualQuoteEditor} from "./ManualQuoteEditor";
import type {QuoteDraft} from "../lib/quote-draft";
import type {CaseEditorContext,CaseQuoteEditorFlow} from "../lib/quote-case-editor-flow";
import type {PrivateQuoteLibraryRepository} from "../lib/quote-library";
import {isCaseDraftDirty,preserveCaseDraftEdits} from "../lib/quote-case-editor-state";

type Props={flow:CaseQuoteEditorFlow;caseId:string;draftId:string;operationId:()=>string;onClose:()=>void;catalogRepository?:PrivateQuoteLibraryRepository};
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
function EditorSession({flow,initial,operationId,onClose,catalogRepository}:Props&{initial:CaseEditorContext}){
 const [context,setContext]=useState(initial),[draft,setDraft]=useState(initial.draft);
 const [saving,setSaving]=useState(false),[unconfirmed,setUnconfirmed]=useState(false),[closeConfirm,setCloseConfirm]=useState(false);
 const pending=useRef(false),alive=useRef(true),blocked=useRef(false);
 useEffect(()=>{alive.current=true;return ()=>{alive.current=false;};},[]);
 const dirty=isCaseDraftDirty(context,draft);
 function change(value:SetStateAction<QuoteDraft>){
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
 function close(){
  if(pending.current)return;
  if(dirty&&!closeConfirm){setCloseConfirm(true);return;}
  onClose();
 }
 return <View style={{gap:12}}>
  <ManualQuoteEditor catalogRepository={catalogRepository} caseEditor={{draft,onChange:change,onSave:()=>{void save();},dirty,saving,unconfirmed}}/>
  {closeConfirm&&<PageState kind="info" message="Hay cambios sin confirmar. Si cierras, tendrás que volver a consultar el borrador."/>}
  <Button title={closeConfirm?"Cerrar sin guardar":"Cerrar"} secondary disabled={saving} onPress={close}/>
  {closeConfirm&&<Button title="Seguir editando" secondary onPress={()=>setCloseConfirm(false)}/>}
 </View>;
}

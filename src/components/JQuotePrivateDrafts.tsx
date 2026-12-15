import {useEffect,useRef,useState} from "react";
import {Text,View} from "react-native";
import {ManualQuoteEditor} from "./ManualQuoteEditor";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {JobeenNoticeDialog} from "./JobeenNoticeDialog";
import {Button,PageState,useUi} from "./ui";
import type {loadLocalJQuoteWorkspace} from "../lib/jquote-runtime";
import {newJQuoteOperationId} from "../lib/jquote-local-config";
import {createQuoteEditorDraft,type QuoteDraft,type StoredQuoteDraft} from "../lib/quote-draft";
import type {DraftListRow} from "../lib/jquote-draft-list";

type Access=Awaited<ReturnType<typeof loadLocalJQuoteWorkspace>>;
export function JQuotePrivateDrafts({access}:{access:Access}){
 const {s}=useUi();
 const [rows,setRows]=useState<DraftListRow[]>([]),[cursor,setCursor]=useState<string|null>(null);
 const [opened,setOpened]=useState<{record:StoredQuoteDraft|null;draft:QuoteDraft;op:string}|null>(null);
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false),[error,setError]=useState(""),[confirm,setConfirm]=useState(false);
 const mounted=useRef(false),lock=useRef(false);
 const repository=access.workspace.drafts;
 async function run(work:()=>Promise<void>,failure:string){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");
  try{await work();}catch{if(mounted.current)setError(failure);}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 async function load(after:string|null){
  const page=await access.listDrafts(after);
  if(mounted.current){setRows(old=>after?[...old,...page.items]:page.items);setCursor(page.nextCursor);}
 }
 useEffect(()=>{
  mounted.current=true;
  // Loading is scoped to the mounted panel/editor only; no disk cache.
  let active=true;
  void access.listDrafts(null).then(page=>{
   if(active){setRows(page.items);setCursor(page.nextCursor);}
  },()=>{if(active)setError("No se pudieron verificar los borradores.");});
  return()=>{active=false;mounted.current=false;};
 },[access]);
 const dirty=!!opened&&JSON.stringify(opened.draft)!==JSON.stringify(opened.record?.draft??createQuoteEditorDraft());
 function close(){
  setOpened(null);setUncertain(false);setConfirm(false);
  void run(()=>load(null),"No se pudieron verificar los borradores.");
 }
 function save(){
  if(!opened||!dirty||uncertain)return;
  const saving=opened;
  void run(async()=>{
   try{
    const result=await repository.save(saving.record?
     {kind:"update",id:saving.record.id,expectedRevision:saving.record.revision,draft:saving.draft,operationId:saving.op}
     :{kind:"create",draft:saving.draft,operationId:saving.op});
    if(mounted.current)setOpened(old=>old&&{record:result,draft:old.draft,op:newJQuoteOperationId()});
   }catch(cause){if(mounted.current)setUncertain(true);throw cause;}
  },"No se pudo confirmar el guardado. Vuelve al listado para verificar.");
 }
 if(opened)return <View style={{gap:12}}>
  {!!error&&<Text accessibilityRole="alert" style={s.muted}>{error}</Text>}
  <Button title="Volver a borradores" secondary disabled={busy} onPress={()=>dirty&&!uncertain?setConfirm(true):close()}/>
  <ManualQuoteEditor key={opened.record?.id??"new"} independentDraft catalogRepository={access.workspace.library} templateRepository={access.workspace.library}
   caseEditor={{draft:opened.draft,dirty,saving:busy,unconfirmed:uncertain,onSave:save,onChange:value=>setOpened(old=>old&&({...old,draft:typeof value==="function"?value(old.draft):value}))}}/>
  {confirm&&<JobeenNoticeDialog visible title="Cambios sin guardar" description="Se conservará solo la última revisión guardada."
   confirmLabel="Salir sin guardar" onConfirm={close} onCancel={()=>setConfirm(false)}/>}
 </View>;
 return <View style={{gap:12}}>
  <Button title="Nuevo borrador" disabled={busy} onPress={()=>setOpened({record:null,draft:createQuoteEditorDraft(),op:newJQuoteOperationId()})}/>
  {!!error&&<PageState kind="error" message={error} actionLabel="Actualizar" onAction={()=>void run(()=>load(null),"No se pudieron verificar los borradores.")}/>}
  {rows.map(row=><SettingsMenuRow key={row.id} title={"Borrador "+row.id.slice(0,8)} description={"Revisión "+row.revision+" · "+new Date(row.updatedAt).toLocaleDateString()}
   icon="document-text-outline" disabled={busy} onPress={()=>void run(async()=>{
    const record=await repository.read(row.id);
    if(!record||record.draft.caseId)throw Error("Borrador no disponible en esta entrada.");
    if(mounted.current)setOpened({record,draft:record.draft,op:newJQuoteOperationId()});
   },"No se pudo abrir este borrador. Si está vinculado, ábrelo desde su expediente.")}/>)}
  {cursor&&<Button title="Cargar más" secondary disabled={busy} onPress={()=>void run(()=>load(cursor),"No se pudieron verificar los borradores.")}/>}
 </View>;
}

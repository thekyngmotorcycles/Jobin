import {useEffect,useState} from "react";
import {View} from "react-native";
import {Button,PageState} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {CaseQuoteEditor} from "./CaseQuoteEditor";
import {CaseDraftCreation} from "./CaseDraftCreation";
import type {CaseDraftCreationFlow} from "../lib/quote-case-draft-creation";
import type {CaseQuoteEditorFlow} from "../lib/quote-case-editor-flow";
import type {CaseDraftPickerRepository,CaseDraftSummary} from "../lib/quote-case-draft-picker";
import type {ServiceCase} from "../lib/service-case";
import type {PrivateQuoteLibraryRepository,WritablePrivateQuoteLibraryRepository} from "../lib/quote-library";
export type CaseEditorAccess={flow:CaseQuoteEditorFlow;drafts:CaseDraftPickerRepository;operationId:()=>string;catalogRepository?:PrivateQuoteLibraryRepository;templateRepository?:WritablePrivateQuoteLibraryRepository;creation?:CaseDraftCreationFlow};
type Props={access:CaseEditorAccess;caseRecord:ServiceCase;onClose:()=>void};
type Selection={access:CaseEditorAccess;caseId:string;draftId:string};
type Request={access:CaseEditorAccess;caseId:string;cursor:string|null;retry:number};
type Result={access:CaseEditorAccess;caseId:string;rows:CaseDraftSummary[];nextCursor:string|null;loading:boolean;error:boolean};
const PAGE_SIZE=20;
/** Shared selector; no fetching until explicitly opened, no writes until the
 * selected editor receives a user action. No fabricated client labels. */
export function CaseDraftPicker({access,caseRecord,onClose}:Props){
 const caseId=caseRecord.id;
 const [request,setRequest]=useState<Request|null>(null),[result,setResult]=useState<Result|null>(null),[selected,setSelected]=useState<Selection|null>(null);
 const [creating,setCreating]=useState<{access:CaseEditorAccess;caseId:string}|null>(null);
 const currentCreation=creating?.access===access&&creating.caseId===caseId?creating:null;
 const activeRequest=request?.access===access&&request.caseId===caseId?request:null;
 const cursor=activeRequest?.cursor??null,retry=activeRequest?.retry??0;
 const currentSelection=selected?.access===access&&selected.caseId===caseId?selected:null;
 useEffect(()=>{
  if(currentSelection||currentCreation)return;
  let active=true;
  setResult(old=>({access,caseId,rows:cursor!==null&&old?.access===access&&old.caseId===caseId?old.rows:[],nextCursor:null,loading:true,error:false}));
  void access.drafts.list(caseRecord,cursor,PAGE_SIZE).then(page=>{
   if(active)setResult(old=>{
    const rows=cursor!==null&&old?.access===access&&old.caseId===caseId?old.rows:[];
    const merged=new Map(rows.map(row=>[row.id,row]));for(const row of page.items)merged.set(row.id,row);
    return {access,caseId,rows:[...merged.values()],nextCursor:page.nextCursor,loading:false,error:false};
   });
  },()=>{if(active)setResult({access,caseId,rows:[],nextCursor:null,loading:false,error:true});});
  return ()=>{active=false;};
 },[access,caseRecord,caseId,cursor,retry,currentSelection,currentCreation]);
 const current=result?.access===access&&result.caseId===caseId?result:null;
 if(currentSelection)return <CaseQuoteEditor key={currentSelection.draftId} flow={access.flow} caseId={caseId} draftId={currentSelection.draftId} operationId={access.operationId} catalogRepository={access.catalogRepository} templateRepository={access.templateRepository} onClose={()=>{setSelected(null);setRequest({access,caseId,cursor:null,retry:retry+1});}}/>;
 if(currentCreation&&access.creation)return <CaseDraftCreation flow={access.creation} caseId={caseId} operationId={access.operationId} onCreated={draftId=>{setCreating(null);setSelected({access,caseId,draftId});}} onBack={()=>{setCreating(null);setRequest({access,caseId,cursor:null,retry:retry+1});}}/>;
 return <View style={{gap:12}}>
  {!current?<PageState kind="loading"/>:current.error?<PageState kind="error" message="No se pudieron verificar los borradores." actionLabel="Reintentar" onAction={()=>setRequest({access,caseId,cursor:null,retry:retry+1})}/>:<>
   {current.rows.map(row=><SettingsMenuRow key={row.id} title={"Borrador "+row.id.slice(-8)} value={row.binding==="case"?"Vinculado":"Sin vincular"} description={"Actualizado "+row.updatedAt.slice(0,10)+" · Rev. "+row.revision} icon="document-text-outline" onPress={()=>setSelected({access,caseId,draftId:row.id})}/>)}
   {current.loading?<PageState kind="loading"/>:current.rows.length===0?<PageState kind="info" message="No hay borradores disponibles para este expediente."/>:null}
   {!current.loading&&current.nextCursor!==null&&<Button title="Cargar más" secondary onPress={()=>setRequest({access,caseId,cursor:current.nextCursor,retry})}/>}
  </>}
  {access.creation&&current&&!current.loading&&!current.error&&<Button title="Nuevo borrador" onPress={()=>setCreating({access,caseId})}/>}
  <Button title="Volver a presupuestos" secondary onPress={onClose}/>
 </View>;
}

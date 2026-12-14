import {useEffect,useRef,useState} from "react";
import {View} from "react-native";
import {Button,PageState} from "./ui";
import type {CaseDraftCreationFlow} from "../lib/quote-case-draft-creation";
type Props={flow:CaseDraftCreationFlow;caseId:string;operationId:()=>string;onCreated:(id:string)=>void;onBack:()=>void};
/** User explicitly creates one draft; if uncertain, retain its operation ID
 * for explicit recovery and never silently create another one.
 */
export function CaseDraftCreation({flow,caseId,operationId,onCreated,onBack}:Props){
 const [busy,setBusy]=useState(false),[uncertain,setUncertain]=useState(false);
 const operation=useRef<string|null>(null),pending=useRef(false),generation=useRef(0);
 useEffect(()=>{
  generation.current++;operation.current=null;pending.current=false;setBusy(false);setUncertain(false);
  return ()=>{generation.current++;};
 },[flow,caseId]);
 async function create(){
  if(pending.current)return;
  const token=generation.current;pending.current=true;setBusy(true);
  try{
   const op=operation.current??operationId();operation.current=op;
   const stored=await flow.create(caseId,op);
   if(generation.current===token)onCreated(stored.id);
  }catch{if(generation.current===token)setUncertain(true);}
  finally{if(generation.current===token){pending.current=false;setBusy(false);}}
 }
 return <View style={{gap:12}}>
  <PageState kind="info" message={uncertain?"No se pudo confirmar la creación. Reintentar utiliza la misma operación; también puedes volver a la lista para buscar el borrador.":"Crea un borrador privado vacío. Podrás editarlo y guardarlo en este expediente; no se enviará al cliente."}/>
  <Button title={busy?"Verificando…":uncertain?"Reintentar misma creación":"Crear borrador"} disabled={busy} onPress={()=>{void create();}}/>
  <Button title="Volver a borradores" secondary disabled={busy} onPress={onBack}/>
 </View>;
}

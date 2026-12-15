import {useCallback,useEffect,useRef,useState} from "react";
import type {CatalogModule} from "../lib/adaptive-catalog";
import {createPrivateCatalog,parsePrivateCatalog,type PrivateCatalog,type WritablePrivateQuoteLibraryRepository} from "../lib/quote-library";
import {newJQuoteOperationId} from "../lib/jquote-local-config";

type ModuleRecord={revision:number;loaded:boolean;count:number;value:CatalogModule};
type Snapshot={catalog:PrivateCatalog;settingsRevision:number;modules:Map<number,ModuleRecord>};
const eq=(a:unknown,b:unknown)=>JSON.stringify(a)===JSON.stringify(b);

export function useJQuoteCatalog(repository?:WritablePrivateQuoteLibraryRepository){
 const [catalog,setCatalog]=useState(createPrivateCatalog);
 const [baseline,setBaseline]=useState<Snapshot|null>(null);
 const [loading,setLoading]=useState(!!repository),[busy,setBusy]=useState(false),[invalid,setInvalid]=useState(false),[error,setError]=useState("");
 const mounted=useRef(false),lock=useRef(false),generation=useRef(0);
 const load=useCallback(async()=>{
  if(!repository)return;
  const revision=++generation.current;
  const active=()=>mounted.current&&generation.current===revision;
  setLoading(true);setBaseline(null);setError("");
  try{
   const [settings,page]=await Promise.all([repository.readSettings(),repository.listModules(null,32)]);
   if(!active())return;
   const order=new Map(settings.value.moduleOrder.map((id,index)=>[id,index]));
   const items=[...page.items].sort((a,b)=>(order.get(a.id)??32)-(order.get(b.id)??32));
   const modules=new Map<number,ModuleRecord>(items.map(({revision,entryCount,...summary})=>[summary.id,{revision,count:entryCount,loaded:false,value:{...summary,entries:[]}}]));
   const current={enabled:settings.value.enabled,rules:settings.value.rules,modules:[...modules.values()].map(item=>item.value)};
   setCatalog(current);
   setBaseline({catalog:current,settingsRevision:settings.revision,modules});setInvalid(false);
  }catch{if(active())setError("No se pudo verificar el catálogo.");}
  finally{if(active())setLoading(false);}
 },[repository]);
 useEffect(()=>{mounted.current=true;void load();return()=>{mounted.current=false;};},[load]);
 async function hydrate(id:number){
  if(!repository)return true;
  if(!baseline||invalid||lock.current)return false;
  const expected=baseline.modules.get(id);
  if(!expected||expected.loaded)return true;
  lock.current=true;setBusy(true);setError("");
  const revision=generation.current;
  const active=()=>mounted.current&&generation.current===revision;
  try{
   const record=await repository.readModule(id);
   if(!active())return false;
   if(!record||record.revision!==expected.revision)throw Error("El módulo cambió.");
   const replace=(current:PrivateCatalog)=>({...current,modules:current.modules.map(m=>m.id===id?record.value:m)});
   setCatalog(replace);
   setBaseline(old=>old?{...old,catalog:replace(old.catalog),modules:new Map(old.modules).set(id,{revision:record.revision,count:record.value.entries.length,loaded:true,value:record.value})}:null);
   return true;
  }catch{
   if(active()){setInvalid(true);setError("El módulo cambió o no pudo verificarse. Vuelve a cargar el catálogo.");}
   return false;
  }finally{lock.current=false;if(active())setBusy(false);}
 }
 const dirty=!!repository&&!!baseline&&!eq(catalog,baseline.catalog);
 async function save(){
  if(!repository||!baseline||!dirty||invalid||lock.current)return false;
  const candidate=parsePrivateCatalog(catalog);
  if(!candidate){setError("Revisa los datos del catálogo.");return false;}
  lock.current=true;setBusy(true);setError("");
  const revision=generation.current;
  const active=()=>mounted.current&&generation.current===revision;
  try{
   const modules=new Map(baseline.modules);
   const nextIds=new Set(candidate.modules.map(m=>m.id));
   for(const current of candidate.modules){
    const prior=modules.get(current.id);
    if(prior&&eq(current,prior.value))continue;
    // A summary does not authorize overwriting the entries it omitted.
    if(prior&&!prior.loaded)throw Error("Módulo sin verificar.");
    const result=await repository.save({kind:"module",item:String(current.id),expectedRevision:prior?.revision??0,operationId:newJQuoteOperationId(),value:current});
    if(!active())return false;
    modules.set(current.id,{revision:result.revision,loaded:true,count:current.entries.length,value:current});
   }
   for(const [id,prior] of modules){
    if(nextIds.has(id))continue;
    if(!prior.loaded||prior.count!==0)throw Error("Módulo no vacío o sin verificar.");
    if(!await repository.remove({kind:"module",item:String(id),expectedRevision:prior.revision,operationId:newJQuoteOperationId()}))throw Error("No se confirmó la eliminación.");
    if(!active())return false;
    modules.delete(id);
   }
   const settings={enabled:candidate.enabled,rules:candidate.rules,moduleOrder:candidate.modules.map(m=>m.id)};
   const old={enabled:baseline.catalog.enabled,rules:baseline.catalog.rules,moduleOrder:baseline.catalog.modules.map(m=>m.id)};
   const settingsRevision=eq(old,settings)?baseline.settingsRevision:(await repository.save({kind:"settings",item:"settings",expectedRevision:baseline.settingsRevision,operationId:newJQuoteOperationId(),value:settings})).revision;
   if(!active())return false;
   setBaseline({catalog:candidate,settingsRevision,modules});
   setCatalog(current=>eq(current,catalog)?candidate:current);
   return true;
  }catch{
   if(active()){setInvalid(true);setError("No se confirmó todo el guardado. Vuelve a cargar para comprobar qué cambios se guardaron.");}
   return false;
  }finally{lock.current=false;if(active())setBusy(false);}
 }
 return {catalog,setCatalog,baseline,loading,busy,invalid,error,hydrate,dirty,save,load,
  count:(m:CatalogModule)=>baseline?.modules.get(m.id)?.loaded===false?baseline.modules.get(m.id)?.count??0:m.entries.length};
}

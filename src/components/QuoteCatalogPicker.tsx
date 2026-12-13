import {useEffect,useState} from "react";
import {Text,View} from "react-native";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {Button,Chips,PageState,useUi} from "./ui";
import {QUOTE_UNITS,type QuoteCurrency,type QuoteUnit,type QuoteLine} from "../lib/manual-quote";
import type {CatalogModule} from "../lib/adaptive-catalog";
import type {CatalogModuleSummary,PrivateQuoteLibraryRepository} from "../lib/quote-library";
import {loadQuoteCatalogPicker,loadQuoteCatalogModule,selectQuoteCatalogEntry} from "../lib/quote-catalog-picker";

type Props={repository:PrivateQuoteLibraryRepository;currency:QuoteCurrency;lineId:number;onSelect:(line:QuoteLine)=>void;onClose:()=>void};
/** One sheet, existing components. Mounted on demand; no transport or global cache here. */
export function QuoteCatalogPicker({repository,currency,lineId,onSelect,onClose}:Props){
 const {s}=useUi();
 const [list,setList]=useState<{enabled:boolean;modules:CatalogModuleSummary[]}|null>(null);
 const [moduleId,setModuleId]=useState<number|null>(null),[module,setModule]=useState<CatalogModule|null>(null);
 const [entryId,setEntryId]=useState<number|null>(null),[unit,setUnit]=useState<QuoteUnit|null>(null);
 const [error,setError]=useState(false),[retry,setRetry]=useState(0);
 useEffect(()=>{
  let active=true;setList(null);setModuleId(null);setModule(null);setEntryId(null);setUnit(null);setError(false);
  void loadQuoteCatalogPicker(repository).then(value=>{if(active)setList(value);},()=>{if(active)setError(true);});
  return ()=>{active=false;};
 },[repository,retry]);
 useEffect(()=>{
  let active=true;setModule(null);setEntryId(null);setUnit(null);
  if(moduleId===null)return;
  setError(false);
  void loadQuoteCatalogModule(repository,moduleId).then(value=>{if(active){if(value)setModule(value);else setError(true);}},()=>{if(active)setError(true);});
  return ()=>{active=false;};
 },[repository,moduleId]);
 const line=module&&entryId!==null&&unit!==null?selectQuoteCatalogEntry(module,entryId,lineId,unit,currency):null;
 return <BottomSheet visible title="Catálogo privado" onClose={onClose}><View style={{gap:12}}>
  {error?<PageState kind="error" message="No se pudo verificar el catálogo. Vuelve a intentarlo." actionLabel="Reintentar" onAction={()=>setRetry(n=>n+1)}/>:!list?<PageState kind="loading"/>:!list.enabled?<PageState kind="info" title="Catálogo desactivado" message="Activa tu catálogo desde Presupuestos."/>:moduleId===null?<>
   <Text style={s.muted}>Selecciona un módulo. Solo se cargan sus elementos al abrirlo.</Text>
   {!list.modules.length&&<PageState kind="info" message="No hay módulos activos."/>}
   {list.modules.map(m=><SettingsMenuRow key={m.id} title={m.name} value={String(m.entryCount)} icon="folder-outline" onPress={()=>setModuleId(m.id)}/>)}
  </>:!module?<PageState kind="loading"/>:<>
   <Button title="Módulos" secondary onPress={()=>{setModuleId(null);setModule(null);setEntryId(null);setUnit(null);}}/>
   <Text style={s.h3}>{module.name}</Text>
   {!module.entries.length&&<PageState kind="info" message="Sin elementos."/>}
   {module.entries.map(entry=><SettingsMenuRow key={entry.id} title={entry.name} value={entryId===entry.id?"Seleccionado":undefined} icon="document-text-outline" onPress={()=>{setEntryId(entry.id);setUnit(null);}}/>)}
   {entryId!==null&&<><Text style={s.formLabel}>Unidad de medida</Text>
    <Chips<QuoteUnit|""> label="Unidad de medida" values={QUOTE_UNITS} value={unit??""} onChange={value=>setUnit(value||null)}/>
    <Button title="Revisar partida" disabled={!line} onPress={()=>{if(line)onSelect(line);}}/>
   </>}
  </>}
  <Button title="Cerrar" secondary onPress={onClose}/>
 </View></BottomSheet>;
}

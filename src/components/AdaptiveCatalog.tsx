import {useMemo,useRef,useState,type SetStateAction} from "react";
import {Pressable,Text,TextInput,View,Switch} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {useIsFocused} from "@react-navigation/native";
import {BottomSheet} from "./social-ui";
import {JobeenActionDialog,type JobeenMenuAction} from "./JobeenActionDialog";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {QuotePriceEye} from "./QuotePriceEye";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {Button,Chips,PageState,useUi} from "./ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {useProfessionalData} from "../state/useProfessionalData";
import {loadCatalog} from "../lib/professional-api";
import type {MessageScope} from "../lib/message-session";
import type {ProfessionalCatalog} from "../lib/professional-types";
import {QUOTE_CURRENCIES,quotePrice} from "../lib/manual-quote";
import {CATALOG_FIELDS,BASIC_FIELDS,PRICE_MODES,PRICE_LABELS,VISIBILITIES,VISIBILITY_LABELS,MAX_MODULES,MAX_ENTRIES,catalogName,knownCategory,suggestedTemplates,canDeleteModule,reorderModules,publishedPreview,type CatalogModule,type CatalogEntry,type CatalogField,type PriceMode,type CatalogVisibility} from "../lib/adaptive-catalog";
import {type WritablePrivateQuoteLibraryRepository,setPrivateCatalogEnabled,savePrivateCatalogModule,savePrivateCatalogEntry,nextCatalogId} from "../lib/quote-library";
import {useJQuoteCatalog} from "./useJQuoteCatalog";
import {newJQuoteOperationId} from "../lib/jquote-local-config";
type Tab="catalog"|"rules"|"published";
const tabs:readonly {id:Tab;label:string}[]=[{id:"catalog",label:"Catálogo"},{id:"rules",label:"Reglas"},{id:"published",label:"Publicados"}];
const emptyEntry=(id:number):CatalogEntry=>({id,name:"",values:{},mode:"custom",currency:"USD",visibility:"private",humanReview:true,showQuotePrice:false,showPublicPrice:false});
function Field({label,value,onChange,max=160,multiline=false,numeric=false}:{label:string;value:string;onChange:(v:string)=>void;max?:number;multiline?:boolean;numeric?:boolean}){
 const {s,colors}=useUi();
 return <View style={{gap:4}}><Text style={s.formLabel}>{label}</Text><TextInput accessibilityLabel={label} value={value} onChangeText={onChange} maxLength={max} placeholderTextColor={colors.muted} multiline={multiline} keyboardType={numeric?"decimal-pad":"default"} style={[s.formInput,multiline&&{minHeight:72,textAlignVertical:"top"}]}/></View>;
}
function Toggle({label,checked,onChange}:{label:string;checked:boolean;onChange:(v:boolean)=>void}){
 const {s,colors}=useUi();
 return <View style={{flexDirection:"row",alignItems:"center",minHeight:JOBEEN_CONTROL.touchTarget,gap:10}}><Text style={[s.text,{flex:1}]}>{label}</Text><Switch accessibilityLabel={label} value={checked} onValueChange={onChange} trackColor={{true:colors.primary,false:colors.outline}}/></View>;
}
function ModuleForm({module,onSave,onClose,fieldsOnly=false}:{module:CatalogModule;onSave:(m:CatalogModule)=>void;onClose:()=>void;fieldsOnly?:boolean}){
 const {s}=useUi();const [name,setName]=useState(module.name),[fields,setFields]=useState(module.fields);
 return <BottomSheet visible title={fieldsOnly?"Campos":"Módulo"} onClose={onClose}><View style={{gap:10}}>
  {!fieldsOnly&&<Field label="Nombre" max={48} value={name} onChange={setName}/>}
  <Text style={s.h3}>Campos</Text>
  {CATALOG_FIELDS.map(field=><Toggle key={field.id} label={field.label} checked={fields.includes(field.id)} onChange={v=>setFields(old=>v?[...old,field.id]:old.filter(id=>id!==field.id))}/>)}
  <Text style={s.muted}>Ocultar un campo no borra sus valores. Los costes internos siempre son privados.</Text>
  <Button title="Guardar" disabled={!catalogName(name)} onPress={()=>{const value=catalogName(name);if(value)onSave({...module,name:value,fields});}}/>
  <Button title="Cancelar" secondary onPress={onClose}/>
 </View></BottomSheet>;
}
function EntryForm({module,entry,onSave,onClose}:{module:CatalogModule;entry:CatalogEntry;onSave:(e:CatalogEntry)=>void;onClose:()=>void}){
 const {s}=useUi();const [draft,setDraft]=useState(entry);
 const priced=module.fields.includes("price");
 const needsPrice=priced&&!["free","custom","commission"].includes(draft.mode);
 const valid=!!catalogName(draft.name,100)&&(!needsPrice||quotePrice(draft.values.price??"")!==null);
 const setValue=(id:CatalogField,value:string)=>setDraft(old=>({...old,values:{...old.values,[id]:value}}));
 return <BottomSheet visible title="Elemento" onClose={onClose}><View style={{gap:10}}>
  <Field label="Nombre" max={100} value={draft.name} onChange={name=>setDraft(old=>({...old,name}))}/>
  {priced&&<><Text style={s.formLabel}>Modalidad</Text><Chips<PriceMode> label="Modalidad" values={PRICE_MODES} value={draft.mode} onChange={mode=>setDraft(old=>({...old,mode}))} getLabel={v=>PRICE_LABELS[v]}/>
   {needsPrice&&<><Text style={s.formLabel}>Moneda</Text><Chips label="Moneda" values={QUOTE_CURRENCIES} value={QUOTE_CURRENCIES.find(c=>c===draft.currency)??"USD"} onChange={currency=>setDraft(old=>({...old,currency}))}/><Field label="Precio" max={12} numeric value={draft.values.price??""} onChange={v=>setValue("price",v)}/></>}
   {draft.mode==="commission"&&<Text style={s.muted}>Modalidad de ejemplo. Requiere revisión legal y humana antes de operar; no calcula comisiones.</Text>}</>}
  {CATALOG_FIELDS.filter(field=>field.id!=="price"&&module.fields.includes(field.id)).map(field=><Field key={field.id} label={field.label} max={500} multiline value={draft.values[field.id]??""} onChange={v=>setValue(field.id,v)}/>)}
  {priced&&<><Text style={s.h3}>Precios</Text><View style={{flexDirection:"row",alignItems:"center"}}><Text style={[s.text,{flex:1}]}>Presupuesto</Text><QuotePriceEye visible={draft.showQuotePrice===true} label="precio en presupuesto" onPress={()=>setDraft(old=>({...old,showQuotePrice:old.showQuotePrice!==true}))}/></View><View style={{flexDirection:"row",alignItems:"center"}}><Text style={[s.text,{flex:1}]}>Publicación</Text><QuotePriceEye visible={draft.showPublicPrice===true} label="precio en publicación" onPress={()=>setDraft(old=>({...old,showPublicPrice:old.showPublicPrice!==true}))}/></View><Text style={s.muted}>Preferencias independientes. El borrador puede cambiarlas; publicar requiere permisos y revisión.</Text></>}
  <Text style={s.h3}>Visibilidad</Text><Chips<CatalogVisibility> label="Visibilidad" values={VISIBILITIES} value={draft.visibility} onChange={visibility=>setDraft(old=>({...old,visibility}))} getLabel={v=>VISIBILITY_LABELS[v]}/>
  <Toggle label="Aprobación humana" checked={draft.humanReview} onChange={humanReview=>setDraft(old=>({...old,humanReview}))}/>
  <Text style={s.muted}>Solo una configuración de ejemplo; no se comparte ni publica nada.</Text>
  <Button title="Guardar" disabled={!valid} onPress={()=>{if(valid)onSave({...draft,name:draft.name.trim()});}}/>
  <Button title="Cancelar" secondary onPress={onClose}/>
 </View></BottomSheet>;
}
export function AdaptiveCatalog({scope,professionCodes,initialTab,repository}:{scope:MessageScope;professionCodes:readonly string[];initialTab:Tab;repository?:WritablePrivateQuoteLibraryRepository}){
 const focused=useIsFocused();
 return focused?<CatalogLoader scope={scope} professionCodes={professionCodes} initialTab={initialTab} repository={repository}/>:null;
}
function CatalogLoader({scope,professionCodes,initialTab,repository}:{scope:MessageScope;professionCodes:readonly string[];initialTab:Tab;repository?:WritablePrivateQuoteLibraryRepository}){
 const resource=useProfessionalData(loadCatalog,false,true);
 if(resource.loading)return <PageState kind="loading"/>;
 if(resource.error)return <PageState kind="error" message="No se pudo cargar el catálogo de categorías." actionLabel="Reintentar" onAction={resource.reload}/>;
 if(!resource.data||resource.scope?.owner!==scope.owner||resource.scope.session!==scope.session)return <PageState kind="info" message="No se pudo verificar la sesión." actionLabel="Reintentar" onAction={resource.reload}/>;
 return <CatalogPreview catalog={resource.data} professionCodes={professionCodes} initialTab={initialTab} repository={repository}/>;
}
type Sheet={kind:"module"|"fields";module:CatalogModule}|{kind:"entry";module:CatalogModule;entry:CatalogEntry}|{kind:"suggestions"}|{kind:"rename"|"order"|"delete";module:CatalogModule};
function CatalogPreview({catalog,professionCodes,initialTab,repository}:{catalog:ProfessionalCatalog;professionCodes:readonly string[];initialTab:Tab;repository?:WritablePrivateQuoteLibraryRepository}){
 const {s,colors}=useUi();const [tab,setTab]=useState<Tab>(initialTab);
 const persistence=useJQuoteCatalog(repository);
 const {catalog:privateCatalog,setCatalog:setPrivateCatalog}=persistence;
 const {enabled,modules,rules}=privateCatalog;
 const setEnabled=(value:boolean)=>setPrivateCatalog(old=>setPrivateCatalogEnabled(old,value));
 const setModules=(value:SetStateAction<CatalogModule[]>)=>setPrivateCatalog(old=>({...old,modules:typeof value==="function"?value(old.modules):value}));
 const setRules=(value:string)=>setPrivateCatalog(old=>({...old,rules:value}));
 const [expanded,setExpanded]=useState<number|null>(null);
 const [search,setSearch]=useState(""),[archived,setArchived]=useState(false),[menu,setMenu]=useState<number|null>(null),[sheet,setSheet]=useState<Sheet|null>(null);
 const [selected,setSelected]=useState<string[]>(()=>[...new Set(catalog.professions.filter(p=>professionCodes.includes(p.code)&&knownCategory(p.category)).map(p=>p.category))]);
 const [categoryQuery,setCategoryQuery]=useState("");
 const next=useRef(nextCatalogId(modules)),id=()=>repository?Math.max(1,parseInt(newJQuoteOperationId().replace(/-/g,"").slice(0,13),16)):next.current++;
 const suggestions=useMemo(()=>suggestedTemplates(selected),[selected]);
 const available=suggestions.filter(t=>!modules.some(m=>m.templateKey===t.key));
 const active=modules.filter(m=>m.archived===archived);
 const query=search.trim().toLocaleLowerCase();
 const shown=active.filter(m=>!query||m.name.toLocaleLowerCase().includes(query)||m.entries.some(e=>e.name.toLocaleLowerCase().includes(query)));
 const target=modules.find(m=>m.id===menu);
 function replace(module:CatalogModule){setModules(old=>old.map(m=>m.id===module.id?module:m));}
 function saveModule(module:CatalogModule){setPrivateCatalog(old=>savePrivateCatalogModule(old,module));setSheet(null);}
 function openSheet(value:Sheet){setMenu(null);setSheet(value);}
 function toggleArchive(module:CatalogModule){replace({...module,archived:!module.archived});setExpanded(null);setMenu(null);}
 function addSuggestions(){const additions=available.slice(0,Math.max(0,MAX_MODULES-modules.length)).map(t=>({id:id(),name:t.name,fields:t.fields,archived:false,templateKey:t.key,entries:[]}));setModules(old=>[...old,...additions]);setArchived(false);setSheet(null);}
 function saveEntry(module:CatalogModule,entry:CatalogEntry){setPrivateCatalog(old=>savePrivateCatalogEntry(old,module.id,entry));setSheet(null);}
 const actions:JobeenMenuAction[]=target?[
  {label:"Renombrar",icon:"pencil-outline",onPress:()=>openSheet({kind:"rename",module:target})},
  {label:"Campos",icon:"options-outline",onPress:()=>openSheet({kind:"fields",module:target})},
  {label:"Ordenar",icon:"swap-vertical-outline",onPress:()=>openSheet({kind:"order",module:target})},
  ...(modules.length<MAX_MODULES?[{label:"Duplicar",icon:"copy-outline" as const,onPress:()=>{const copy={...target,id:id(),name:target.name.slice(0,40)+" copia",fields:[...target.fields],templateKey:undefined,entries:[]};setModules(old=>[...old,copy]);setMenu(null);}}]:[]),
  {label:target.archived?"Restaurar":"Archivar",icon:"archive-outline",onPress:()=>toggleArchive(target)},
  ...(canDeleteModule(target)?[{label:"Eliminar",icon:"trash-outline" as const,tone:"danger" as const,onPress:()=>openSheet({kind:"delete",module:target})}]:[])
 ]:[];
 if(persistence.loading)return <PageState kind="loading"/>;
 if(repository&&!persistence.baseline)return <PageState kind="error" message={persistence.error||"Catálogo no disponible."} actionLabel="Reintentar" onAction={()=>void persistence.load()}/>;
 const storageControls=repository?<View style={{gap:8}}>
  {!!persistence.error&&<Text accessibilityRole="alert" style={s.muted}>{persistence.error}</Text>}
  {persistence.invalid?<Button title="Volver a cargar el catálogo" onPress={()=>{setExpanded(null);setMenu(null);setSheet(null);void persistence.load();}}/>
  :<Button title="Guardar catálogo privado" disabled={!persistence.dirty||persistence.busy||!!sheet||menu!==null} onPress={()=>void persistence.save()}/>}
 </View>:null;
 if(!enabled)return <View style={{gap:12}}><PageState kind="info" title="Catálogo opcional" message={repository?"Puedes activar y guardar tu catálogo privado. No se modifica tu perfil.":"Activa la vista previa si necesitas ofrecer servicios. No se modifica tu perfil."}/><Button title="Activar" onPress={()=>{setEnabled(true);if(initialTab==="catalog")setSheet({kind:"suggestions"});}}/>{storageControls}</View>;
 return <View style={{gap:12}}>
  <Text style={s.muted}>{repository?"Catálogo privado. Solo se conservan los cambios tras Guardar catálogo privado.":"Vista previa privada · cambios temporales. No se guarda ni publica información."}</Text>
  {storageControls}
  <ProfileSegmentedSelector<Tab> options={tabs} value={tab} onSelect={v=>{setTab(v);setExpanded(null);setMenu(null);setSheet(null);}} label="Catálogo" testID="adaptive-catalog-tabs"/>
  {tab==="catalog"?<>
   <TextInput accessibilityLabel="Buscar" placeholder="Buscar" placeholderTextColor={colors.muted} value={search} onChangeText={setSearch} maxLength={80} style={s.formInput}/>
   <View style={s.row}><Button title="Sugerencias" secondary onPress={()=>setSheet({kind:"suggestions"})}/><Button title={archived?"Activos":"Archivados"} secondary onPress={()=>{setArchived(v=>!v);setExpanded(null);}}/></View>
   {shown.length===0&&<Text style={s.muted}>{query?"Sin resultados":archived?"Sin módulos archivados":"Añade un módulo o elige sugerencias."}</Text>}
   {shown.map(module=><View key={module.id} style={s.panel}>
    <View style={{flexDirection:"row",alignItems:"center",gap:4}}>
     <Pressable accessibilityRole="button" accessibilityLabel={module.name} accessibilityState={{expanded:expanded===module.id}} disabled={persistence.busy} onPress={()=>{if(expanded===module.id){setExpanded(null);return;}void persistence.hydrate(module.id).then(ok=>{if(ok)setExpanded(module.id);});}} style={{flex:1,minWidth:0,minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:10}}>
      <Ionicons name={expanded===module.id?"chevron-down":"chevron-forward"} size={18} color={colors.muted}/><View style={{flex:1,minWidth:0}}><Text style={s.text}>{module.name}</Text><Text style={s.muted}>{persistence.count(module)} elementos</Text></View>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={"Opciones de "+module.name} disabled={persistence.busy} onPress={()=>{void persistence.hydrate(module.id).then(ok=>{if(ok)setMenu(module.id);});}} style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}><Ionicons name="ellipsis-horizontal" size={20} color={colors.ink}/></Pressable>
    </View>
    {expanded===module.id&&<View style={{gap:4}}>
     {module.entries.filter(e=>!query||module.name.toLocaleLowerCase().includes(query)||e.name.toLocaleLowerCase().includes(query)).map(entry=><View key={entry.id} style={{flexDirection:"row",alignItems:"center",gap:4}}><View style={{flex:1,minWidth:0}}><SettingsMenuRow title={entry.name} value={module.fields.includes("price")?entry.mode==="free"?"Gratis":entry.mode==="custom"||entry.mode==="commission"?PRICE_LABELS[entry.mode]:entry.currency+" "+(entry.values.price??"Pendiente"):undefined} description={VISIBILITY_LABELS[entry.visibility]} icon="document-text-outline" onPress={()=>{if(!module.archived)setSheet({kind:"entry",module,entry});}} disabled={module.archived}/></View>{module.fields.includes("price")&&!module.archived&&<QuotePriceEye visible={entry.showQuotePrice===true} label={"precio de "+entry.name+" en presupuesto"} onPress={()=>setModules(old=>old.map(m=>m.id!==module.id?m:{...m,entries:m.entries.map(e=>e.id===entry.id?{...e,showQuotePrice:e.showQuotePrice!==true}:e)}))}/>}</View>)}
     {!module.entries.length&&<Text style={s.muted}>Sin elementos.</Text>}
     {!module.archived&&<Button title="Añadir" secondary disabled={module.entries.length>=MAX_ENTRIES} onPress={()=>setSheet({kind:"entry",module,entry:emptyEntry(id())})}/>}
    </View>}
   </View>)}
   {!archived&&<Button title="+ Módulo" disabled={modules.length>=MAX_MODULES} onPress={()=>setSheet({kind:"module",module:{id:id(),name:"",fields:[...BASIC_FIELDS],archived:false,entries:[]}})}/>}
  </>:tab==="rules"?<View style={s.panel}><Text style={s.h3}>Reglas privadas</Text><Field label="Condiciones generales" max={1000} multiline value={rules} onChange={setRules}/><Text style={s.muted}>Los permisos se verifican en servidor en la etapa funcional. Costes, márgenes y proveedores nunca se publican. Las reglas no se ejecutan automáticamente.</Text></View>:<View style={s.panel}>
   <Text style={s.h3}>Vista previa pública</Text><Text style={s.muted}>{repository?"No hay publicaciones reales. Se muestran solo los elementos cargados y marcados como públicos.":"No hay publicaciones reales. Solo elementos marcados como públicos en esta sesión."}</Text>
   {modules.flatMap(m=>publishedPreview(m).map(e=><View key={m.id+":"+e.id} style={{gap:4}}><Text style={s.text}>{e.name}</Text>{!!e.description&&<Text style={s.muted}>{e.description}</Text>}<Text style={s.muted}>{e.price}</Text></View>))}
  </View>}
  <Button title="Desactivar" variant="tertiary" onPress={()=>{setEnabled(false);setExpanded(null);setMenu(null);setSheet(null);setSearch("");setArchived(false);}}/>
  {!!target&&<JobeenActionDialog visible title={target.name} actions={actions} onClose={()=>setMenu(null)}/>}
  {sheet?.kind==="suggestions"&&<BottomSheet visible title="Sugerencias" onClose={()=>setSheet(null)}><View style={{gap:10}}>
   <Text style={s.muted}>Elige categorías. Las sugerencias no sustituyen tus módulos.</Text><TextInput accessibilityLabel="Buscar categoría" placeholder="Buscar categoría" placeholderTextColor={colors.muted} value={categoryQuery} onChangeText={setCategoryQuery} maxLength={80} style={s.formInput}/>
   {catalog.categories.filter(cat=>knownCategory(cat.code)&&cat.label.toLocaleLowerCase().includes(categoryQuery.trim().toLocaleLowerCase())).map(cat=><Toggle key={cat.code} label={cat.label} checked={selected.includes(cat.code)} onChange={v=>setSelected(old=>v?[...old,cat.code]:old.filter(code=>code!==cat.code))}/>)}
   <Text style={s.muted}>{available.length?available.map(t=>t.name).join(" · "):"No hay nuevas sugerencias. Puedes crear módulos propios."}</Text>
   <Button title="Añadir" disabled={!available.length||modules.length>=MAX_MODULES} onPress={addSuggestions}/><Button title="Cancelar" secondary onPress={()=>setSheet(null)}/>
  </View></BottomSheet>}
  {(sheet?.kind==="module"||sheet?.kind==="fields")&&<ModuleForm key={sheet.module.id+sheet.kind} module={sheet.module} fieldsOnly={sheet.kind==="fields"} onSave={saveModule} onClose={()=>setSheet(null)}/>}
  {sheet?.kind==="entry"&&<EntryForm key={sheet.entry.id} module={sheet.module} entry={sheet.entry} onSave={entry=>saveEntry(sheet.module,entry)} onClose={()=>setSheet(null)}/>}
  {sheet?.kind==="rename"&&<Rename module={sheet.module} onSave={saveModule} onClose={()=>setSheet(null)}/>}
  {sheet?.kind==="order"&&<BottomSheet visible title="Ordenar" onClose={()=>setSheet(null)}><View style={{gap:10}}><Button title="Subir" secondary disabled={modules.findIndex(m=>m.id===sheet.module.id)<=0} onPress={()=>setModules(old=>reorderModules(old,sheet.module.id,-1))}/><Button title="Bajar" secondary disabled={modules.findIndex(m=>m.id===sheet.module.id)>=modules.length-1} onPress={()=>setModules(old=>reorderModules(old,sheet.module.id,1))}/><Button title="Listo" onPress={()=>setSheet(null)}/></View></BottomSheet>}
  {sheet?.kind==="delete"&&<BottomSheet visible title="Eliminar" onClose={()=>setSheet(null)}><View style={{gap:10}}><Text style={s.text}>Eliminar este módulo vacío de la vista previa.</Text><Button title="Eliminar" variant="danger" onPress={()=>{setModules(old=>old.filter(m=>m.id!==sheet.module.id||!canDeleteModule(m)));setExpanded(null);setSheet(null);}}/><Button title="Cancelar" secondary onPress={()=>setSheet(null)}/></View></BottomSheet>}
 </View>;
}
function Rename({module,onSave,onClose}:{module:CatalogModule;onSave:(m:CatalogModule)=>void;onClose:()=>void}){
 const [name,setName]=useState(module.name);
 return <BottomSheet visible title="Renombrar" onClose={onClose}><View style={{gap:10}}><Field label="Nombre" max={48} value={name} onChange={setName}/><Button title="Guardar" disabled={!catalogName(name)} onPress={()=>{const value=catalogName(name);if(value)onSave({...module,name:value});}}/><Button title="Cancelar" secondary onPress={onClose}/></View></BottomSheet>;
}

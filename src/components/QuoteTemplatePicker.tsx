import {useEffect,useRef,useState} from "react";
import {Pressable,Text,TextInput,View,Switch} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {QuotePriceEye} from "./QuotePriceEye";
import {Button,Chips,useUi} from "./ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {QUOTE_MAX_LINES,QUOTE_UNITS,type QuoteUnit} from "../lib/manual-quote";
import {parsePrivateTemplate,type WritablePrivateQuoteLibraryRepository} from "../lib/quote-library";
import {newJQuoteOperationId} from "../lib/jquote-local-config";
import {CATEGORY_LABELS,MAX_TEMPLATES,copyTemplate,suggestedQuoteTemplates,validTemplate,type QuoteTemplate} from "../lib/quote-templates";
export type TemplateLibrary={items:QuoteTemplate[];save:(t:QuoteTemplate)=>QuoteTemplate|null;remove:(id:string)=>void};
/** The owner keeps this local library alive while preparing several example quotes. */
export function useTemplateLibrary():TemplateLibrary{
 const [items,setItems]=useState<QuoteTemplate[]>([]);
 const nextId=useRef(1);
 function save(t:QuoteTemplate):QuoteTemplate|null{
  const clean=parsePrivateTemplate(t);
  if(!clean)return null;
  const exists=items.some(x=>x.id===clean.id);
  if(!exists&&items.length>=MAX_TEMPLATES)return null;
  const saved=copyTemplate({...clean,id:exists?clean.id:"custom-"+nextId.current++});
  setItems(old=>old.some(x=>x.id===saved.id)?old.map(x=>x.id===saved.id?copyTemplate(saved):x):old.length<MAX_TEMPLATES?[...old,copyTemplate(saved)]:old);
  return saved;
 }
 return {items,save,remove:id=>setItems(old=>old.filter(t=>t.id!==id))};
}
export function QuoteTemplatePicker({library,onUse,onClose,persistent}:{library:TemplateLibrary;persistent?:WritablePrivateQuoteLibraryRepository;onUse:(t:QuoteTemplate)=>void;onClose:()=>void}){
 const {s,colors}=useUi();
 const [category,setCategory]=useState("");
 const [search,setSearch]=useState("");
 const [draft,setDraft]=useState<QuoteTemplate|null>(null);
 const [editing,setEditing]=useState<number|null>(null);
 const [confirmRemove,setConfirmRemove]=useState(false);
 const [saved,setSaved]=useState(false);
 const [stored,setStored]=useState<Pick<QuoteTemplate,"id"|"name">[]>([]);
 const [revision,setRevision]=useState(0),[busy,setBusy]=useState(false),[error,setError]=useState(""),[verified,setVerified]=useState(false);
 const lock=useRef(false),mounted=useRef(false);
 useEffect(()=>{
  mounted.current=true;
  let active=true;
  if(persistent)void persistent.listTemplates(null,32).then(page=>{if(active){setStored(page.items);setVerified(true);}},()=>{
   if(active)setError("No se pudo verificar la biblioteca. Cierra y vuelve a abrir.");
  });
  return()=>{active=false;mounted.current=false;};
 },[persistent]);
 const listing=persistent?stored:library.items;
 const original=draft?listing.some(t=>t.id===draft.id):false;
 const canSave=!!draft&&validTemplate(draft)&&(original||listing.length<MAX_TEMPLATES)&&(!persistent||verified);
 async function persist<T>(work:()=>Promise<T>,apply:(value:T)=>void){
  if(lock.current)return;
  lock.current=true;setBusy(true);setError("");
  try{const result=await work();if(mounted.current)apply(result);}
  catch{if(mounted.current){setError("No se pudo confirmar la operación. Cierra y vuelve a abrir para verificar.");setVerified(false);}}
  finally{lock.current=false;if(mounted.current)setBusy(false);}
 }
 function openPrivate(item:Pick<QuoteTemplate,"id"|"name">){
  if(!persistent){const local=library.items.find(x=>x.id===item.id);if(local)choose(local);return;}
  void persist(()=>persistent.readTemplate(item.id),record=>{
   if(!record){setError("Plantilla no disponible.");return;}
   choose(record.value);setRevision(record.revision);
  });
 }
 function saveCurrent(){
  if(!draft||!canSave||busy)return;
  if(!persistent){const local=library.save(draft);if(local){setDraft(local);setSaved(true);}return;}
  const operationId=newJQuoteOperationId();
  const value=parsePrivateTemplate({...draft,id:original?draft.id:"custom-"+operationId});
  if(!value)return;
  void persist(()=>persistent.save({kind:"template",item:value.id,expectedRevision:original?revision:0,operationId,value}),result=>{
   const confirmed=parsePrivateTemplate(result.value);
   if(!confirmed){setVerified(false);setError("No se pudo confirmar la plantilla.");return;}
   setRevision(result.revision);setDraft(confirmed);setSaved(true);
   setStored(old=>old.some(t=>t.id===confirmed.id)?old.map(t=>t.id===confirmed.id?confirmed:t):[...old,confirmed]);
  });
 }
 function removeCurrent(){
  if(!draft||busy)return;
  const item=draft.id;
  if(!persistent){library.remove(item);setDraft(null);setConfirmRemove(false);return;}
  if(!original||!verified||revision<1)return;
  void persist(()=>persistent.remove({kind:"template",item,expectedRevision:revision,operationId:newJQuoteOperationId()}),removed=>{
   if(!removed){setVerified(false);setError("No se pudo confirmar la eliminación.");return;}
   setStored(old=>old.filter(t=>t.id!==item));setDraft(null);setConfirmRemove(false);
  });
 }
 function choose(t:QuoteTemplate){setDraft(copyTemplate(t));setEditing(null);setConfirmRemove(false);setSaved(false);}
 function update(next:QuoteTemplate){setDraft(next);setSaved(false);}
 return <BottomSheet visible title={draft?"Plantilla":"Plantillas"} onClose={()=>{if(!lock.current)onClose();}}><View style={{gap:12}}>
  {!!error&&<Text accessibilityRole="alert" style={s.muted}>{error}</Text>}
  {!draft?<><Text style={s.muted}>Sugerencias editables según categoría. No son requisitos técnicos ni precios. {persistent?"Las plantillas guardadas son privadas.":"Las plantillas de prueba se conservan solo en esta pantalla."}</Text>
   <Text style={s.h3}>Mis plantillas</Text>
   {!listing.length&&<Text style={s.muted}>Sin plantillas.</Text>}
   {listing.map(t=><SettingsMenuRow key={t.id} title={t.name} icon="documents-outline" disabled={busy} onPress={()=>openPrivate(t)}/>)}
   <Button title="+ Plantilla" secondary onPress={()=>choose({id:"new",name:"",items:[],warranty:false,conditions:false})}/>
   <Text style={s.h3}>Sugerencias</Text>
   <TextInput accessibilityLabel="Buscar categoría" placeholder="Buscar" placeholderTextColor={colors.muted} value={search} onChangeText={setSearch} maxLength={80} style={s.formInput}/>
   {Object.entries(CATEGORY_LABELS).filter(([,label])=>label.toLowerCase().includes(search.trim().toLowerCase())&&(!category||label===CATEGORY_LABELS[category as keyof typeof CATEGORY_LABELS])).map(([code,label])=><SettingsMenuRow key={code} title={label} icon="folder-outline" onPress={()=>{setCategory(category===code?"":code);setSearch("");}}/>)}
   {!!category&&<><Button title="Categorías" secondary onPress={()=>setCategory("")}/>{suggestedQuoteTemplates(category).map(t=><SettingsMenuRow key={t.id} title={t.name} icon="document-text-outline" onPress={()=>choose(t)}/>)}{!suggestedQuoteTemplates(category).length&&<Text style={s.muted}>Sin sugerencias. Puedes crear una plantilla propia.</Text>}</>}
   <Button title="Cerrar" secondary onPress={onClose}/>
  </>:<>
   <Text style={s.formLabel}>Nombre</Text><TextInput accessibilityLabel="Nombre de plantilla" value={draft.name} maxLength={64} onChangeText={name=>update({...draft,name})} style={s.formInput}/>
   <View style={{flexDirection:"row",alignItems:"center"}}><Text style={[s.h3,{flex:1}]}>Partidas</Text>{draft.items.length>0&&<QuotePriceEye visible={draft.items.every(x=>x.showPrice===true)} mixed={draft.items.some(x=>x.showPrice===true)&&!draft.items.every(x=>x.showPrice===true)} label="todos los precios" onPress={()=>update({...draft,items:draft.items.map(x=>({...x,showPrice:!draft.items.every(y=>y.showPrice===true)}))})}/>}</View>
   {draft.items.map((item,i)=><View key={i} style={{gap:6}}>
    <View style={{flexDirection:"row",alignItems:"center"}}>
     <Pressable accessibilityRole="button" accessibilityLabel={"Editar "+item.label} accessibilityState={{expanded:editing===i}} onPress={()=>setEditing(editing===i?null:i)} style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"}}><Text style={s.text}>{item.label||"Nueva partida"}</Text><Text style={s.muted}>{item.unit}</Text></Pressable>
     <QuotePriceEye visible={item.showPrice===true} label={"precio de "+item.label} onPress={()=>update({...draft,items:draft.items.map((x,j)=>j===i?{...x,showPrice:x.showPrice!==true}:x)})}/>
     <Pressable accessibilityRole="button" accessibilityLabel={"Quitar "+item.label} onPress={()=>{update({...draft,items:draft.items.filter((_,j)=>j!==i)});setEditing(null);}} style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}><Ionicons name="close-outline" color={colors.muted} size={22}/></Pressable>
    </View>
    {editing===i&&<View style={s.panel}><TextInput accessibilityLabel="Descripción de partida" value={item.label} maxLength={160} onChangeText={label=>update({...draft,items:draft.items.map((x,j)=>j===i?{...x,label}:x)})} style={s.formInput}/><Chips<QuoteUnit> values={QUOTE_UNITS} value={item.unit} label="Unidad" onChange={unit=>update({...draft,items:draft.items.map((x,j)=>j===i?{...x,unit}:x)})}/><Button title="Listo" secondary onPress={()=>setEditing(null)}/></View>}
   </View>)}
   <Button title="+ Añadir" secondary disabled={draft.items.length>=QUOTE_MAX_LINES} onPress={()=>{setEditing(draft.items.length);update({...draft,items:[...draft.items,{label:"",unit:"servicio"}]});}}/>
   <View style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:JOBEEN_CONTROL.touchTarget}}><Text style={[s.text,{flex:1}]}>Garantía</Text><Switch accessibilityLabel="Confirmar garantía" value={draft.warranty} onValueChange={warranty=>update({...draft,warranty})}/></View>
   <View style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:JOBEEN_CONTROL.touchTarget}}><Text style={[s.text,{flex:1}]}>Condiciones</Text><Switch accessibilityLabel="Confirmar condiciones" value={draft.conditions} onValueChange={conditions=>update({...draft,conditions})}/></View>
   <Text style={s.muted}>Completa cantidades, precios y condiciones en el editor. No se presupone que todos los elementos correspondan al trabajo.</Text>
   <Button title="Usar" disabled={!validTemplate(draft)} onPress={()=>{if(validTemplate(draft))onUse(copyTemplate(draft));}}/>
   <Button title="Guardar" secondary disabled={!canSave||saved||busy} onPress={saveCurrent}/>
   {saved&&<Text accessibilityLiveRegion="polite" style={s.muted}>{persistent?"Plantilla privada guardada.":"Guardada en esta sesión de prueba."}</Text>}
   {original&&(!confirmRemove?<Button title="Eliminar" variant="tertiary" onPress={()=>setConfirmRemove(true)}/>:<><Text style={s.muted}>Eliminar esta plantilla, no el presupuesto.</Text><Button title="Eliminar" variant="danger" disabled={busy} onPress={removeCurrent}/><Button title="Cancelar" secondary onPress={()=>setConfirmRemove(false)}/></>)}
   <Button title="Volver" secondary onPress={()=>{setDraft(null);setEditing(null);}}/>
  </>}
 </View></BottomSheet>;
}

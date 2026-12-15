import {useRef,useState} from "react";
import {Pressable,Text,TextInput,View,Switch} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {QuotePriceEye} from "./QuotePriceEye";
import {Button,Chips,useUi} from "./ui";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {QUOTE_MAX_LINES,QUOTE_UNITS,type QuoteUnit} from "../lib/manual-quote";
import {parsePrivateTemplate} from "../lib/quote-library";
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
export function QuoteTemplatePicker({library,onUse,onClose}:{library:TemplateLibrary;onUse:(t:QuoteTemplate)=>void;onClose:()=>void}){
 const {s,colors}=useUi();
 const [category,setCategory]=useState("");
 const [search,setSearch]=useState("");
 const [draft,setDraft]=useState<QuoteTemplate|null>(null);
 const [editing,setEditing]=useState<number|null>(null);
 const [confirmRemove,setConfirmRemove]=useState(false);
 const [saved,setSaved]=useState(false);
 const original=draft?library.items.some(t=>t.id===draft.id):false;
 const canSave=!!draft&&validTemplate(draft)&&(original||library.items.length<MAX_TEMPLATES);
 function choose(t:QuoteTemplate){setDraft(copyTemplate(t));setEditing(null);setConfirmRemove(false);setSaved(false);}
 function update(next:QuoteTemplate){setDraft(next);setSaved(false);}
 return <BottomSheet visible title={draft?"Plantilla":"Plantillas"} onClose={onClose}><View style={{gap:12}}>
  {!draft?<><Text style={s.muted}>Sugerencias editables según categoría. No son requisitos técnicos ni precios. Las plantillas de prueba se conservan solo en esta pantalla.</Text>
   <Text style={s.h3}>Mis plantillas</Text>
   {!library.items.length&&<Text style={s.muted}>Sin plantillas.</Text>}
   {library.items.map(t=><SettingsMenuRow key={t.id} title={t.name} icon="documents-outline" onPress={()=>choose(t)}/>)}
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
   <Button title="Guardar" secondary disabled={!canSave||saved} onPress={()=>{if(canSave){const stored=library.save(draft);if(stored){setDraft(stored);setSaved(true);}}}}/>
   {saved&&<Text accessibilityLiveRegion="polite" style={s.muted}>Guardada en esta sesión de prueba.</Text>}
   {original&&(!confirmRemove?<Button title="Eliminar" variant="tertiary" onPress={()=>setConfirmRemove(true)}/>:<><Text style={s.muted}>Eliminar esta plantilla local, no el presupuesto.</Text><Button title="Eliminar" variant="danger" onPress={()=>{library.remove(draft.id);setDraft(null);setConfirmRemove(false);}}/><Button title="Cancelar" secondary onPress={()=>setConfirmRemove(false)}/></>)}
   <Button title="Volver" secondary onPress={()=>{setDraft(null);setEditing(null);}}/>
  </>}
 </View></BottomSheet>;
}

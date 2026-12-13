import {useState} from "react";
import {Text,TextInput,View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {Button,PageState,useUi} from "./ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {BottomSheet} from "./social-ui";
import {ManualQuoteEditor} from "./ManualQuoteEditor";
import type {PrivateQuoteLibraryRepository} from "../lib/quote-library";
import {QuoteTemplatePicker,useTemplateLibrary} from "./QuoteTemplatePicker";
import {templateSeed,type QuoteTemplate} from "../lib/quote-templates";
type SmartProps={catalogRepository?:PrivateQuoteLibraryRepository};
export function SmartQuoteWorkspace(props:SmartProps={}){const focused=useIsFocused();return focused?<SmartPreview {...props}/>:null;}
function SmartPreview({catalogRepository}:SmartProps){
 const {s,colors}=useUi();const library=useTemplateLibrary();
 const [recipient,setRecipient]=useState(""),[description,setDescription]=useState("");
 const [recipientOpen,setRecipientOpen]=useState(false),[picker,setPicker]=useState(false);
 const [template,setTemplate]=useState<QuoteTemplate|null>(null),[editing,setEditing]=useState(false),[info,setInfo]=useState(false);
 const seed=template?templateSeed(template):null;
 if(editing)return <ManualQuoteEditor initialRecipient={recipient} initialSeed={seed??undefined} sharedLibrary={library} catalogRepository={catalogRepository} onNew={()=>{setEditing(false);setRecipient("");setDescription("");setTemplate(null);}}/>;
 return <View style={{gap:12}}>
  <Text style={s.muted}>Vista previa privada. Las plantillas funcionan sin IA. No se guardan ni envían datos reales.</Text>
  <View style={s.panel}><SettingsMenuRow title="Cliente" value={recipient||"Seleccionar ejemplo"} icon="person-outline" onPress={()=>setRecipientOpen(true)}/></View>
  <View style={s.panel}>
   <Text style={s.formLabel}>Trabajo</Text>
   <TextInput accessibilityLabel="Trabajo de ejemplo" placeholder="Describe el trabajo" value={description} onChangeText={setDescription} maxLength={1000} multiline placeholderTextColor={colors.muted} style={[s.formInput,{minHeight:90,textAlignVertical:"top"}]}/>
   <View style={s.row}>{["Voz","Fotos","Video"].map(label=><Button key={label} title={label} secondary disabled onPress={()=>{}}/>)}</View>
   <Text style={s.muted}>Captura y análisis con IA en preparación. No se accede a cámara ni micrófono.</Text>
  </View>
  <View style={s.panel}>
   <SettingsMenuRow title="Plantillas" value={template?.name||"Seleccionar"} icon="documents-outline" onPress={()=>setPicker(true)}/>
   {!!template&&<><Text style={s.muted}>{template.items.length} partidas sugeridas{template.warranty?" · Garantía":""}{template.conditions?" · Condiciones":""}</Text><Button title="Quitar" variant="tertiary" onPress={()=>setTemplate(null)}/></>}
   <SettingsMenuRow title="Catálogo privado" value="En preparación" icon="lock-closed-outline" onPress={()=>setInfo(true)}/>
  </View>
  <Button title="Generar" disabled onPress={()=>{}}/>
  <Button title="Editar" secondary onPress={()=>setEditing(true)}/>
  <Text style={s.muted}>Editar abre el presupuesto manual con las partidas de la plantilla elegida. La descripción libre no se interpreta todavía.</Text>
  {picker&&<QuoteTemplatePicker library={library} onUse={t=>{setTemplate(t);setPicker(false);}} onClose={()=>setPicker(false)}/>}
  {recipientOpen&&<BottomSheet visible title="Cliente" onClose={()=>setRecipientOpen(false)}><View style={{gap:12}}><Text style={s.muted}>Nombre ficticio, no se consulta a clientes reales.</Text><TextInput accessibilityLabel="Cliente de ejemplo" value={recipient} onChangeText={setRecipient} maxLength={160} style={s.formInput}/><Button title="Listo" onPress={()=>setRecipientOpen(false)}/></View></BottomSheet>}
  {info&&<BottomSheet visible title="Catálogo" onClose={()=>setInfo(false)}><PageState kind="info" title="En preparación" message="El catálogo adaptable se conectará al motor de presupuestos cuando existan datos y permisos reales."/><Button title="Cerrar" secondary onPress={()=>setInfo(false)}/></BottomSheet>}
 </View>;
}

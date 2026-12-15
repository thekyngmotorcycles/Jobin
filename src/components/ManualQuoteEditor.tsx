import {useMemo,useState,type ReactNode,type SetStateAction} from "react";
import {Text,TextInput,View} from "react-native";
import {QuotePriceEye} from "./QuotePriceEye";
import {QuoteCatalogPicker} from "./QuoteCatalogPicker";
import type {PrivateQuoteLibraryRepository,WritablePrivateQuoteLibraryRepository} from "../lib/quote-library";
import {useDesktopMode} from "./DesktopShell";
import {desktopSplit} from "../lib/desktop-layout";
import {useIsFocused} from "@react-navigation/native";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {Button,Chips,PageState,useUi} from "./ui";
import {QuoteTemplatePicker,useTemplateLibrary,type TemplateLibrary} from "./QuoteTemplatePicker";
import {templateSeed,type TemplateSeed} from "../lib/quote-templates";
import {createQuoteEditorDraft,applyQuoteEditorSeed,nextQuoteLineId,type QuoteDraft} from "../lib/quote-draft";
import {QUOTE_CURRENCIES,QUOTE_UNITS,QUOTE_MAX_LINES,toggleAllQuotePrices,linePriceVisible,quoteCustomerPreview,quoteLineAmount,quoteTotals,formatQuoteMoney,type QuoteCurrency,type QuoteLine,type QuoteUnit} from "../lib/manual-quote";

const emptyLine=(id:number):QuoteLine=>({id,description:"",quantity:"1",unit:"unidad",price:"",showPrice:false});
function QuoteField({label,value,onChange,numeric=false,multiline=false,maxLength=160}:{label:string;value:string;onChange:(value:string)=>void;numeric?:boolean;multiline?:boolean;maxLength?:number}){
 const {s,colors}=useUi();
 return <View style={{gap:5}}>
  <Text style={s.formLabel}>{label}</Text>
  <TextInput accessibilityLabel={label} value={value} onChangeText={onChange} placeholderTextColor={colors.muted} maxLength={maxLength} keyboardType={numeric?"decimal-pad":"default"} multiline={multiline} style={[s.formInput,multiline&&{minHeight:84,textAlignVertical:"top"}]}/>
 </View>;
}
function Section({title,expanded,onPress,children}:{title:string;expanded:boolean;onPress:()=>void;children:ReactNode}){
 const {s}=useUi();
 return <View style={s.panel}>
  <SettingsMenuRow title={title} icon={expanded?"chevron-up-outline":"chevron-down-outline"} variant="action" onPress={onPress}/>
  {expanded&&children}
 </View>;
}
function LineEditor({line,currency,onSave,onRemove,onClose}:{line:QuoteLine;currency:QuoteCurrency;onSave:(line:QuoteLine)=>void;onRemove?:()=>void;onClose:()=>void}){
 const {s}=useUi();
 const [draft,setDraft]=useState(line);
 const amount=quoteLineAmount(draft);
 return <BottomSheet visible title={onRemove?"Editar partida":"Añadir partida"} onClose={onClose}>
  <View style={{gap:12}}>
   <QuoteField label="Descripción" value={draft.description} onChange={description=>setDraft(v=>({...v,description}))}/>
   <QuoteField label="Cantidad" numeric maxLength={10} value={draft.quantity} onChange={quantity=>setDraft(v=>({...v,quantity}))}/>
   <Text style={s.formLabel}>Unidad de medida</Text>
   <Chips<QuoteUnit> label="Unidad de medida" values={QUOTE_UNITS} value={draft.unit} onChange={unit=>setDraft(v=>({...v,unit}))}/>
   <QuoteField label={"Precio unitario ("+currency+")"} numeric maxLength={12} value={draft.price} onChange={price=>setDraft(v=>({...v,price}))}/>
   <Text style={s.muted}>Cantidad: hasta 1000, con tres decimales. Precio unitario: hasta 100000, con dos decimales. Usa coma o punto decimal, sin separador de miles.</Text>
   <Text style={s.h3}>Importe: {amount===null?"Pendiente":formatQuoteMoney(amount,currency)}</Text>
   <Button title="Aplicar partida" disabled={amount===null} onPress={()=>{if(amount!==null)onSave(draft);}}/>
   {!!onRemove&&<Button title="Quitar partida" variant="danger" onPress={onRemove}/>}
   <Button title="Cancelar" secondary onPress={onClose}/>
  </View>
 </BottomSheet>;
}
/** Mount only within the verified Panel. Losing focus destroys all local example data. */
export type CaseEditorControls={draft:QuoteDraft;onChange:(value:SetStateAction<QuoteDraft>)=>void;onSave:()=>void;dirty:boolean;saving:boolean;unconfirmed:boolean;onRequestSend?:()=>void};
type EditorProps={independentDraft?:boolean;initialRecipient?:string;initialSeed?:TemplateSeed;sharedLibrary?:TemplateLibrary;catalogRepository?:PrivateQuoteLibraryRepository;templateRepository?:WritablePrivateQuoteLibraryRepository;onNew?:()=>void;caseEditor?:CaseEditorControls};
export function ManualQuoteEditor(props:EditorProps={}){
 const focused=useIsFocused();
 return focused?<ManualQuotePreview {...props}/>:null;
}
function ManualQuotePreview({initialRecipient="",initialSeed,sharedLibrary,catalogRepository,templateRepository,onNew,caseEditor,independentDraft=false}:EditorProps){
 const {s}=useUi();
 const [recipient,setRecipient]=useState(initialRecipient);
 const localLibrary=useTemplateLibrary(),library=sharedLibrary??localLibrary;
 const [picker,setPicker]=useState(false),[newConfirm,setNewConfirm]=useState(false);
 const [localDraft,setLocalDraft]=useState(()=>createQuoteEditorDraft(initialSeed));
 const draft=caseEditor?.draft??localDraft,setDraft=caseEditor?.onChange??setLocalDraft;
 const {warrantyPending,conditionsPending,currency,lines,warranty,conditions,validity,discount,tax}=draft;
 function field<K extends keyof QuoteDraft>(key:K,value:QuoteDraft[K]){
  setDraft(old=>({...old,[key]:value}));
 }
 const setWarrantyPending=(value:boolean)=>field("warrantyPending",value);
 const setConditionsPending=(value:boolean)=>field("conditionsPending",value);
 const setCurrency=(value:QuoteCurrency)=>field("currency",value);
 const setLines=(value:SetStateAction<QuoteLine[]>)=>setDraft(old=>({...old,lines:typeof value==="function"?value(old.lines):value}));
 const setWarranty=(value:string)=>field("warranty",value);
 const setConditions=(value:string)=>field("conditions",value);
 const setValidity=(value:string)=>field("validity",value);
 const setDiscount=(value:string)=>field("discount",value);
 const setTax=(value:string)=>field("tax",value);
 const [nextId,setNextId]=useState(()=>nextQuoteLineId(draft.lines));
 const [editing,setEditing]=useState<QuoteLine|null>(null);
 const [recipientOpen,setRecipientOpen]=useState(false);
 const [conditionsOpen,setConditionsOpen]=useState(!!initialSeed?.warrantyPending||!!initialSeed?.conditionsPending);
 const [adjustmentsOpen,setAdjustmentsOpen]=useState(false);
 const [catalogOpen,setCatalogOpen]=useState(false);
 const [review,setReview]=useState(false);
 const mode=useDesktopMode(),[contentWidth,setContentWidth]=useState(0);
 const split=desktopSplit(mode,contentWidth);
 const customer=useMemo(()=>quoteCustomerPreview(lines,discount,tax,currency),[lines,discount,tax,currency]);
 const totals=useMemo(()=>quoteTotals(lines,discount,tax),[lines,discount,tax]);
 const existing=!!editing&&lines.some(line=>line.id===editing.id);
 const money=(amount:number)=>formatQuoteMoney(amount,currency);
 const ready=(caseEditor?!!draft.recipientId&&!!draft.caseId&&!caseEditor.dirty&&!caseEditor.saving&&!caseEditor.unconfirmed:!!recipient.trim())&&lines.length>0&&totals!==null&&(!warrantyPending||!!warranty.trim())&&(!conditionsPending||!!conditions.trim());
 const lineMoney=(line:QuoteLine)=>{const amount=quoteLineAmount(line);return amount===null?"Pendiente":money(amount);};
 function resetDraft(){
  if(caseEditor)return;
  if(onNew){onNew();return;}
  setRecipient("");setDraft(createQuoteEditorDraft());setNextId(1);setEditing(null);setRecipientOpen(false);setConditionsOpen(false);setAdjustmentsOpen(false);setCatalogOpen(false);setReview(false);setPicker(false);setNewConfirm(false);
 }
 function apply(line:QuoteLine){
  if(quoteLineAmount(line)===null)return;
  setLines(old=>old.some(item=>item.id===line.id)?old.map(item=>item.id===line.id?line:item):old.length<QUOTE_MAX_LINES?[...old,line]:old);
  setEditing(null);
 }
 const summary=totals?<View style={s.panel}>
  {([{label:"Subtotal",value:money(totals.subtotal)},{label:"Descuento",value:"− "+money(totals.discount)},{label:"Impuestos",value:money(totals.tax)}]).map(item=><View key={item.label} style={{flexDirection:"row",alignItems:"center",gap:8,flexWrap:"wrap"}}><Text style={[s.muted,{flex:1}]}>{item.label}</Text><Text style={s.text}>{item.value}</Text></View>)}
  <Text style={s.h3}>Total estimado</Text><Text style={[s.h2,{fontVariant:["tabular-nums"]}]}>{money(totals.total)}</Text>
 </View>:<PageState kind="info" message="Revisa los importes y los porcentajes (0–100). No se calcula un total con datos inválidos."/>;
 const allVisible=lines.length>0&&lines.every(linePriceVisible);
 const anyVisible=lines.some(linePriceVisible);
 const heading=<View style={{flexDirection:"row",alignItems:"center",gap:8}}>
  <Text accessibilityRole="header" style={[s.h3,{flex:1}]}>Partidas</Text>
  {lines.length>0&&<QuotePriceEye visible={allVisible} mixed={anyVisible&&!allVisible} label="todos los precios" onPress={()=>setLines(toggleAllQuotePrices)}/>}
 </View>;
 function toggleLine(id:number){setLines(old=>old.map(line=>line.id===id?{...line,showPrice:!linePriceVisible(line)}:line));}
 const preview=customer&&lines.length>0?<View style={{gap:12}}>
  {split&&<Text accessibilityRole="header" style={s.h3}>Vista cliente</Text>}
  <Text style={s.muted}>{caseEditor?(caseEditor.onRequestSend?"Vista cliente · confirma antes de enviar.":"Vista cliente · el envío aún no está habilitado."):"Vista cliente · ejemplo sin envío ni almacenamiento."}</Text>
  <View style={s.panel}>
   <Text style={s.h3}>{caseEditor?"Destinatario":"Destinatario de ejemplo"}</Text><Text style={s.text}>{caseEditor?"Cliente del expediente":recipient.trim()||"Pendiente"}</Text>
   {heading}
   {customer.lines.map(line=><View key={line.id} style={{flexDirection:"row",alignItems:"center",gap:4}}><View style={{flex:1,minWidth:0,gap:4}}><Text style={s.text}>{line.description}</Text><Text style={s.muted}>{line.quantity+" "+line.unit}{line.unitPrice!==undefined?" × "+line.unitPrice+" · "+line.amount:""}</Text></View><QuotePriceEye visible={line.unitPrice!==undefined} label={"precio de "+line.description} onPress={()=>toggleLine(line.id)}/></View>)}
   <Text style={s.h3}>Garantía</Text><Text style={s.text}>{warranty.trim()||"No indicada"}</Text>
   <Text style={s.h3}>Condiciones</Text><Text style={s.text}>{conditions.trim()||"No indicadas"}</Text>
   <Text style={s.h3}>Vigencia</Text><Text style={s.text}>{validity.trim()||"No indicada"}</Text>
  </View>
  <View style={s.panel}>
   {customer.breakdown&&<><Text style={s.muted}>Subtotal: {customer.breakdown.subtotal}</Text><Text style={s.muted}>Descuento: {customer.breakdown.discount}</Text><Text style={s.muted}>Impuestos: {customer.breakdown.tax}</Text></>}
   <Text style={s.h3}>Total estimado</Text><Text style={s.h2}>{customer.total}</Text>
  </View>
  {(!split||review)&&<Button title="Editar" secondary onPress={()=>setReview(false)}/>}
  {ready&&(caseEditor?.onRequestSend?<Button title="Preparar envío" onPress={caseEditor.onRequestSend}/>:<Button title="Enviar presupuesto · En preparación" disabled onPress={()=>{}}/>)}
  {!ready&&<Text style={s.muted}>Vista parcial. Completa el presupuesto antes de revisarlo.</Text>}
 </View>:<View style={s.panel}><PageState kind="info" title="Vista cliente" message="Añade partidas válidas para ver el presupuesto. No se calculan importes con datos inválidos."/></View>;
 const editor=<View style={{gap:12}}>
  <Text style={s.muted}>{independentDraft?"Borrador privado. Para enviarlo, selecciónalo desde un expediente.":caseEditor?"Borrador privado del expediente. El ojo controla el precio que verá el cliente.":"Vista previa privada · usa datos de ejemplo. No se guardan ni envían presupuestos. El ojo controla el precio que verá el cliente."}</Text>
  <View style={s.panel}>
   {caseEditor?<><Text style={s.h3}>Cliente</Text><Text style={s.text}>{independentDraft?"Sin expediente asignado":"Cliente del expediente"}</Text></>:<SettingsMenuRow title="Cliente" value={recipient.trim()||"Seleccionar destinatario de ejemplo"} icon="person-outline" onPress={()=>setRecipientOpen(true)}/>}
   <Text style={s.formLabel}>{caseEditor?"Moneda":"Moneda de ejemplo"}</Text>
   {lines.every(line=>!line.price.trim())?<Chips<QuoteCurrency> values={QUOTE_CURRENCIES} value={currency} onChange={setCurrency} label={caseEditor?"Moneda":"Moneda de ejemplo"}/>:<Text style={s.text}>{currency} · fija mientras haya partidas. No se convierten importes.</Text>}
  </View>
  <View style={s.panel}>
   {heading}
   {lines.length===0&&<Text style={s.muted}>Añade materiales, mano de obra o servicios.</Text>}
   {lines.map(line=><View key={line.id} style={{flexDirection:"row",alignItems:"center",gap:4}}><View style={{flex:1,minWidth:0}}><SettingsMenuRow title={line.description} value={lineMoney(line)} description={(line.quantity||"Cantidad pendiente")+" "+line.unit} icon="document-text-outline" onPress={()=>setEditing(line)}/></View><QuotePriceEye visible={linePriceVisible(line)} label={"precio de "+line.description} onPress={()=>toggleLine(line.id)}/></View>)}
   <Button title="Añadir" disabled={lines.length>=QUOTE_MAX_LINES} onPress={()=>{setEditing(emptyLine(nextId));setNextId(n=>n+1);}}/>
   <Button title="Plantillas" secondary disabled={lines.length>0} onPress={()=>setPicker(true)}/>
   <Button title="Catálogo" secondary disabled={lines.length>=QUOTE_MAX_LINES} onPress={()=>setCatalogOpen(true)}/>
   {lines.length>=QUOTE_MAX_LINES&&<Text style={s.muted}>Límite de 50 partidas para esta vista previa.</Text>}
  </View>
  <Section title="Garantía y condiciones" expanded={conditionsOpen} onPress={()=>setConditionsOpen(v=>!v)}>
   <QuoteField label={warrantyPending?"Garantía pendiente":"Garantía (opcional)"} multiline maxLength={500} value={warranty} onChange={setWarranty}/>
   {warrantyPending&&<Button title="Omitir garantía" secondary onPress={()=>setWarrantyPending(false)}/>}
   <QuoteField label={conditionsPending?"Condiciones pendientes":"Condiciones (opcional)"} multiline maxLength={1000} value={conditions} onChange={setConditions}/>
   {conditionsPending&&<Button title="Omitir condiciones" secondary onPress={()=>setConditionsPending(false)}/>}
   <QuoteField label="Vigencia (opcional)" value={validity} onChange={setValidity}/>
  </Section>
  <Section title="Descuentos e impuestos" expanded={adjustmentsOpen} onPress={()=>setAdjustmentsOpen(v=>!v)}>
   <QuoteField label="Descuento (%)" numeric maxLength={6} value={discount} onChange={setDiscount}/>
   <QuoteField label="Impuesto (%)" numeric maxLength={6} value={tax} onChange={setTax}/>
   <Text style={s.muted}>Cálculo de prueba: descuento sobre subtotal e impuesto sobre el importe descontado. No determina impuestos legales ni reglas fiscales.</Text>
  </Section>
  {summary}
  {caseEditor&&<>
   <Button title={caseEditor.saving?"Guardando…":"Guardar borrador"} secondary disabled={!caseEditor.dirty||caseEditor.saving||caseEditor.unconfirmed} onPress={caseEditor.onSave}/>
   <Text style={s.muted}>{caseEditor.unconfirmed?"No se pudo confirmar el guardado. Cierra y vuelve a abrir el borrador para verificarlo.":caseEditor.saving?"Verificando guardado…":caseEditor.dirty?"Cambios sin guardar.":"Borrador guardado."}</Text>
  </>}
  {!independentDraft&&<Button title={split&&review&&ready?"Presupuesto en revisión":"Revisar presupuesto"} disabled={!ready||(split&&review)} onPress={()=>{if(ready)setReview(true);}}/>}
  {!independentDraft&&!ready&&<Text style={s.muted}>Completa destinatario, partidas, precios y condiciones pendientes.</Text>}
  {!caseEditor&&<Button title="Nuevo" secondary onPress={()=>setNewConfirm(true)}/>}
  {newConfirm&&<BottomSheet visible title="Nuevo" onClose={()=>setNewConfirm(false)}><View style={{gap:12}}><Text style={s.text}>Descartar este presupuesto de ejemplo. Las plantillas de la sesión se conservan.</Text><Button title="Continuar" onPress={resetDraft}/><Button title="Cancelar" secondary onPress={()=>setNewConfirm(false)}/></View></BottomSheet>}
  {picker&&<QuoteTemplatePicker library={library} persistent={templateRepository} onClose={()=>setPicker(false)} onUse={t=>{const seed=templateSeed(t);if(seed&&lines.length===0){setDraft(old=>applyQuoteEditorSeed(old,seed));setNextId(nextQuoteLineId(seed.lines));setConditionsOpen(seed.warrantyPending||seed.conditionsPending);setPicker(false);}}}/>}
  {!!editing&&<LineEditor key={editing.id} line={editing} currency={currency} onSave={apply} onClose={()=>setEditing(null)} onRemove={existing?()=>{setLines(old=>old.filter(line=>line.id!==editing.id));setEditing(null);}:undefined}/>}
  {!caseEditor&&recipientOpen&&<BottomSheet visible title="Destinatario de ejemplo" onClose={()=>setRecipientOpen(false)}><View style={{gap:12}}>
   <Text style={s.muted}>No se consultan clientes reales. Introduce un nombre ficticio.</Text>
   <QuoteField label="Nombre de ejemplo" value={recipient} onChange={setRecipient}/>
   <Button title="Aplicar" disabled={!recipient.trim()} onPress={()=>setRecipientOpen(false)}/>
  </View></BottomSheet>}
  {catalogOpen&&(catalogRepository?<QuoteCatalogPicker repository={catalogRepository} currency={currency} lineId={nextId} onClose={()=>setCatalogOpen(false)} onSelect={line=>{if(lines.length>=QUOTE_MAX_LINES)return;setCatalogOpen(false);setEditing(line);setNextId(n=>n+1);}}/>:<BottomSheet visible title="Catálogo privado" onClose={()=>setCatalogOpen(false)}><PageState kind="info" title="En preparación" message="La selección real desde el catálogo adaptable se habilitará en la etapa funcional."/><Button secondary title="Cerrar" onPress={()=>setCatalogOpen(false)}/></BottomSheet>)}
 </View>;
 // One draft and one customer projection. Only the presentation changes with measured width.
 return <View style={{gap:12,minWidth:0,flexDirection:split?"row":"column",alignItems:split?"flex-start":"stretch"}} onLayout={mode==="desktop"?event=>{const width=event.nativeEvent.layout.width;setContentWidth(previous=>previous===width?previous:width);}:undefined}>
  <View style={split?{flex:1,minWidth:0}:undefined}>{!split&&review&&ready&&customer?preview:editor}</View>
  {split&&<View style={{flex:1,minWidth:0}}>{preview}</View>}
 </View>;
}

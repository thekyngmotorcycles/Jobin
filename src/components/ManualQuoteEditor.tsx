import {useMemo,useState,type ReactNode} from "react";
import {Text,TextInput,View,Switch} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {Button,Chips,PageState,useUi} from "./ui";
import {QuoteTemplatePicker,useTemplateLibrary,type TemplateLibrary} from "./QuoteTemplatePicker";
import {templateSeed,type TemplateSeed} from "../lib/quote-templates";
import {QUOTE_CURRENCIES,QUOTE_UNITS,QUOTE_MAX_LINES,QUOTE_PRICE_MODES,QUOTE_PRICE_LABELS,linePriceVisible,quoteCustomerPreview,quoteLineAmount,quoteTotals,formatQuoteMoney,type QuoteCurrency,type QuoteLine,type QuoteUnit,type QuotePriceMode} from "../lib/manual-quote";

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
type EditorProps={initialRecipient?:string;initialSeed?:TemplateSeed;sharedLibrary?:TemplateLibrary;onNew?:()=>void};
export function ManualQuoteEditor(props:EditorProps={}){
 const focused=useIsFocused();
 return focused?<ManualQuotePreview {...props}/>:null;
}
function ManualQuotePreview({initialRecipient="",initialSeed,sharedLibrary,onNew}:EditorProps){
 const {s}=useUi();
 const [recipient,setRecipient]=useState(initialRecipient);
 const localLibrary=useTemplateLibrary(),library=sharedLibrary??localLibrary;
 const [picker,setPicker]=useState(false),[newConfirm,setNewConfirm]=useState(false);
 const [warrantyPending,setWarrantyPending]=useState(initialSeed?.warrantyPending??false),[conditionsPending,setConditionsPending]=useState(initialSeed?.conditionsPending??false);
 const [currency,setCurrency]=useState<QuoteCurrency>("USD");
 const [lines,setLines]=useState<QuoteLine[]>(()=>initialSeed?.lines.map(line=>({...line}))??[]);
 const [nextId,setNextId]=useState((initialSeed?.lines.length??0)+1);
 const [editing,setEditing]=useState<QuoteLine|null>(null);
 const [recipientOpen,setRecipientOpen]=useState(false);
 const [conditionsOpen,setConditionsOpen]=useState(!!initialSeed?.warrantyPending||!!initialSeed?.conditionsPending);
 const [adjustmentsOpen,setAdjustmentsOpen]=useState(false);
 const [catalogOpen,setCatalogOpen]=useState(false);
 const [warranty,setWarranty]=useState("");
 const [conditions,setConditions]=useState("");
 const [validity,setValidity]=useState("");
 const [discount,setDiscount]=useState("0");
 const [tax,setTax]=useState("0");
 const [review,setReview]=useState(false);
 const [priceMode,setPriceMode]=useState<QuotePriceMode>("custom");
 const [pricesOpen,setPricesOpen]=useState(false);
 const customer=useMemo(()=>quoteCustomerPreview(lines,discount,tax,currency,priceMode),[lines,discount,tax,currency,priceMode]);
 const totals=useMemo(()=>quoteTotals(lines,discount,tax),[lines,discount,tax]);
 const existing=!!editing&&lines.some(line=>line.id===editing.id);
 const money=(amount:number)=>formatQuoteMoney(amount,currency);
 const ready=!!recipient.trim()&&lines.length>0&&totals!==null&&(!warrantyPending||!!warranty.trim())&&(!conditionsPending||!!conditions.trim());
 const lineMoney=(line:QuoteLine)=>{const amount=quoteLineAmount(line);return amount===null?"Pendiente":money(amount);};
 function resetDraft(){
  if(onNew){onNew();return;}
  setRecipient("");setCurrency("USD");setLines([]);setNextId(1);setEditing(null);setRecipientOpen(false);setConditionsOpen(false);setAdjustmentsOpen(false);setCatalogOpen(false);setWarranty("");setConditions("");setValidity("");setDiscount("0");setTax("0");setReview(false);setPicker(false);setNewConfirm(false);setWarrantyPending(false);setConditionsPending(false);setPriceMode("custom");setPricesOpen(false);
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
 const displayControl=<View style={s.panel}>
  <SettingsMenuRow title="Precios" value={QUOTE_PRICE_LABELS[priceMode]} icon="eye-outline" onPress={()=>setPricesOpen(true)}/>
  {pricesOpen&&<BottomSheet visible title="Precios" onClose={()=>setPricesOpen(false)}><View style={{gap:12}}><Chips<QuotePriceMode> label="Precios al cliente" values={QUOTE_PRICE_MODES} value={priceMode} onChange={setPriceMode} getLabel={v=>QUOTE_PRICE_LABELS[v]}/>
   <Text style={s.muted}>Solo total oculta todos los importes individuales. Desglose muestra todos. Personalizado permite elegir cada partida.</Text>
   {priceMode==="custom"&&lines.map(line=><View key={line.id} style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:48}}><Text style={[s.text,{flex:1}]}>{line.description}</Text><Switch accessibilityLabel={"Mostrar precio: "+line.description} value={line.showPrice===true} onValueChange={showPrice=>setLines(old=>old.map(x=>x.id===line.id?{...x,showPrice}:x))}/></View>)}
   <Button title="Listo" onPress={()=>setPricesOpen(false)}/>
  </View></BottomSheet>}
 </View>;
 if(review&&ready&&customer)return <View style={{gap:12}}>
  <Text style={s.muted}>Vista cliente · ejemplo sin envío ni almacenamiento.</Text>
  {displayControl}
  <View style={s.panel}>
   <Text style={s.h3}>Destinatario de ejemplo</Text><Text style={s.text}>{recipient.trim()}</Text>
   <Text style={s.h3}>Partidas</Text>
   {customer.lines.map(line=><View key={line.id} style={{gap:4}}><Text style={s.text}>{line.description}</Text><Text style={s.muted}>{line.quantity+" "+line.unit}{line.unitPrice!==undefined?" × "+line.unitPrice+" · "+line.amount:""}</Text></View>)}
   <Text style={s.h3}>Garantía</Text><Text style={s.text}>{warranty.trim()||"No indicada"}</Text>
   <Text style={s.h3}>Condiciones</Text><Text style={s.text}>{conditions.trim()||"No indicadas"}</Text>
   <Text style={s.h3}>Vigencia</Text><Text style={s.text}>{validity.trim()||"No indicada"}</Text>
  </View>
  <View style={s.panel}>
   {customer.breakdown&&<><Text style={s.muted}>Subtotal: {customer.breakdown.subtotal}</Text><Text style={s.muted}>Descuento: {customer.breakdown.discount}</Text><Text style={s.muted}>Impuestos: {customer.breakdown.tax}</Text></>}
   <Text style={s.h3}>Total estimado</Text><Text style={s.h2}>{customer.total}</Text>
  </View>
  <Button title="Editar" secondary onPress={()=>setReview(false)}/>
  <Button title="Enviar presupuesto · En preparación" disabled onPress={()=>{}}/>
 </View>;
 return <View style={{gap:12}}>
  <Text style={s.muted}>Vista previa privada · usa datos de ejemplo. No se guardan ni envían presupuestos.</Text>
  <View style={s.panel}>
   <SettingsMenuRow title="Cliente" value={recipient.trim()||"Seleccionar destinatario de ejemplo"} icon="person-outline" onPress={()=>setRecipientOpen(true)}/>
   <Text style={s.formLabel}>Moneda de ejemplo</Text>
   {lines.every(line=>!line.price.trim())?<Chips<QuoteCurrency> values={QUOTE_CURRENCIES} value={currency} onChange={setCurrency} label="Moneda de ejemplo"/>:<Text style={s.text}>{currency} · fija mientras haya partidas. No se convierten importes.</Text>}
  </View>
  <View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>Partidas</Text>
   {lines.length===0&&<Text style={s.muted}>Añade materiales, mano de obra o servicios.</Text>}
   {lines.map(line=><SettingsMenuRow key={line.id} title={line.description} value={lineMoney(line)} description={(line.quantity||"Cantidad pendiente")+" "+line.unit+" · "+(linePriceVisible(line,priceMode)?"Visible al cliente":"Precio oculto al cliente")} icon="document-text-outline" onPress={()=>setEditing(line)}/>)}
   <Button title="Añadir" disabled={lines.length>=QUOTE_MAX_LINES} onPress={()=>{setEditing(emptyLine(nextId));setNextId(n=>n+1);}}/>
   <Button title="Plantillas" secondary disabled={lines.length>0} onPress={()=>setPicker(true)}/>
   <Button title="Catálogo" secondary onPress={()=>setCatalogOpen(true)}/>
   {lines.length>=QUOTE_MAX_LINES&&<Text style={s.muted}>Límite de 50 partidas para esta vista previa.</Text>}
  </View>
  {displayControl}
  <Section title="Garantía y condiciones" expanded={conditionsOpen} onPress={()=>setConditionsOpen(v=>!v)}>
   <QuoteField label={warrantyPending?"Garantía pendiente":"Garantía (opcional)"} multiline maxLength={500} value={warranty} onChange={setWarranty}/>
   {warrantyPending&&<Button title="Omitir garantía" secondary onPress={()=>setWarrantyPending(false)}/>
   <QuoteField label={conditionsPending?"Condiciones pendientes":"Condiciones (opcional)"} multiline maxLength={1000} value={conditions} onChange={setConditions}/>
   {conditionsPending&&<Button title="Omitir condiciones" secondary onPress={()=>setConditionsPending(false)}/>
   <QuoteField label="Vigencia (opcional)" value={validity} onChange={setValidity}/>
  </Section>
  <Section title="Descuentos e impuestos" expanded={adjustmentsOpen} onPress={()=>setAdjustmentsOpen(v=>!v)}>
   <QuoteField label="Descuento (%)" numeric maxLength={6} value={discount} onChange={setDiscount}/>
   <QuoteField label="Impuesto (%)" numeric maxLength={6} value={tax} onChange={setTax}/>
   <Text style={s.muted}>Cálculo de prueba: descuento sobre subtotal e impuesto sobre el importe descontado. No determina impuestos legales ni reglas fiscales.</Text>
  </Section>
  {summary}
  <Button title="Revisar presupuesto" disabled={!ready} onPress={()=>{if(ready)setReview(true);}}/>
  {!ready&&<Text style={s.muted}>Completa destinatario, partidas, precios y condiciones pendientes.</Text>}
  <Button title="Nuevo" secondary onPress={()=>setNewConfirm(true)}/>
  {newConfirm&&<BottomSheet visible title="Nuevo" onClose={()=>setNewConfirm(false)}><View style={{gap:12}}><Text style={s.text}>Descartar este presupuesto de ejemplo. Las plantillas de la sesión se conservan.</Text><Button title="Continuar" onPress={resetDraft}/><Button title="Cancelar" secondary onPress={()=>setNewConfirm(false)}/></View></BottomSheet>}
  {picker&&<QuoteTemplatePicker library={library} onClose={()=>setPicker(false)} onUse={t=>{const seed=templateSeed(t);if(seed&&lines.length===0){setPriceMode("custom");setLines(seed.lines);setNextId(seed.lines.length+1);setWarrantyPending(seed.warrantyPending);setConditionsPending(seed.conditionsPending);setConditionsOpen(seed.warrantyPending||seed.conditionsPending);setPicker(false);}}}/>}
  {!!editing&&<LineEditor key={editing.id} line={editing} currency={currency} onSave={apply} onClose={()=>setEditing(null)} onRemove={existing?()=>{setLines(old=>old.filter(line=>line.id!==editing.id));setEditing(null);}:undefined}/>}
  {recipientOpen&&<BottomSheet visible title="Destinatario de ejemplo" onClose={()=>setRecipientOpen(false)}><View style={{gap:12}}>
   <Text style={s.muted}>No se consultan clientes reales. Introduce un nombre ficticio.</Text>
   <QuoteField label="Nombre de ejemplo" value={recipient} onChange={setRecipient}/>
   <Button title="Aplicar" disabled={!recipient.trim()} onPress={()=>setRecipientOpen(false)}/>
  </View></BottomSheet>}
  {catalogOpen&&<BottomSheet visible title="Catálogo privado" onClose={()=>setCatalogOpen(false)}><PageState kind="info" title="En preparación" message="La selección real desde el catálogo adaptable se habilitará en la etapa funcional."/><Button secondary title="Cerrar" onPress={()=>setCatalogOpen(false)}/></BottomSheet>}
 </View>;
}

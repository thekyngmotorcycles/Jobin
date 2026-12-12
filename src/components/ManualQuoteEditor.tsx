import {useMemo,useState,type ReactNode} from "react";
import {Text,TextInput,View} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {BottomSheet} from "./social-ui";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {Button,Chips,PageState,useUi} from "./ui";
import {QUOTE_CURRENCIES,QUOTE_UNITS,QUOTE_MAX_LINES,quoteLineAmount,quoteTotals,formatQuoteMoney,type QuoteCurrency,type QuoteLine,type QuoteUnit} from "../lib/manual-quote";

const emptyLine=(id:number):QuoteLine=>({id,description:"",quantity:"1",unit:"unidad",price:""});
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
export function ManualQuoteEditor(){
 const focused=useIsFocused();
 return focused?<ManualQuotePreview/>:null;
}
function ManualQuotePreview(){
 const {s}=useUi();
 const [recipient,setRecipient]=useState("");
 const [currency,setCurrency]=useState<QuoteCurrency>("USD");
 const [lines,setLines]=useState<QuoteLine[]>([]);
 const [nextId,setNextId]=useState(1);
 const [editing,setEditing]=useState<QuoteLine|null>(null);
 const [recipientOpen,setRecipientOpen]=useState(false);
 const [conditionsOpen,setConditionsOpen]=useState(false);
 const [adjustmentsOpen,setAdjustmentsOpen]=useState(false);
 const [catalogOpen,setCatalogOpen]=useState(false);
 const [warranty,setWarranty]=useState("");
 const [conditions,setConditions]=useState("");
 const [validity,setValidity]=useState("");
 const [discount,setDiscount]=useState("0");
 const [tax,setTax]=useState("0");
 const [review,setReview]=useState(false);
 const totals=useMemo(()=>quoteTotals(lines,discount,tax),[lines,discount,tax]);
 const existing=!!editing&&lines.some(line=>line.id===editing.id);
 const money=(amount:number)=>formatQuoteMoney(amount,currency);
 const ready=!!recipient.trim()&&lines.length>0&&totals!==null;
 function apply(line:QuoteLine){
  if(quoteLineAmount(line)===null)return;
  setLines(old=>old.some(item=>item.id===line.id)?old.map(item=>item.id===line.id?line:item):old.length<QUOTE_MAX_LINES?[...old,line]:old);
  setEditing(null);
 }
 const summary=totals?<View style={s.panel}>
  {([{label:"Subtotal",value:money(totals.subtotal)},{label:"Descuento",value:"− "+money(totals.discount)},{label:"Impuestos",value:money(totals.tax)}]).map(item=><View key={item.label} style={{flexDirection:"row",alignItems:"center",gap:8,flexWrap:"wrap"}}><Text style={[s.muted,{flex:1}]}>{item.label}</Text><Text style={s.text}>{item.value}</Text></View>)}
  <Text style={s.h3}>Total estimado</Text><Text style={[s.h2,{fontVariant:["tabular-nums"]}]}>{money(totals.total)}</Text>
 </View>:<PageState kind="info" message="Revisa los importes y los porcentajes (0–100). No se calcula un total con datos inválidos."/>;
 if(review&&ready)return <View style={{gap:12}}>
  <Text style={s.muted}>Revisión de ejemplo · sin validez comercial, sin envío ni almacenamiento.</Text>
  <View style={s.panel}>
   <Text style={s.h3}>Destinatario de ejemplo</Text><Text style={s.text}>{recipient.trim()}</Text>
   <Text style={s.h3}>Partidas</Text>
   {lines.map(line=><View key={line.id} style={{gap:4}}><Text style={s.text}>{line.description}</Text><Text style={s.muted}>{line.quantity+" "+line.unit+" × "+money(quoteLineAmount({...line,quantity:"1"})??0)+" · "+money(quoteLineAmount(line)??0)}</Text></View>)}
   <Text style={s.h3}>Garantía</Text><Text style={s.text}>{warranty.trim()||"No indicada"}</Text>
   <Text style={s.h3}>Condiciones</Text><Text style={s.text}>{conditions.trim()||"No indicadas"}</Text>
   <Text style={s.h3}>Vigencia</Text><Text style={s.text}>{validity.trim()||"No indicada"}</Text>
  </View>
  {summary}
  <Button title="Volver a editar" secondary onPress={()=>setReview(false)}/>
  <Button title="Enviar presupuesto · En preparación" disabled onPress={()=>{}}/>
 </View>;
 return <View style={{gap:12}}>
  <Text style={s.muted}>Vista previa privada · usa datos de ejemplo. No se guardan ni envían presupuestos.</Text>
  <View style={s.panel}>
   <SettingsMenuRow title="Cliente" value={recipient.trim()||"Seleccionar destinatario de ejemplo"} icon="person-outline" onPress={()=>setRecipientOpen(true)}/>
   <Text style={s.formLabel}>Moneda de ejemplo</Text>
   {lines.length===0?<Chips<QuoteCurrency> values={QUOTE_CURRENCIES} value={currency} onChange={setCurrency} label="Moneda de ejemplo"/>:<Text style={s.text}>{currency} · fija mientras haya partidas. No se convierten importes.</Text>}
  </View>
  <View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>Partidas</Text>
   {lines.length===0&&<Text style={s.muted}>Añade materiales, mano de obra o servicios.</Text>}
   {lines.map(line=><SettingsMenuRow key={line.id} title={line.description} value={money(quoteLineAmount(line)??0)} description={line.quantity+" "+line.unit+" × "+money(quoteLineAmount({...line,quantity:"1"})??0)} icon="document-text-outline" onPress={()=>setEditing(line)}/>)}
   <Button title="Añadir partida manual" disabled={lines.length>=QUOTE_MAX_LINES} onPress={()=>{setEditing(emptyLine(nextId));setNextId(n=>n+1);}}/>
   <Button title="Catálogo privado" secondary onPress={()=>setCatalogOpen(true)}/>
   {lines.length>=QUOTE_MAX_LINES&&<Text style={s.muted}>Límite de 50 partidas para esta vista previa.</Text>}
  </View>
  <Section title="Garantía y condiciones" expanded={conditionsOpen} onPress={()=>setConditionsOpen(v=>!v)}>
   <QuoteField label="Garantía (opcional)" multiline maxLength={500} value={warranty} onChange={setWarranty}/>
   <QuoteField label="Condiciones (opcional)" multiline maxLength={1000} value={conditions} onChange={setConditions}/>
   <QuoteField label="Vigencia (opcional)" value={validity} onChange={setValidity}/>
  </Section>
  <Section title="Descuentos e impuestos" expanded={adjustmentsOpen} onPress={()=>setAdjustmentsOpen(v=>!v)}>
   <QuoteField label="Descuento (%)" numeric maxLength={6} value={discount} onChange={setDiscount}/>
   <QuoteField label="Impuesto (%)" numeric maxLength={6} value={tax} onChange={setTax}/>
   <Text style={s.muted}>Cálculo de prueba: descuento sobre subtotal e impuesto sobre el importe descontado. No determina impuestos legales ni reglas fiscales.</Text>
  </Section>
  {summary}
  <Button title="Revisar presupuesto" disabled={!ready} onPress={()=>{if(ready)setReview(true);}}/>
  {!ready&&<Text style={s.muted}>Indica un destinatario de ejemplo y al menos una partida válida.</Text>}
  {!!editing&&<LineEditor key={editing.id} line={editing} currency={currency} onSave={apply} onClose={()=>setEditing(null)} onRemove={existing?()=>{setLines(old=>old.filter(line=>line.id!==editing.id));setEditing(null);}:undefined}/>}
  {recipientOpen&&<BottomSheet visible title="Destinatario de ejemplo" onClose={()=>setRecipientOpen(false)}><View style={{gap:12}}>
   <Text style={s.muted}>No se consultan clientes reales. Introduce un nombre ficticio.</Text>
   <QuoteField label="Nombre de ejemplo" value={recipient} onChange={setRecipient}/>
   <Button title="Aplicar" disabled={!recipient.trim()} onPress={()=>setRecipientOpen(false)}/>
  </View></BottomSheet>}
  {catalogOpen&&<BottomSheet visible title="Catálogo privado" onClose={()=>setCatalogOpen(false)}><PageState kind="info" title="En preparación" message="La selección desde tu catálogo se habilitará en QUOTE-04."/><Button secondary title="Cerrar" onPress={()=>setCatalogOpen(false)}/></BottomSheet>}
 </View>;
}

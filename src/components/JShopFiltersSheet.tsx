import {Ionicons} from "@expo/vector-icons";
import {useState} from "react";
import {Pressable,Text,TextInput,View} from "react-native";
import {DEFAULT_JSHOP_FILTERS,JSHOP_CATEGORIES,JSHOP_CONDITIONS,JSHOP_CURRENCIES,jshopFilterError,type JShopFilters} from "../lib/jshop-model";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {jobeenTokens} from "../theme/jobeen";
import {JOBEEN_TYPE} from "../theme/typography";
import {JShopButton} from "./JShopUI";
import {BottomSheet} from "./social-ui";

const orders=[{id:"recent",label:"Más recientes"},{id:"price_low",label:"Menor precio"},{id:"price_high",label:"Mayor precio"}] as const;

export function JShopFiltersSheet({filters,onApply,onClose}:{filters:JShopFilters;onApply:(filters:JShopFilters)=>void;onClose:()=>void}){
 const {theme}=useTheme(),t=jobeenTokens(theme);
 const [pending,setPending]=useState(filters),[error,setError]=useState("");
 const title=(label:string)=><Text accessibilityRole="header" style={{color:t.ink,fontWeight:"700"}}>{label}</Text>;
 const choice=(label:string,selected:boolean,onPress:()=>void)=><Pressable key={label}
  accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:selected}} aria-checked={selected} onPress={onPress}
  style={{minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:13,justifyContent:"center",borderRadius:18,backgroundColor:selected?t.ink:t.cream}}>
  <Text style={{color:selected?t.bg:t.ink,fontWeight:"700"}}>{label}</Text>
 </Pressable>;
 const patch=(next:Partial<JShopFilters>)=>{setError("");setPending(previous=>({...previous,...next}));};
 function apply(){
  const error=jshopFilterError(pending);
  if(error){setError(error);return;}
  onApply(pending);
 }
 return <BottomSheet visible onClose={onClose} title="Filtrar artículos">
  <View style={{gap:12,paddingTop:8}}>
   {title("Categoría")}
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
    {JSHOP_CATEGORIES.map(category=>choice(category,pending.category===category,()=>patch({category})))}
   </View>
   {title("Condición")}
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
    {(["Todas",...JSHOP_CONDITIONS] as const).map(condition=>choice(condition,pending.condition===condition,()=>patch({condition})))}
   </View>
   {title("Moneda y precio")}
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
    {([null,...JSHOP_CURRENCIES] as const).map(currency=>choice(currency??"Cualquier moneda",pending.currency===currency,
     ()=>patch(currency?{currency}:{currency,minPrice:"",maxPrice:"",order:"recent"})))}
   </View>
   <View style={{flexDirection:"row",gap:10}}>
    {([{field:"minPrice",label:"Mínimo"},{field:"maxPrice",label:"Máximo"}] as const).map(({field,label})=>
     <TextInput key={field} accessibilityLabel={"Precio "+label.toLowerCase()} keyboardType="decimal-pad"
      placeholder={label} placeholderTextColor={t.ink2} value={pending[field]} onChangeText={value=>patch({[field]:value})}
      style={{flex:1,minWidth:0,minHeight:JOBEEN_CONTROL.inputHeight,borderWidth:1,borderColor:t.outline,borderRadius:JOBEEN_CONTROL.inputRadius,paddingHorizontal:12,color:t.ink,fontSize:JOBEEN_TYPE.input,backgroundColor:t.surface}}/>)}
   </View>
   {title("Ordenar por")}
   {orders.map(({id,label})=><Pressable key={id} accessibilityRole="radio" accessibilityLabel={label} accessibilityState={{checked:pending.order===id}} aria-checked={pending.order===id}
    onPress={()=>patch({order:id})} style={{minHeight:JOBEEN_CONTROL.touchTarget,flexDirection:"row",alignItems:"center",gap:10}}>
    <Ionicons name={pending.order===id?"radio-button-on":"radio-button-off"} size={22} color={t.ink}/>
    <Text style={{color:t.ink}}>{label}</Text>
   </Pressable>)}
   {!!error&&<Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={{color:t.ink2}}>{error}</Text>}
   <View style={{flexDirection:"row",gap:10}}>
    <View style={{flex:1}}><JShopButton title="Limpiar" secondary onPress={()=>patch({...DEFAULT_JSHOP_FILTERS,query:filters.query})}/></View>
    <View style={{flex:1}}><JShopButton title="Aplicar" onPress={apply}/></View>
   </View>
  </View>
 </BottomSheet>;
}

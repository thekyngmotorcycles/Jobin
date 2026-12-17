import {Ionicons} from "@expo/vector-icons";
import {Pressable,Text,TextInput,View,useWindowDimensions} from "react-native";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {royalHiveTypography} from "../theme/typography";
import {useUi} from "./ui";

export function InboxHeader({searchOpen,query,onSearch,onQuery,onCompose,onOptions,searchLabel}:{
 searchOpen:boolean;query:string;onSearch:()=>void;onQuery:(value:string)=>void;onCompose?:()=>void;
 onOptions:()=>void;searchLabel:string;
}){
 const {s,colors}=useUi();
 const {width}=useWindowDimensions();
 const {type,lineHeight}=royalHiveTypography(width,true);
 const action=(icon:keyof typeof Ionicons.glyphMap,label:string,onPress:()=>void,expanded?:boolean)=>
  <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={expanded===undefined?undefined:{expanded}}
   onPress={onPress} style={({pressed})=>({width:48,minHeight:48,alignItems:"center",justifyContent:"center",opacity:pressed?0.65:1})}>
   <Ionicons name={icon} size={JOBEEN_CONTROL.secondaryIcon} color={colors.ink}/>
  </Pressable>;
 return <View style={{gap:4}}>
  <View style={{flexDirection:"row",alignItems:"center",minHeight:48,marginHorizontal:-12}}>
   <View style={{width:96,flexDirection:"row"}}>{action("ellipsis-horizontal","Opciones de mensajes",onOptions)}</View>
   <Text accessibilityRole="header" style={[s.h2,{flex:1,minWidth:0,textAlign:"center",fontSize:type.headline,lineHeight:lineHeight.headline}]}>Mensajes</Text>
   <View style={{width:96,flexDirection:"row",justifyContent:"flex-end"}}>
    {action(searchOpen?"close":"search-outline",searchOpen?"Cerrar búsqueda":"Buscar conversaciones",onSearch,searchOpen)}
    {onCompose&&action("create-outline","Nuevo mensaje",onCompose)}
   </View>
  </View>
  {searchOpen&&<TextInput autoFocus accessibilityLabel={searchLabel} autoCorrect={false} value={query} onChangeText={onQuery}
   maxLength={100} placeholder={searchLabel} placeholderTextColor={colors.muted} returnKeyType="search" style={s.formInput}/>}
 </View>;
}

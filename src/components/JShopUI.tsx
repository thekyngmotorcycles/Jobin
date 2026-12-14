import {Ionicons} from "@expo/vector-icons";
import {memo,type ComponentProps,type ReactNode} from "react";
import {Image as ExpoImage} from "expo-image";
import {Image,Pressable,Text,View,useWindowDimensions} from "react-native";
import {PageFrame} from "./ui";
import {jshopItemGeometry} from "./JShopListingSkeleton";
import {useTheme} from "../state/ThemeProvider";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL,profileActionSurface} from "../theme/control-metrics";
import {jobeenTokens} from "../theme/jobeen";
import {formatJShopPrice,type JShopDraft,type JShopListing} from "../lib/jshop-model";

type Icon=ComponentProps<typeof Ionicons>["name"];
export function JShopButton({title,onPress,icon,secondary=false,disabled=false,compact=false,grow=false}:{
 title:string;onPress:()=>void;icon?:Icon;secondary?:boolean;disabled?:boolean;compact?:boolean;grow?:boolean;
}){
 const {theme,colors}=useTheme();const t=jobeenTokens(theme);
 const {type,lineHeight,adaptive}=useRoyalHiveTypography();
 return <Pressable accessibilityRole="button" accessibilityLabel={title} disabled={disabled} onPress={onPress}
  style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,paddingHorizontal:compact?13:18,paddingVertical:adaptive?8:10,flex:grow?1:undefined,minWidth:grow?0:undefined,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,borderRadius:JOBEEN_CONTROL.buttonRadius,
   borderWidth:adaptive?0:secondary?1:0,borderColor:t.outline,backgroundColor:adaptive?colors.transparent:secondary?t.surface:t.yellow,opacity:disabled?0.45:pressed?0.75:1})}>
  {adaptive&&<View pointerEvents="none" style={profileActionSurface(secondary?t.surface:t.yellow,secondary?t.line:undefined)}/>}
  {!!icon&&<Ionicons name={icon} size={adaptive?18:19} color={secondary?t.ink:t.onYellow}/>}
  <Text style={{color:secondary?t.ink:t.onYellow,fontSize:type.action,lineHeight:lineHeight.action,fontWeight:adaptive?"600":"700",flexShrink:1,textAlign:"center"}}>{title}</Text>
 </Pressable>;
}
export function JShopIconButton({icon,label,caption,onPress,selected=false,disabled=false,navigationChrome=false,toolbar=false}:{
 icon:Icon;label:string;caption?:string;onPress:()=>void;selected?:boolean;disabled?:boolean;navigationChrome?:boolean;toolbar?:boolean;
}){
 const {theme,colors}=useTheme();const t=jobeenTokens(theme);
 const {type}=useRoyalHiveTypography();
 return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{selected,disabled}} disabled={disabled} onPress={onPress}
  style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,width:caption?undefined:JOBEEN_CONTROL.touchTarget,flex:caption?1:undefined,paddingVertical:caption?4:0,borderRadius:navigationChrome?24:JOBEEN_CONTROL.buttonRadius,borderWidth:navigationChrome||toolbar?0:1,borderColor:t.outline,backgroundColor:selected?t.cream:navigationChrome||toolbar?colors.transparent:t.surface,alignItems:"center",justifyContent:"center",opacity:disabled?0.42:pressed?0.7:1})}>
  <Ionicons name={icon} size={toolbar?JOBEEN_CONTROL.secondaryIcon:JOBEEN_CONTROL.icon} color={t.ink}/>
  {caption&&<Text style={{color:t.ink,fontSize:type.caption,textAlign:"center"}}>{caption}</Text>}
 </Pressable>;
}
export function JShopPage({children}:{children:ReactNode}){
 return <PageFrame kind="management" bottomPadding={42}>{children}</PageFrame>;
}
export function JShopTitle({title,subtitle,right}:{
 title:string;subtitle?:string;right?:ReactNode;
}){
 const {theme}=useTheme();const t=jobeenTokens(theme);
 const {type,lineHeight,adaptive}=useRoyalHiveTypography();
 return <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:12}}>
  <View style={{flex:1,gap:3}}>
   <Text accessibilityRole="header" style={{fontSize:type.pageTitle,lineHeight:lineHeight.pageTitle,fontWeight:adaptive?"600":"800",letterSpacing:-0.5,color:t.ink}}>{title}</Text>
   {!!subtitle&&<Text style={{fontSize:type.body,lineHeight:lineHeight.body,color:t.ink2}}>{subtitle}</Text>}
  </View>
  {right}
 </View>;
}
export function JShopPhoto({uri,large=false,publicThumbnail=false}:{uri?:string|null;large?:boolean;publicThumbnail?:boolean}){
 const {theme}=useTheme();const t=jobeenTokens(theme);
 return <View style={{width:"100%",aspectRatio:large?1.17:1,backgroundColor:t.cream,alignItems:"center",justifyContent:"center",overflow:"hidden",borderRadius:large?20:15}}>
  {uri&&publicThumbnail?<ExpoImage source={uri} recyclingKey={uri} contentFit="cover" cachePolicy="memory-disk" allowDownscaling style={{width:"100%",height:"100%"}}/>:uri?<Image source={{uri}} resizeMode="cover" style={{width:"100%",height:"100%"}}/>:<Ionicons name="bag-handle-outline" size={large?56:34} color={t.ink2}/>}
 </View>;
}
export const JShopItemCard=memo(function JShopItemCard({item,onOpen,onFavorite,saved=false,grid=false}:{
 item:JShopListing|JShopDraft;onOpen:(id:string)=>void;onFavorite?:(id:string)=>void;saved?:boolean;grid?:boolean;
}){
 const {theme}=useTheme();const t=jobeenTokens(theme);
 const draft="ownerId" in item;
 const {width}=useWindowDimensions();
 const {type,lineHeight,adaptive}=useRoyalHiveTypography();
 const {imageSize,gap,minHeight,padding}=jshopItemGeometry(width);
 return <Pressable accessibilityRole="button" accessibilityLabel={"Ver "+item.title} onPress={()=>onOpen(item.id)}
  style={({pressed})=>({width:"100%",minHeight,flexGrow:grid?1:undefined,borderRadius:JOBEEN_CONTROL.cardRadius,padding,backgroundColor:t.surface,
   borderWidth:1,borderColor:t.line,flexDirection:grid?"column":"row",alignItems:grid?"stretch":"flex-start",gap,opacity:pressed?0.8:1})}>
  <View style={{width:grid?"100%":imageSize,flexShrink:0}}>
   <JShopPhoto uri={item.photos[0]} publicThumbnail={!draft&&item.status==="published"}/>
   {draft?<View style={{position:"absolute",top:6,left:6,backgroundColor:t.cream,paddingVertical:4,paddingHorizontal:6,borderRadius:8}}>
    <Text style={{fontSize:10,color:t.ink,fontWeight:"700"}}>Borrador</Text>
   </View>:item.status!=="published"?<View style={{position:"absolute",top:6,left:6,backgroundColor:t.cream,paddingVertical:4,paddingHorizontal:6,borderRadius:8}}>
    <Text style={{fontSize:10,color:t.ink,fontWeight:"700"}}>{item.status==="sold"?"Vendido":"Pausado"}</Text>
   </View>:null}
  </View>
  <View style={{flex:1,minWidth:0,gap:6}}>
   <Text numberOfLines={2} style={{color:t.ink,fontWeight:adaptive?"600":"700",fontSize:type.body,lineHeight:lineHeight.body,minHeight:grid?2*lineHeight.body:undefined}}>{item.title}</Text>
   <Text numberOfLines={1} style={{color:t.ink,fontSize:type.sectionTitle,fontWeight:adaptive?"700":"800"}}>{formatJShopPrice(item.price,item.currency)}</Text>
   <Text numberOfLines={2} style={{color:t.ink2,fontSize:12}}>{item.condition}{item.location?" · "+item.location:""}</Text>
   {!draft&&<Text numberOfLines={1} style={{color:t.ink2,fontSize:12,minHeight:15}}>{item.sellerName}</Text>}
  </View>
  {!!onFavorite&&<Pressable accessibilityRole="button" accessibilityLabel={saved?"Quitar de guardados":"Guardar favorito"}
   onPress={event=>{event.stopPropagation();onFavorite(item.id);}}
   style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,borderRadius:24,backgroundColor:t.cream,alignItems:"center",justifyContent:"center",...(grid?{position:"absolute",top:padding+4,right:padding+4}:{})}}>
   <Ionicons name={saved?"heart":"heart-outline"} size={20} color={t.ink}/>
  </Pressable>}
 </Pressable>;
});
export function JShopEmpty({icon,title,description,action}:{
 icon:Icon;title:string;description?:string;action?:{title:string;onPress:()=>void};
}){
 const {theme,colors}=useTheme();const t=jobeenTokens(theme);
 const {type,lineHeight,adaptive}=useRoyalHiveTypography();
 return <View style={{borderWidth:adaptive?0:1,borderColor:t.line,borderRadius:JOBEEN_CONTROL.cardRadius,backgroundColor:adaptive?colors.transparent:t.surface,paddingHorizontal:adaptive?12:22,paddingVertical:adaptive?20:34,alignItems:"center",gap:adaptive?8:12}}>
  <View style={{width:adaptive?36:66,height:adaptive?36:66,borderRadius:24,backgroundColor:adaptive?colors.transparent:t.cream,alignItems:"center",justifyContent:"center"}}>
   <Ionicons name={icon} size={adaptive?24:30} color={adaptive?t.ink2:t.ink}/>
  </View>
  <Text style={{fontSize:adaptive?type.body:17,fontWeight:adaptive?"500":"800",color:t.ink,textAlign:"center"}}>{title}</Text>
  {!!description&&<Text style={{fontSize:adaptive?type.secondary:13,lineHeight:adaptive?lineHeight.secondary:20,color:t.ink2,textAlign:"center"}}>{description}</Text>}
  {action&&<View style={{marginTop:6}}><JShopButton title={action.title} onPress={action.onPress} icon="arrow-forward-outline"/></View>}
 </View>;
}

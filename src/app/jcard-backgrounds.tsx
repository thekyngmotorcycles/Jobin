import {JCARD_MATERIAL_METRICS} from "../theme/jcard-material-finish";
import {useCallback,useRef,useState} from "react";
import {useFocusEffect} from "expo-router";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {Alert,ActivityIndicator,ScrollView,Pressable,Text,View,useWindowDimensions} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {readJCardAppearance,saveJCardAppearance} from "../lib/jcard-appearance";
import {Ionicons} from "@expo/vector-icons";
import {useTheme} from "../state/ThemeProvider";
import {jcardArtTokens} from "../theme/jobeen";
import {jcardSurfaceSize,jcardProfilePortraitMetrics} from "../theme/jcard";
import {JCardPremiumTexture} from "../components/JCardPremiumTexture";
import {JCardStaticSurface} from "../components/JCardStaticSurface";
import {JobeenHoneycomb} from "../components/JobinCard";
import {JCARD_ENGRAVINGS,type JCardEngraving} from "../theme/jcard-engraving";
import {engravingSources} from "../theme/jcard-engraving-assets";
import {JCardPremiumSample} from "../components/JCardPremiumSample";
import {JCARD_BACKGROUND_GROUPS,isPremiumBackground,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
import {loadWorkspace,loadCatalog} from "../lib/professional-api";
import {loadCloudHistory,readCloudBusiness,readBusinessRating} from "../lib/jcard-cloud";
import {identityVerified} from "../lib/identity-status";
import {EMPTY_BUSINESS_CARD} from "../lib/business-card-cache";
import {readJCardVisibility,type JCardVisibility} from "../lib/jcard-visibility";
import {employmentMonths} from "../lib/employment";
import type {CardData} from "../lib/jcard";

export default function JCardBackgroundGallery({side="personal"}:{side?:"personal"|"business"}){
 const {colors,theme}=useTheme(),{width,height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const [selected,setSelected]=useState<JCardPremiumBackgroundId>("original");
 const [saved,setSaved]=useState<JCardPremiumBackgroundId>("original");
 const [engraving,setEngraving]=useState<JCardEngraving>("none");
 const [savedEngraving,setSavedEngraving]=useState<JCardEngraving>("none");
 const [preview,setPreview]=useState<{card:CardData;scope:MessageScope;visibility:JCardVisibility}|null>(null);
 const [saving,setSaving]=useState(false),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 const scopeRef=useRef<MessageScope|null>(null),writing=useRef(false);
 useFocusEffect(useCallback(()=>{
  let active=true;scopeRef.current=null;setPreview(null);setError("");setSelected("original");setSaved("original");
  void(async()=>{try{
   const scope=await captureMessageScope();
   const [value,workspace,visibility,verified,business,rating,history,catalog]=await Promise.all([
    readJCardAppearance(scope.owner,side,scope),loadWorkspace(scope),readJCardVisibility(scope.owner,scope),identityVerified(scope.owner),
    side==="business"?readCloudBusiness(scope.owner,scope):Promise.resolve(null),
    side==="business"?readBusinessRating(scope.owner):Promise.resolve({rating:null,count:0}),
    side==="personal"?loadCloudHistory(scope.owner,scope,false).catch(()=>null):Promise.resolve(null),
    side==="personal"?loadCatalog().catch(()=>null):Promise.resolve(null)
   ]);
   await assertMessageScope(scope);if(!active||!workspace||workspace.card.id!==scope.owner)return;
   const normalize=(v:string)=>v.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
   const professionKey=(v:string)=>workspace.professions.find(p=>p.profession_code===v||normalize(p.label)===normalize(v))?.profession_code??catalog?.professions.find(p=>p.code===v||normalize(p.label)===normalize(v))?.code??normalize(v);
   const primary=workspace.professions.find(p=>p.primary_profession)?.profession_code??professionKey(workspace.card.role);
   const months=history?employmentMonths(history.rows.filter(row=>(row.professions?.length?row.professions:[row.role]).some(v=>professionKey(v)===primary))):undefined;
   const card:CardData={...workspace.card,identityVerified:verified,rating:null,reviewCount:0,primaryExperienceMonths:months,years:months===undefined?workspace.card.years:Math.floor(months/12),business:{...EMPTY_BUSINESS_CARD,...business,rating:rating.rating,reviewCount:rating.count}};
   scopeRef.current=scope;setSelected(value.id);setSaved(value.id);setEngraving(value.engraving);setSavedEngraving(value.engraving);setPreview({card,scope,visibility});
  }catch{if(active)setError("No se pudo cargar tu JCard. Inténtalo nuevamente.");}})();
  return()=>{active=false;scopeRef.current=null;setPreview(null);setSelected("original");setSaved("original");};
 },[side,retry]));
 const apply=async()=>{
  const scope=scopeRef.current;if(!scope||writing.current||!preview)return;
  writing.current=true;setSaving(true);const id=selected,chosenEngraving=engraving;
  try{
   await saveJCardAppearance(scope.owner,id,side,scope,chosenEngraving);
   await assertMessageScope(scope);
   if(scopeRef.current===scope){setSaved(id);setSavedEngraving(chosenEngraving);Alert.alert("JCard actualizada","La apariencia se guardó y estará visible en tu perfil.");}
  }catch(e){if(scopeRef.current===scope)Alert.alert("No se pudo guardar",e instanceof Error?e.message:"Inténtalo de nuevo.");}
  finally{writing.current=false;setSaving(false);}
 };
 const geometry=jcardSurfaceSize({screenWidth:width,fontScale,theme,profile:true,horizontalInset:16});
 const fixed=height-insets.top-insets.bottom-geometry.height-jcardProfilePortraitMetrics(geometry.width).height>=246;
 const cell=Math.min(126,Math.floor((width-48)/3)),tileHeight=Math.round(cell*.68),art=jcardArtTokens(theme);
 const header=preview?<JCardPremiumSample id={selected} side={side} engraving={engraving} {...preview}/>:<View style={{minHeight:110,alignItems:"center",justifyContent:"center",gap:8}}>{error?<><Text style={{color:colors.ink,textAlign:"center"}}>{error}</Text><Pressable onPress={()=>setRetry(v=>v+1)}><Text style={{color:colors.ink}}>Reintentar</Text></Pressable></>:<ActivityIndicator color={colors.ink}/>}</View>;
 return <View style={{flex:1,backgroundColor:colors.paper}}>
  {fixed&&<View style={{paddingTop:8,paddingBottom:8}}>{header}</View>}
  <ScrollView style={{flex:1}} contentContainerStyle={{paddingBottom:12,gap:12}}>
   {!fixed&&<View style={{paddingTop:8}}>{header}</View>}
   {engravingSources[selected]&&<View style={{gap:8,paddingHorizontal:16}}>
    <Text accessibilityRole="header" style={{fontSize:15,fontWeight:"700",color:colors.ink}}>Grabado</Text>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{gap:8}}>
     {JCARD_ENGRAVINGS.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:engraving===item.id}}
       accessibilityLabel={item.name} onPress={()=>setEngraving(item.id)} style={{width:cell,gap:5,alignItems:"center",minHeight:48}}>
       <View pointerEvents="none" style={{width:cell,height:tileHeight,borderRadius:JCARD_MATERIAL_METRICS.radius,overflow:"hidden",borderWidth:engraving===item.id?2:1,borderColor:engraving===item.id?colors.ink:colors.line}}>
        <JCardPremiumTexture id={selected} width={cell} height={tileHeight} engraving={item.id} side={side}/>
       </View>
       <Text numberOfLines={2} style={{fontSize:11,color:colors.ink,textAlign:"center"}}>{item.name}</Text>
     </Pressable>)}
    </ScrollView>
   </View>}
   {JCARD_BACKGROUND_GROUPS.map(group=><View key={group.label} style={{gap:8}}>
    <View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center",paddingHorizontal:16}}>
     <Text accessibilityRole="header" style={{fontSize:15,fontWeight:"700",color:colors.ink}}>{group.label}</Text>
     <Text style={{fontSize:12,color:colors.muted}}>{group.access}</Text>
    </View>
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{paddingHorizontal:16,gap:8}}>
     {group.items.map(item=><Pressable key={item.id} accessibilityRole="button" accessibilityState={{selected:selected===item.id}} accessibilityLabel={"Vista previa "+item.name+(isPremiumBackground(item.id)?", colección Premium":"")} onPress={()=>setSelected(item.id)} style={{width:cell,alignItems:"center",gap:5}}>
      <View style={{width:cell,height:tileHeight,borderRadius:JCARD_MATERIAL_METRICS.radius,overflow:"hidden",borderWidth:selected===item.id?2:1,borderColor:selected===item.id?colors.ink:colors.line,backgroundColor:item.id==="original"?(side==="business"?art.biz:art.surface):item.base}}>
       {item.id==="original"?<><JCardStaticSurface width={cell} height={tileHeight} radius={JCARD_MATERIAL_METRICS.radius} light={theme==="light"}/>{theme==="light"&&<JobeenHoneycomb color={art.bizBorder} compact/>}</>:<JCardPremiumTexture id={item.id} width={cell} height={tileHeight}/>}
       {isPremiumBackground(item.id)&&<View pointerEvents="none" style={{position:"absolute",right:4,top:4,width:23,height:23,borderRadius:12,alignItems:"center",justifyContent:"center",backgroundColor:colors.card}}><Ionicons name="lock-closed-outline" size={13} color={colors.ink}/></View>}
       {selected===item.id&&<View pointerEvents="none" style={{position:"absolute",bottom:4,right:4,width:22,height:22,borderRadius:11,backgroundColor:colors.card,justifyContent:"center",alignItems:"center"}}><Ionicons name="checkmark" size={15} color={colors.ink}/></View>}
      </View>
      <Text numberOfLines={2} style={{fontSize:11,color:colors.ink,textAlign:"center"}}>{item.id==="original"?"Royal Hive":item.name}</Text>
     </Pressable>)}
    </ScrollView>
   </View>)}
  </ScrollView>
  <View style={{paddingHorizontal:16,paddingTop:8,paddingBottom:Math.max(insets.bottom,8),borderTopWidth:1,borderColor:colors.line,backgroundColor:colors.paper}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Aplicar fondo a mi JCard" accessibilityState={{disabled:saving||!preview}} disabled={saving||!preview} onPress={()=>void apply()} style={{minHeight:48,borderRadius:24,backgroundColor:colors.ink,opacity:(saving||!preview)?0.5:1,alignItems:"center",justifyContent:"center"}}><Text style={{color:colors.paper,fontWeight:"700",fontSize:14}}>{saving?"Guardando…":selected===saved&&engraving===savedEngraving?"Aplicar apariencia actual":"Aplicar apariencia"}</Text></Pressable>
  </View>
 </View>;
}

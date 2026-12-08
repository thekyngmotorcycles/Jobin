import {useCallback,useRef,useState,type ReactNode} from "react";
import * as Updates from "expo-updates";
import {MaterialDiagnosticsContext,type MaterialLoadObservation} from "./JCardMaterialSurface";
import {ActivityIndicator,Modal,Platform,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {Ionicons} from "@expo/vector-icons";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL,PROFILE_SEGMENTED} from "../theme/control-metrics";
import {jcardSurfaceSize} from "../theme/jcard";
import {JCARD_BACKGROUND_GROUPS,isPremiumBackground,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
import {JCARD_ENGRAVINGS} from "../theme/jcard-engraving";
import {engravingSources} from "../theme/jcard-engraving-assets";
import {appearanceEditorOptions,appearanceFamilyBackground,type AppearanceSelection} from "../lib/jcard-appearance-editor";
import type {AppearanceSide} from "../lib/jcard-appearance";
import {ProfileAboutSelector} from "./ProfileSharedSections";
import {ProfileSegmentedSelector} from "./ProfileSegmentedSelector";
import {JCardPremiumTexture} from "./JCardPremiumTexture";

const tabs=[
 {id:"material",label:"Material"},
 {id:"finish",label:"Acabado"},
 {id:"engraving",label:"Grabado"},
 {id:"typography",label:"Tipografía"},
] as const;
const inset=16;
const gap=8;

type Props={
 side:AppearanceSide;
 selection:AppearanceSelection;
 saved:AppearanceSelection;
 preview:ReactNode;
 ready:boolean;
 saving:boolean;
 error:string;
 onSelect:(selection:AppearanceSelection)=>void;
 onApply:()=>void;
 onRetry:()=>void;
};

export function JCardAppearanceHeader({side,onSelect,onBack}:{side:AppearanceSide;onSelect:(side:AppearanceSide)=>void;onBack?:()=>void}){
 const {colors}=useTheme(),insets=useSafeAreaInsets(),{width}=useWindowDimensions();
 const sideSpace=PROFILE_SEGMENTED.touchHeight+Math.max(insets.left,insets.right);
 return <View testID="jcard-appearance-header" style={{backgroundColor:colors.paper,paddingTop:insets.top+8,paddingBottom:4}}>
  <View style={{alignItems:"center",justifyContent:"center",height:PROFILE_SEGMENTED.touchHeight}}>
   {onBack&&<Pressable accessibilityRole="button" accessibilityLabel="Volver" onPress={onBack}
    style={{position:"absolute",left:insets.left,top:0,bottom:0,width:PROFILE_SEGMENTED.touchHeight,alignItems:"center",justifyContent:"center"}}>
    <Ionicons name="arrow-back" size={24} color={colors.ink}/>
   </Pressable>}
   <View style={{width:Math.min(width*.75,Math.max(0,width-2*sideSpace))}}>
    <ProfileAboutSelector side={side} onSelect={onSelect}/>
   </View>
  </View>
 </View>;
}

export function JCardAppearanceEditor({side,selection,saved,preview,ready,saving,error,onSelect,onApply,onRetry}:Props){
 const {colors,theme}=useTheme();
 const {width,height,fontScale}=useWindowDimensions();
 const insets=useSafeAreaInsets();
 const optionsScroll=useRef<ScrollView>(null);
 const [tab,setTab]=useState<typeof tabs[number]["id"]>("material");
 const observations=useRef(new Map<string,MaterialLoadObservation>());
 const [diagnostic,setDiagnostic]=useState<string|null>(null);
 const record=useCallback((value:MaterialLoadObservation)=>{
  observations.current.set(`${value.id}:${value.engraving}:${value.side}`,value);
 },[]);
 const showDiagnostics=()=>{
  const value=observations.current.get(`${selection.id}:${selection.engraving}:${side}`);
  setDiagnostic([
   "Diagnóstico óptico #258 / d1",
   "OTA: "+(Updates.updateId??"no informada"),
   "Canal: "+(Updates.channel??"no informado"),
   "Runtime: "+(Updates.runtimeVersion??"no informado"),
   "Binario incorporado: "+(Updates.isEmbeddedLaunch?"sí":"no"),
   "Arranque de emergencia: "+(Updates.isEmergencyLaunch?"sí":"no"),
   "Material: "+selection.id,"Grabado: "+selection.engraving,"Cara: "+side,
   ...(value?["Última carga observada de esta selección","Capa: "+value.layer,"Recurso esperado: "+value.asset,
    "Hash esperado: "+value.hash,"Resolución informada: "+value.size,"Caché expo-image: "+value.cache,
    "Ruta: "+value.route,"URI: "+value.urlMatch]:["Sin evento de carga observado para esta selección."]),
   "El hash identifica el recurso esperado, no verifica los bytes decodificados. Caché none no descarta una ImageRef precargada."
  ].join("\n"));
 };
 const geometry=jcardSurfaceSize({screenWidth:width,fontScale,theme,profile:true,horizontalInset:inset});
 const fixed=height-insets.top-insets.bottom-geometry.height>=340&&fontScale<=1.4;
 const {id,engraving}=selection;
 const {family,color:activeColor,colors:swatches,finishes,typography}=appearanceEditorOptions(id,side);
 const supportsEngraving=!!engravingSources[id];
 const contentWidth=Math.min(geometry.width,width-2*inset);
 const cell=Math.max(JOBEEN_CONTROL.touchTarget,Math.floor((contentWidth-2*gap)/3));
 const tileHeight=Math.max(JOBEEN_CONTROL.touchTarget,Math.round(cell*.60));
 const blocked=saving||!ready;
 const changeBackground=(background:JCardPremiumBackgroundId)=>onSelect({...selection,id:background});
 const heading=(label:string)=><Text accessibilityRole="header" style={{fontSize:16,fontWeight:"700",color:colors.ink}}>{label}</Text>;
 const paint=(active:boolean)=>({width:cell,height:tileHeight,borderRadius:12,overflow:"hidden" as const,
  borderWidth:active?2:1,borderColor:active?colors.ink:colors.line});
 const choice=(label:string,active:boolean)=><View key={label} style={{minHeight:48,paddingHorizontal:12,paddingVertical:8,
  borderRadius:12,borderWidth:1,borderColor:colors.line,backgroundColor:colors.card,
  flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
  <Text style={{flex:1,color:colors.ink,fontSize:14}}>{label}</Text>
  {active&&<Ionicons name="checkmark" size={18} color={colors.ink}/>}
 </View>;
 const top=<View testID="jcard-appearance-top" style={{paddingTop:8,paddingBottom:8,gap:8}}>
  {ready?<MaterialDiagnosticsContext.Provider value={Platform.OS==="android"?record:null}>{preview}</MaterialDiagnosticsContext.Provider>:<View style={{height:geometry.height,justifyContent:"center",alignItems:"center",paddingHorizontal:inset,gap:8}}>{
   error?<><Text style={{textAlign:"center",color:colors.ink}}>{error}</Text>
    <Pressable accessibilityRole="button" onPress={onRetry} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:colors.ink}}>Reintentar</Text></Pressable></>:<ActivityIndicator color={colors.ink}/>
  }</View>}
  <View style={{width:contentWidth,alignSelf:"center"}}>
   <ProfileSegmentedSelector options={tabs} value={tab} label="Opciones de apariencia" testID="jcard-appearance-tabs"
    onSelect={id=>{if(id!==tab){setTab(id);optionsScroll.current?.scrollTo({y:0,animated:false});}}}/>
  </View>
 </View>;
 return <View testID="jcard-appearance-editor" style={{flex:1,backgroundColor:colors.paper}}>
  <Modal visible={diagnostic!==null} transparent animationType="none" onRequestClose={()=>setDiagnostic(null)}>
   <View style={{flex:1,justifyContent:"center",padding:16,backgroundColor:"rgba(0,0,0,0.55)"}}>
    <View style={{maxHeight:"85%",backgroundColor:colors.paper,borderRadius:18,padding:16,gap:12}}>
     <ScrollView><Text selectable testID="jcard-optical-diagnostic-report" style={{color:colors.ink,fontSize:12,lineHeight:18}}>{diagnostic}</Text></ScrollView>
     <Pressable accessibilityRole="button" onPress={()=>setDiagnostic(null)} style={{minHeight:48,alignItems:"center",justifyContent:"center"}}>
      <Text style={{color:colors.ink,fontWeight:"600"}}>Cerrar</Text>
     </Pressable>
    </View>
   </View>
  </Modal>
  {fixed&&top}
  <ScrollView ref={optionsScroll} testID="jcard-appearance-options" style={{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:16}}>
   {!fixed&&top}
   {ready&&<View style={{alignSelf:"center",width:contentWidth,gap:12,paddingTop:4}}>
    {tab==="material"&&<>
     {heading("Familia de material")}
     <View accessibilityRole="radiogroup" accessibilityLabel="Familia de material" style={{flexDirection:"row",gap}}>
      {JCARD_BACKGROUND_GROUPS.map(group=>{
       const active=group.id===family,representative=group.id==="paper"?group.items[1]:group.items[0];
       return <Pressable key={group.id} accessibilityRole="radio" accessibilityLabel={group.label}
        aria-checked={active} disabled={blocked}
        onPress={()=>{if(!active)changeBackground(appearanceFamilyBackground(group.id,saved.id));}}
        style={{width:cell,gap:4,alignItems:"center"}}>
        <View pointerEvents="none" style={[paint(active),{backgroundColor:representative.base}]}>
         <JCardPremiumTexture id={representative.id} width={cell} height={tileHeight}/>
        </View>
        <Text style={{fontSize:12,textAlign:"center",color:colors.ink}}>{group.label}</Text>
       </Pressable>;
      })}
     </View>
     {heading(family==="metal"?"Color del metal":family==="plastic"?"Color del plástico":"Color del papel")}
     <View accessibilityRole="radiogroup" accessibilityLabel="Colores" style={{flexDirection:"row",flexWrap:"wrap",gap}}>
      {swatches.map(color=>{
       const active=activeColor===color.id,premium=isPremiumBackground(color.id);
       return <Pressable key={color.id} accessibilityRole="radio" aria-checked={active}
        accessibilityLabel={color.label+(premium?", colección Premium":"")} disabled={blocked}
        onPress={()=>{if(!active)changeBackground(color.finishes[0].background);}} style={{width:cell,gap:4,alignItems:"center"}}>
        <View pointerEvents="none" style={[paint(active),{backgroundColor:color.swatch,justifyContent:"center",alignItems:"center"}]}>
         {active&&<View style={{width:22,height:22,borderRadius:11,alignItems:"center",justifyContent:"center",backgroundColor:colors.card}}>
          <Ionicons name="checkmark" size={15} color={colors.ink}/>
         </View>}
         {premium&&<View style={{position:"absolute",right:4,top:4,width:19,height:19,borderRadius:10,alignItems:"center",justifyContent:"center",backgroundColor:colors.card}}>
          <Ionicons name="lock-closed-outline" size={11} color={colors.ink}/>
         </View>}
        </View>
        <Text style={{fontSize:11,textAlign:"center",color:colors.ink}}>{color.label}</Text>
       </Pressable>;
      })}
     </View>
    </>}
    {tab==="finish"&&<>
     {heading("Acabado")}
     {finishes.map(finish=>finishes.length===1?choice(finish.label,true):
      <Pressable key={finish.id} accessibilityRole="radio" aria-checked={id===finish.background}
       disabled={blocked} onPress={()=>changeBackground(finish.background)}>{choice(finish.label,id===finish.background)}</Pressable>)}
    </>}
    {tab==="engraving"&&<>
     {Platform.OS==="android"&&<Pressable accessibilityRole="button" testID="jcard-optical-diagnostic-open"
      onPress={showDiagnostics} style={{minHeight:48,justifyContent:"center",alignItems:"center"}}>
      <Text style={{color:colors.ink,fontSize:12}}>Diagnóstico de grabado (temporal)</Text>
     </Pressable>}
     {supportsEngraving?<View accessibilityRole="radiogroup" accessibilityLabel="Grabados" style={{flexDirection:"row",flexWrap:"wrap",gap}}>
      {JCARD_ENGRAVINGS.map(item=><Pressable key={item.id} accessibilityRole="radio" aria-checked={engraving===item.id}
       accessibilityLabel={item.name} disabled={blocked} onPress={()=>onSelect({...selection,engraving:item.id})} style={{width:cell,gap:4,alignItems:"center"}}>
       <View pointerEvents="none" style={paint(engraving===item.id)}>
        <JCardPremiumTexture id={id} width={cell} height={tileHeight} engraving={item.id} side={side}/>
       </View>
       <Text style={{fontSize:11,textAlign:"center",color:colors.ink}}>{item.name}</Text>
      </Pressable>)}
     </View>:<Text style={{color:colors.muted,fontSize:14}}>Este material no admite grabados.</Text>}
    </>}
    {tab==="typography"&&typography.map(option=>choice(option.label,option.id==="current"))}
   </View>}
  </ScrollView>
  <View style={{paddingTop:8,paddingBottom:Math.max(insets.bottom,8),borderTopWidth:1,borderColor:colors.line,backgroundColor:colors.paper}}>
   <Pressable testID="jcard-appearance-apply" accessibilityRole="button" accessibilityState={{disabled:blocked}}
    disabled={blocked} onPress={onApply} style={{alignSelf:"center",width:contentWidth,minHeight:48,borderRadius:24,
     backgroundColor:colors.ink,opacity:blocked?0.5:1,alignItems:"center",justifyContent:"center",paddingVertical:8}}>
    <Text style={{color:colors.paper,fontWeight:"700",fontSize:14}}>{saving?"Guardando…":"Aplicar apariencia"}</Text>
   </Pressable>
  </View>
 </View>;
}

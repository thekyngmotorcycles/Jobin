import {createContext,memo,useContext,type ReactNode} from "react";
import {StyleSheet,Text,View,type TextProps,type ViewStyle} from "react-native";
import {LinearGradient} from "expo-linear-gradient";
import {cardMaterial,isRenderedMaterial,JCARD_MATERIAL_METRICS,PAPER_LIGHT_FOIL,materialInk,materialOpticalEdges,type JCardInkRole} from "../theme/jcard-material-finish";
import {JCardMaterialSurface} from "./JCardMaterialSurface";
import {JCardPremiumTexture} from "./JCardPremiumTexture";

export const JCardTextFinish=createContext<string|undefined>(undefined);
const decoration={accessible:false,accessibilityElementsHidden:true,importantForAccessibility:"no-hide-descendants" as const,"aria-hidden":true};

function InkEdges({id,role,children,compact=false}:{id?:string;role:JCardInkRole;children:(color:string,offset:Pick<ViewStyle,"transform">)=>ReactNode;compact?:boolean}){
 const ink=id&&materialInk(id,role);
 if(!ink)return null;
 if(id==="paper-light"&&role==="identity"){
  const f=PAPER_LIGHT_FOIL;
  // Solid metallic side, bright upper lip and a darker contact edge; no detached glow.
  // Compact Wallet rows keep only the lower edge, as before.
  return <View {...decoration} pointerEvents="none" style={StyleSheet.absoluteFillObject}>
   {children(f.bottom,{transform:[{translateX:f.sideX},{translateY:f.lowerOffset}]})}
   {!compact&&children(f.side,{transform:[{translateX:f.sideX},{translateY:f.sideOffset}]})}
   {!compact&&children(f.top,{transform:[{translateY:f.upperOffset}]})}
  </View>;
 }
 // The actual glyph run covers the center; subpixel offsets expose only its hard edges.
 const upper=ink.depth*(ink.raised ? .54 : .72);
 const lower=ink.depth*(ink.raised ? .92 : .59);
 return <View {...decoration} pointerEvents="none" style={StyleSheet.absoluteFillObject}>
  {!compact&&children(ink.top,{transform:[{translateY:-upper}]})}
  {children(ink.bottom,{transform:[{translateX:ink.raised ? .19 : 0},{translateY:lower}]})}
 </View>;
}

export const JCardMaterialText=memo(function MaterialText({style,inkRole="secondary",compact=false,...props}:TextProps&{inkRole?:JCardInkRole;compact?:boolean}){
 const id=useContext(JCardTextFinish);
 if(!id||!materialInk(id,inkRole)||props.children==null)return <Text {...props} style={style}/>;
 const {children,allowFontScaling,maxFontSizeMultiplier,numberOfLines,ellipsizeMode,adjustsFontSizeToFit,minimumFontScale,
  textBreakStrategy,android_hyphenationFrequency,lineBreakStrategyIOS}=props;
 const shape={allowFontScaling,maxFontSizeMultiplier,numberOfLines,ellipsizeMode,adjustsFontSizeToFit,minimumFontScale,
  textBreakStrategy,android_hyphenationFrequency,lineBreakStrategyIOS};
 const {flex,flexGrow,flexShrink,flexBasis,alignSelf,width,minWidth,maxWidth,height,minHeight,maxHeight,margin,marginTop,
  marginBottom,marginLeft,marginRight,marginHorizontal,marginVertical,...paint}=StyleSheet.flatten(style)??{};
 const layout:ViewStyle={flex,flexGrow,flexShrink,flexBasis,alignSelf,width,minWidth,maxWidth,height,minHeight,maxHeight,
  margin,marginTop,marginBottom,marginLeft,marginRight,marginHorizontal,marginVertical};
 return <View style={layout}>
  <InkEdges id={id} role={inkRole} compact={compact}>{(color,offset)=><Text {...shape} {...decoration} selectable={false} style={[paint,StyleSheet.absoluteFillObject,offset,{color}]}>{children}</Text>}</InkEdges>
  <Text {...props} style={id==="paper-light"&&inkRole==="identity"?[paint,{color:PAPER_LIGHT_FOIL.face}]:paint}>{children}</Text>
 </View>;
});

export function JCardMaterialMark({color,role="icon",children}:{color:string;role?:JCardInkRole;children:(color:string)=>ReactNode}){
 const id=useContext(JCardTextFinish);
 return <View pointerEvents="none" {...decoration}>
  <InkEdges id={id} role={role}>{(edge,offset)=><View style={[StyleSheet.absoluteFillObject,offset]}>{children(edge)}</View>}</InkEdges>
  {children(color)}
 </View>;
}

/** Every personal statistic uses the same centered, one-dp divider and equal tracks. */
export function JCardMaterialColumns({first,second,line,id}:{first?:ReactNode;second:ReactNode;line:string;id:string}){
 const column={flex:first?1:0,minWidth:0,alignItems:"center" as const};
 return <View testID={id} style={{flexDirection:"row",alignItems:"center",justifyContent:"center",width:"100%",minHeight:36}}>
  {first&&<View pointerEvents="box-none" style={column}>{first}</View>}
  {first&&<View testID={id+"-divider"} style={{position:"absolute",left:"50%",marginLeft:-.5}}>
   <JCardMaterialMark color={line} role="mark">{color=><View style={{width:1,height:19,backgroundColor:color}}/>}</JCardMaterialMark>
  </View>}
  <View pointerEvents="box-none" style={column}>{second}</View>
 </View>;
}

export function JCardFaceBevel({id,radius=JCARD_MATERIAL_METRICS.radius}:{id:string;radius?:number}){
 const {highlight,shade}=materialOpticalEdges(id);
 return <View pointerEvents="none" accessible={false} style={[StyleSheet.absoluteFillObject,{
  borderRadius:radius,borderWidth:JCARD_MATERIAL_METRICS.bevel,
  borderTopColor:highlight,borderLeftColor:highlight,borderRightColor:shade,borderBottomColor:shade,
 }]}/>;
}

/** Both layers occupy the existing portrait box, including the overhang. */
export function JCardPortraitSupport({id,width,height,radius,bevel=false}:{id:string;width:number;height:number;radius:number;bevel?:boolean}){
 if(!cardMaterial(id))return null;
 const {highlight,shade,backing}=materialOpticalEdges(id);
 const {portraitBevel,portraitDepth}=JCARD_MATERIAL_METRICS;
 if(bevel)return <View pointerEvents="none" accessible={false} style={{
  position:"absolute",top:0,right:0,width,height,borderRadius:radius,borderWidth:portraitBevel,
  borderTopColor:shade,borderLeftColor:shade,borderBottomColor:highlight,borderRightColor:highlight,
  boxShadow:`inset 0px ${portraitDepth}px ${portraitDepth*2}px ${shade}`,
 }}/>;
 return <View pointerEvents="none" accessible={false} style={{position:"absolute",top:0,right:0,width,height,borderRadius:radius,overflow:"hidden",backgroundColor:backing}}>
  {isRenderedMaterial(id)?<JCardMaterialSurface id={id} width={width} height={height}/>:
   id==="paper-light"||id==="paper-dark"?<JCardPremiumTexture id={id} width={width} height={height}/>:<LinearGradient colors={[highlight,shade]} style={StyleSheet.absoluteFill}/>}
 </View>;
}

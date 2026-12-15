import Reanimated,{useAnimatedStyle,type SharedValue} from "react-native-reanimated";
import {profileHeroOffset} from "../lib/profile-section-scroll";
import type {ReactNode} from "react";
import type {JCardOpticalViewport} from "../lib/jcard-optical-motion";
import {perforationSources} from "../theme/jcard-perforation-assets";
import {useIsFocused} from "@react-navigation/native";
import {JCardFaceBevel,JCardMaterialColumns,JCardMaterialMark,JCardMaterialText,JCardPortraitSupport,JCardTextFinish} from "./JCardMaterialDetails";
import {cardMaterial,JCARD_MATERIAL_METRICS,JCARD_PERFORATION_CLEAR} from "../theme/jcard-material-finish";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {presentJCardContact} from "../lib/jcard-save-contact";
import {BusinessCard3D,CardFlipInteractionContext} from "./BusinessCard3D";
import {ProfileConnectionCountRow} from "./ProfileFollowCounts";
import {JCardSharedCover} from "./JCardSharedCover";
import type {JCardEngraving} from "../theme/jcard-engraving";
import type {OwnAppearancePair} from "../lib/own-profile-memory";
import type {SharedCover} from "../lib/jcard-shared-cover";
import {ProfilePhotoEditMark} from "./ProfilePhotoEditMark";
import {JCardProfileLayers} from "./JCardProfileLayers";
import {JCardProfileIdentity} from "./JCardProfileIdentity";
import {BusinessReviewSummary} from "./BusinessReviewSummary";
import {JCardBusinessContacts,JCardBusinessPressable} from "./JCardBusinessContacts";
import {businessPhoneLabel} from "../lib/jcard-review-display";
import {jobeenTokens,jcardArtTokens} from "../theme/jobeen";
import {JOBEEN_CONTROL,PROFILE_CONTROL_RHYTHM,profileActionSurface} from "../theme/control-metrics";
import {personalAvatarUrl} from "../lib/personal-jcard-photo";
import {readJCardVisibility,DEFAULT_JCARD_VISIBILITY,type JCardVisibility} from "../lib/jcard-visibility";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {useFocusEffect} from "expo-router";
import {readOwnJCardAppearanceCache,refreshOwnJCardAppearances,readPublicJCardAppearances} from "../lib/jcard-appearance";
import {getPremiumBackground,JCARD_PREMIUM_TRANSPARENT,type JCardPremiumBackgroundId} from "../theme/jcard-premium-backgrounds";
import {JCardPremiumTexture} from "./JCardPremiumTexture";
import {JCardMetalSurface} from "./JCardMetalSurface";
import {jcardPhysicalMaterial,paperMaterial} from "../theme/jcard-paper-depth";
import {BUSINESS_BADGE_NEUTRAL,BUSINESS_MEDAL_COLORS} from "../theme/business-medals";
import { memo, useCallback, useContext, useEffect, useId, useRef, useState } from "react";
import { router } from "expo-router";
import { Alert, Animated, Linking, Modal, Platform, Pressable as NativePressable, ScrollView, StyleSheet, Text, View, useWindowDimensions,type ViewStyle } from "react-native";
import {JCardShareSheet} from "./JCardShareSheet";

import { Ionicons } from "@expo/vector-icons";
import Svg, { Defs, LinearGradient, Rect, Stop, Path, Circle, SvgXml, ClipPath, Image as SvgImage } from "react-native-svg";
import {WORDMARK_XML} from "../theme/wordmark";

import { Avatar } from "./social-ui";
import {ProfileImage} from "./ProfileImage";
import { Button, useUi } from "./ui";
import { useTheme, type ThemeName } from "../state/ThemeProvider";
import { displayedRating, jcardAvailability, jcardTier, sealRows, type CardData, type BusinessCardData } from "../lib/jcard";
import {loadPublicContact,loadVisiblePersonalContactDetails,type PersonalContactDetails} from "../lib/jcard-contact";
import { experienceLabel, primaryExperienceDisplay } from "../lib/employment";
import {ProfessionGlyph} from "./ProfessionGlyph";
import { LanguageRing, languageLabel, LANGUAGE_LEVELS } from "./LanguageRing";
import { businessCardAccents, businessCardPaper, businessInformationSurface, jcardCommon, jcardFloating, jcardReviewGlass, jcardLayout, jcardTokens, jcardSurfaceSize, jcardSurfaceMetrics, jcardProfilePortraitMetrics,jcardProfileCoverGeometry,jcardProfileCountGeometry,jcardPersonalProfileMetrics,jcardBusinessProfileMetrics,jcardBusinessProfileRows,jcardProfileScale,jcardPersonalIdentityTop,type JCardProfilePortraitMetrics } from "../theme/jcard";
import {CategoryGlyph} from "./CategoryGlyph";
import {IdentityBadge} from "./IdentityBadge";
import {declaredOpeningYear} from "../lib/business-tenure";
import {wrapBusinessCardName} from "../lib/business-card-layout";
import {jcardCategoryLabel} from "../lib/category-icons";

export type { CardData } from "../lib/jcard";
const wordmarkJ=WORDMARK_XML.replace('viewBox="0 0 1175 540"','viewBox="0 0 530 540"').replace(/<path d="M1166[\s\S]*?(?=<path d="M517)/, "").replace(/<path d="M517/, '<path d="M517');
function jobinGlyph(color:string){return wordmarkJ.replace('currentColor',color);}

const JCARD_LEFT_CURVES=Array.from({length:15},(_,i)=>({d:`M ${-45+i*10} 330 C ${42+i*4} 235, ${-20+i*8} 116, ${78+i*7} -25`,index:i}));
const JCARD_BOTTOM_CURVES=Array.from({length:16},(_,i)=>({d:`M ${-45+i*13} 675 C ${60+i*8} 540, ${235+i*4} 555, ${440+i*2} 395`,index:i}));
/** Subtle honeycomb motif from the approved Light JCard references. */
const HONEYCOMB_CELLS=Array.from({length:9},(_,row)=>Array.from({length:8},(_,col)=>{
 const x=col*24+(row%2?12:0)-5,y=row*21-6;
 const vertices=Array.from({length:6},(_,side)=>{
  const angle=Math.PI/3*side-Math.PI/6;
  return (x+13*Math.cos(angle)).toFixed(1)+","+(y+13*Math.sin(angle)).toFixed(1);
 }).join(" L");
 const fade=Math.max(0,Math.min(1,(x+20)/125))*Math.max(0,Math.min(1,(165-y)/115));
 return {key:row+"-"+col,d:"M"+vertices+" Z",opacity:fade*0.45};
})).flat();
export function JobeenHoneycomb({color,compact=false}:{color:string;compact?:boolean}){
 return <View pointerEvents="none" style={{position:"absolute",top:0,right:0,width:compact?150:190,height:compact?118:150,overflow:"hidden"}}>
  <Svg width="100%" height="100%" viewBox="0 0 190 150" accessible={false}>
   {HONEYCOMB_CELLS.map(cell=><Path key={cell.key} d={cell.d} stroke={color} strokeWidth="1.1" strokeOpacity={cell.opacity} fill="none"/>)}
  </Svg>
 </View>;
}
const AWARD_POINTS=Array.from({length:48},(_,i)=>{const t=i*Math.PI/24-Math.PI/2;const radius=i%2?23:25;return (27+radius*Math.cos(t)).toFixed(2)+","+(27+radius*Math.sin(t)).toFixed(2);}).join(" ");

function professionalIcon(profession:string, fallback:React.ComponentProps<typeof Ionicons>["name"]):React.ComponentProps<typeof Ionicons>["name"] {
  return /handyman|manitas|mantenimiento general|todero|multioficio/i.test(profession)?"construct-outline":fallback;
}
function languageDetails(name:string,fluency:number){
 const level=LANGUAGE_LEVELS.find(l=>l.value===fluency);
 const international=level?.code??(fluency<35?"A1–A2":fluency<55?"B1":fluency<75?"B2":fluency<95?"C1":"C2");
 return "Idioma: "+name+"\nNivel: "+languageLabel(fluency)+"\nReferencia internacional (MCER): "+international+".\nEl nivel es declarado por el usuario y no está verificado mediante examen.";
}
/** Interactive controls take priority over the parent JCard tap gesture. */
const Pressable:typeof NativePressable = ((props:React.ComponentProps<typeof NativePressable>)=>{
 const markInteractive=useContext(CardFlipInteractionContext);
 return <NativePressable {...props} onTouchStart={event=>{if(!props.disabled&&typeof props.onPress==="function")markInteractive?.();props.onTouchStart?.(event);}}/>;
}) as typeof NativePressable;

function primaryCardProfession(card:CardData){
 return card.role.trim().replace(/^Técnico HVAC\s*\/\s*climatización y aire acondicionado$/i,"Técnico HVAC").replace(/\s*[-–/]\s*aire acondicionado\s*$/i,"").trim();
}
function secondaryCardSeals(card:CardData){
 const primaryProfession=primaryCardProfession(card);
 return card.seals.filter(seal=>!(/hvac/i.test(primaryProfession)&&/hvac|aire acondicionado/i.test(seal.profession))&&seal.profession.trim().toLocaleLowerCase()!==primaryProfession.toLocaleLowerCase());
}
function CardFace({ card, theme, appearance="original", expanded = false, onEdit, onShare, onEditPhoto, onSaveContact, contact, employerLink,profilePortrait,showExperience=true,materialActive,engraving,opticalViewport }: { card: CardData; theme: ThemeName; appearance?:JCardPremiumBackgroundId; expanded?: boolean; onEdit?: () => void; onShare?: () => void; onEditPhoto?: () => void; onSaveContact?:()=>void; contact?:{email:string|null;phone:string|null;details?:PersonalContactDetails}; employerLink?:{id:string;name:string;handle:string}|null;profilePortrait?:JCardProfilePortraitMetrics;showExperience?:boolean;materialActive?:boolean;engraving?:JCardEngraving;opticalViewport?:JCardOpticalViewport }) {
  const { s, fs } = useUi(false);
  const inlineIdentity=theme==="light";
  const jobeen=jcardArtTokens(theme);
  const gradientId = "jcard" + useId().replace(/[^a-zA-Z0-9]/g, "");
  const shineId=gradientId+"shine";
  const premium=appearance==="original"?null:getPremiumBackground(appearance);const showDecorativeCurves=false;
  const finish = {...jcardTokens(theme, jcardTier(card.rating, card.reviewCount)),start:premium?.base??jobeen.surface,end:premium?.base??jobeen.surface,text:premium?.ink??jobeen.ink,secondary:premium?.ink??jobeen.ink2,line:premium?.line??jobeen.line,sealFill:businessCardPaper.muted,pendingFill:businessCardPaper.muted};
  const [artSize,setArtSize]=useState({width:0,height:0});
 const [selectedAward,setSelectedAward]=useState<{label:string;level:number}|null>(null);
  const rating = displayedRating(card.rating, card.reviewCount);
  const embossInk=finish.text;
  const embossStrength=finish.start===finish.end?0.20:0.12;
  const [infoState,setInfoState]=useState<{text:string;showExperience:boolean}|null>(null);
  const info=infoState?.showExperience===showExperience?infoState.text:null;
  const setInfo=(text:string|null)=>setInfoState(text===null?null:{text,showExperience});
  const [experienceOpen,setExperienceOpen]=useState(false);
  // Keep the verification seal beside the final visible name line, even for long legal names.
  const fullDisplayName=card.name.trim().replace(/\s+/g," ");
  const visibleName=Array.from(fullDisplayName).slice(0,25).join("")+(Array.from(fullDisplayName).length>25?"…":"");
  const nameFontSize=visibleName.length>22?15:visibleName.length>17?17:19;
  const nameBreakAt=visibleName.length>17?visibleName.lastIndexOf(" ",17):-1;
  const firstNameLine=nameBreakAt>5?visibleName.slice(0,nameBreakAt):visibleName;
  const lastNameLine=nameBreakAt>5?visibleName.slice(nameBreakAt+1):null;
  const primaryProfession=primaryCardProfession(card);
  const primarySeal=card.seals.find(seal=>/hvac/i.test(primaryProfession)?/hvac|aire acondicionado/i.test(seal.profession):seal.profession.trim().toLocaleLowerCase()===primaryProfession.toLocaleLowerCase());
  const primarySealMonths=card.primaryExperienceMonths??primarySeal?.months;
  const secondarySeals=secondaryCardSeals(card);
  const sealCount = Math.max(card.languages.length, Math.min(secondarySeals.length, 5));
  const sealColumns = sealCount > 8 ? 4 : sealCount > 4 ? 3 : 2;
  const sealDiameter = sealCount > 12 ? 24 : sealCount > 8 ? 29 : sealCount > 4 ? 32 : 36;
  const sealGap = sealCount > 8 ? 2 : 4;
  const bodySize = Math.max(12, fs(expanded ? 14 : 13));
  const lineStyle = { color:finish.text, fontSize:bodySize, lineHeight:bodySize * 1.5 };
  const months=showExperience?card.primaryExperienceMonths:undefined;
  const experience=primaryExperienceDisplay(months);
  const experienceText=experience?.label.toLowerCase();
  const availability=jcardAvailability(card.status);
  const personal=jcardPersonalProfileMetrics(profilePortrait?.cardWidth??0);
  const {fontScale}=useWindowDimensions();
  const professionText=primaryProfession+(card.primarySpecialties?.length?" · Especializado":"");
  const professionDetails="Profesión principal: "+primaryProfession+"\nEspecialidades: "+(card.primarySpecialties?.length?card.primarySpecialties.join(", "):"No declaradas")+(showExperience?"\nExperiencia en esta profesión: "+(primarySealMonths===undefined?"No disponible":experienceLabel(primarySealMonths)):"");
  const showProfileShare=theme!=="light"&&!!onShare;
  const profileProfessionOpen=!!profilePortrait&&info==="primary-profession";
  const infoInk=profileProfessionOpen?finish.text:jcardCommon.qrInk;
  const metricText={fontSize:profilePortrait?personal.pill:11,lineHeight:profilePortrait?personal.pillLine:14,includeFontPadding:false,fontWeight:"600" as const,color:finish.text,textAlign:"center" as const};
  const metricControl={minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,maxWidth:"100%" as const,
   justifyContent:"center" as const,alignItems:"center" as const,paddingHorizontal:4};
  const experienceAndAvailability=<JCardMaterialColumns id="jcard-work-status" line={finish.line}
   first={experience&&<Pressable accessibilityRole="button" accessibilityLabel={`Ver experiencia por profesión: ${experience.value} ${experience.label}`}
    onPress={event=>{event.stopPropagation();setExperienceOpen(true);}} style={metricControl}>
    <JCardMaterialText inkRole="primary" numberOfLines={1} maxFontSizeMultiplier={2} style={[metricText,{fontSize:personal.count+2,lineHeight:personal.count+4,fontWeight:"700"}]}>{experience.value}</JCardMaterialText>
    <JCardMaterialText numberOfLines={1} maxFontSizeMultiplier={2} style={metricText}>{experience.label}</JCardMaterialText>
   </Pressable>}
   second={<Pressable accessibilityRole="button" accessibilityLabel="Información sobre disponibilidad"
    onPress={event=>{event.stopPropagation();setInfo(availability.title+"\n"+availability.description);}} style={[metricControl,{flexDirection:"row",gap:5}]}>
    <JCardMaterialMark color={availability.working?jobeen.textSoft:jobeen.okDot} role="mark">{color=><View style={{width:6,height:6,borderRadius:3,backgroundColor:color}}/>}</JCardMaterialMark>
    <JCardMaterialText numberOfLines={1} maxFontSizeMultiplier={2} style={[metricText,{flexShrink:1}]}>{availability.label}</JCardMaterialText>
   </Pressable>}/>;
  const personalActions=<>
    {onSaveContact&&<Pressable accessibilityRole="button" accessibilityLabel="Guardar contacto personal" onPress={event=>{event.stopPropagation();onSaveContact();}} style={{alignSelf:"center",flexDirection:"row",alignItems:"center",justifyContent:"center",gap:5,backgroundColor:jobeen.yellow,borderRadius:20,paddingHorizontal:10,paddingVertical:4,minHeight:profilePortrait?JOBEEN_CONTROL.touchTarget:28,marginTop:0,marginBottom:theme==="light"?12:0,transform:[{translateY:theme==="light"?-6:0}],...(profilePortrait?{marginBottom:0,transform:[]}: {})}}>
          <Ionicons name="person-add-outline" size={12} color={jobeen.ink}/><JCardMaterialText style={{fontSize:profilePortrait?12:10,fontWeight:"700",color:jobeen.ink}}>Guardar contacto</JCardMaterialText>
        </Pressable>}
        {card.status==="ACTIVE"&&employerLink&&<Pressable accessibilityRole="link" accessibilityLabel={"Ver empresa "+employerLink.name} onPress={()=>{if(profilePortrait)setInfo(null);router.push({pathname:"/company",params:{id:employerLink.id}});}} style={{alignSelf:profilePortrait?"center":"flex-start",maxWidth:"100%",minHeight:profilePortrait?JOBEEN_CONTROL.touchTarget:undefined,justifyContent:"center"}}><JCardMaterialText style={[lineStyle,{textDecorationLine:"underline"}]}>Trabaja en {employerLink.name} · @{employerLink.handle} ↗</JCardMaterialText><JCardMaterialText style={{fontSize:10,color:finish.secondary}}>Vínculo laboral verificado por la empresa</JCardMaterialText></Pressable>}
  </>;
  const secondaryProfessions=secondarySeals.length>0&&theme!=="light"&&<View style={{minHeight:62,justifyContent:"center",gap:7,marginTop:4,paddingTop:7,borderTopWidth:1,borderTopColor:finish.line}}>
          <JCardMaterialText style={{fontSize:11,color:finish.secondary,textAlign:"center",letterSpacing:0.8}}>Otras profesiones</JCardMaterialText>
          <View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",gap:sealGap}}>
            {secondarySeals.slice(0,5).map(seal=><Pressable key={seal.id} accessibilityRole="button" accessibilityLabel={"Información del sello "+seal.profession} onPress={()=>setInfo(seal.profession+"\nEspecialidades: "+(seal.specialties?.length?seal.specialties.join(", "):"No declaradas")+"\nExperiencia registrada: "+(seal.months===undefined?"No disponible":experienceLabel(seal.months))+".\n"+(seal.verified?"Acreditación verificada.":"Acreditación pendiente de verificación."))} style={{width:profilePortrait?JOBEEN_CONTROL.touchTarget:sealDiameter+4,height:profilePortrait?JOBEEN_CONTROL.touchTarget:sealDiameter+4,alignItems:"center",justifyContent:"center"}}>
              <View style={{width:sealDiameter,height:sealDiameter,borderRadius:sealDiameter/2,borderWidth:2,borderColor:seal.verified?finish.sealFill:finish.line,backgroundColor:finish.pendingFill,alignItems:"center",justifyContent:"center",elevation:4,shadowColor:finish.text,shadowOpacity:0.15,shadowRadius:5}}>
                <View style={{width:sealDiameter-8,height:sealDiameter-8,borderRadius:(sealDiameter-8)/2,borderWidth:1,borderColor:finish.line,alignItems:"center",justifyContent:"center",gap:0}}>
                  <JCardMaterialMark color={finish.text}>{color=><ProfessionGlyph profession={seal.profession} fallback={seal.icon} size={Math.max(12,sealDiameter*0.48)} color={color}/>}</JCardMaterialMark>
                </View>
              </View>
            </Pressable>)}
          </View>
          {secondarySeals.length>5&&<Pressable accessibilityRole="button" accessibilityLabel="Ver todas las profesiones secundarias" style={profilePortrait?{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"}:undefined} onPress={()=>setInfo("Profesiones secundarias ("+secondarySeals.length+"):\n"+secondarySeals.map((seal,index)=>(index+1)+". "+seal.profession+"\n   Especialidades: "+(seal.specialties?.length?seal.specialties.join(", "):"No declaradas")+(showExperience?"\n   Experiencia: "+(seal.months===undefined?"No disponible":experienceLabel(seal.months)):"")+(seal.verified?" · Acreditación verificada":" · Sin acreditación verificada")).join("\n\n"))}><JCardMaterialText style={{fontSize:11,color:finish.text,textAlign:"center",textDecorationLine:"underline"}}>Ver todas ({secondarySeals.length})</JCardMaterialText></Pressable>}
        </View>;
  const material=cardMaterial(appearance);
  const profileRadius=profilePortrait?.faceRadius;
  const perforated=!!profilePortrait&&!!perforationSources(appearance,engraving,"personal");
  return <JCardTextFinish.Provider value={appearance}><View onLayout={e=>{const {width,height}=e.nativeEvent.layout;setArtSize(prev=>prev.width===width&&prev.height===height?prev:{width,height});}} style={[s.panel, { flex:1, padding:0, gap:0, borderRadius:profileRadius??(material?JCARD_MATERIAL_METRICS.radius:28), borderColor:finish.line, backgroundColor:perforated?JCARD_PERFORATION_CLEAR:finish.start, overflow:"hidden", ...(material||paperMaterial(appearance)?{borderWidth:0}: {}) }]}>
    {!perforated&&<Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 650" preserveAspectRatio="none" accessible={false} pointerEvents="none">
      <Defs><LinearGradient id={gradientId} x1="0%" y1="0%" x2="100%" y2="100%">
        <Stop offset="0%" stopColor={finish.start}/><Stop offset="100%" stopColor={finish.end}/>
      </LinearGradient><LinearGradient id={shineId} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor={finish.start} stopOpacity="0.34"/><Stop offset="34%" stopColor={finish.start} stopOpacity="0"/><Stop offset="70%" stopColor={finish.end} stopOpacity="0.08"/><Stop offset="100%" stopColor={finish.end} stopOpacity="0.26"/></LinearGradient></Defs>
      <Rect width="100%" height="100%" fill={"url(#" + gradientId + ")"}/>
      <Rect width="100%" height="100%" fill={"url(#" + shineId + ")"}/>

      {/* Fine flowing emboss lines, like the supplied satin-paper reference. Keep the QR zone clean. */}
      {showDecorativeCurves&&JCARD_LEFT_CURVES.map(({d,index:i})=><Path key={"left"+i} d={d} stroke={embossInk} strokeOpacity={embossStrength+(i%3)*0.018} strokeWidth={i%4===0?1.35:0.75} fill="none"/>)}
      {showDecorativeCurves&&JCARD_BOTTOM_CURVES.map(({d,index:i})=><Path key={"bottom"+i} d={d} stroke={embossInk} strokeOpacity={embossStrength+(i%4)*0.018} strokeWidth={i%5===0?1.45:0.75} fill="none"/>)}
      {showDecorativeCurves&&<Path d="M-20 420 C105 250 225 300 420 95" stroke={embossInk} strokeOpacity={embossStrength*0.7} strokeWidth="2" fill="none"/>}
    </Svg>}
    {premium&&artSize.width>0&&<View pointerEvents="none" style={StyleSheet.absoluteFill}><JCardPremiumTexture id={appearance} width={artSize.width} height={artSize.height} detail active={materialActive} engraving={profilePortrait?engraving:undefined} side="personal" opticalViewport={opticalViewport}/></View>}
    {appearance==="original"&&artSize.width>0&&<JCardMetalSurface {...artSize} radius={profileRadius??JCARD_MATERIAL_METRICS.radius} light={theme==="light"}/>}
    {theme==="light"&&appearance==="original"&&<JobeenHoneycomb color={jobeen.bizBorder} compact={artSize.width>0&&artSize.width<360}/> }
    {material&&appearance!=="original"&&<JCardFaceBevel id={appearance} radius={profileRadius}/>}
    {!material&&!paperMaterial(appearance)&&<View pointerEvents="none" style={[StyleSheet.absoluteFillObject,{borderRadius:profileRadius===undefined?25:profileRadius-4,borderWidth:1,borderColor:finish.line,margin:4,opacity:0.42}]}/>}
    {profilePortrait?<View style={{flex:1,paddingTop:jcardPersonalIdentityTop(profilePortrait,fontScale)}}>
      <View testID="jcard-personal-identity">
       <JCardProfileIdentity portrait={profilePortrait} side="personal" name={fullDisplayName} subtitle={"@"+card.handle}
        ink={finish.text} muted={finish.secondary} verification={card.identityVerified?"Identidad verificada por Jobin.":"Identidad sin verificar."}
        badge={<IdentityBadge verified={card.identityVerified===true} ink={finish.text} size={18*profilePortrait.cardWidth/370}/>}/>
       <View style={{position:"relative",alignItems:"center",justifyContent:"center",paddingHorizontal:showProfileShare?JOBEEN_CONTROL.touchTarget:personal.horizontalPadding}}>
         <Pressable testID="jcard-personal-profession" accessibilityRole="button" accessibilityLabel={"Detalles de la profesión principal: "+professionText}
          onPress={()=>setInfo("primary-profession")}
          style={{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center",alignItems:"center",flexDirection:"row",gap:personal.rowGap,maxWidth:"100%"}}>
           <JCardMaterialMark color={finish.text}>{color=><ProfessionGlyph profession={card.role} fallback={primarySeal?.icon??"briefcase-outline"} size={personal.professionIcon} color={color}/>}</JCardMaterialMark>
           <JCardMaterialText numberOfLines={fontScale>1.3?1:2} maxFontSizeMultiplier={2} style={{flexShrink:1,textAlign:"center",fontSize:personal.profession,lineHeight:personal.professionLine,includeFontPadding:false,fontWeight:"600",color:finish.text}}>{professionText}</JCardMaterialText>
         </Pressable>
         {showProfileShare&&<Pressable accessibilityRole="button" accessibilityLabel="Compartir JCard personal"
            onPress={onShare} style={{position:"absolute",right:0,width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
             <Ionicons name="share-social-outline" size={20} color={finish.text}/>
           </Pressable>}
       </View>
      </View>
      {experience&&<JCardBusinessPressable testID="jcard-experience" accessibilityRole="button" accessibilityLabel={"Ver experiencia por profesión: "+experience.value+" "+experienceText}
       onPress={event=>{event.stopPropagation();setExperienceOpen(true);}}
       style={{position:"absolute",left:personal.experienceInset,bottom:0,maxWidth:"90%",minWidth:JOBEEN_CONTROL.touchTarget,minHeight:JOBEEN_CONTROL.touchTarget,
        justifyContent:"flex-end",alignItems:"center",paddingBottom:personal.experienceBottom}}>
       <JCardMaterialText inkRole="primary" numberOfLines={1} maxFontSizeMultiplier={2}
        style={{fontSize:personal.experienceValue,lineHeight:personal.experienceValueLine,includeFontPadding:false,fontWeight:"700",color:finish.text}}>{experience.value}</JCardMaterialText>
       <JCardMaterialText numberOfLines={1} maxFontSizeMultiplier={2}
        style={{fontSize:personal.experienceLabel,lineHeight:personal.experienceLabelLine,includeFontPadding:false,color:finish.secondary}}>{experienceText}</JCardMaterialText>
      </JCardBusinessPressable>}
    </View>:
    <View style={{ padding:theme==="light"?12:jcardLayout.padding, gap:theme==="light"?5:8, flex:1, justifyContent:"space-between" }}>
      <View style={{ paddingTop:8, flexDirection:"row", alignItems:"flex-start", justifyContent:"space-between" }}>
        <Pressable disabled={!onEditPhoto} accessibilityRole={onEditPhoto?"button":undefined} accessibilityLabel={onEditPhoto?"Cambiar foto de JCard personal":undefined} onPress={event=>{event.stopPropagation();onEditPhoto?.();}} style={{width:theme==="light"?92:jcardLayout.avatar+8,height:theme==="light"?101:jcardLayout.avatar*1.1+8,justifyContent:"center",alignItems:"center",minWidth:44,minHeight:44}}>
          <View style={{width:theme==="light"?90:jcardLayout.avatar+10,height:theme==="light"?99:jcardLayout.avatar*1.1+10,borderRadius:14,alignItems:"center",justifyContent:"center",overflow:"hidden"}}><Avatar uri={personalAvatarUrl(card.avatar)} name={card.name} size={theme==="light"?80:jcardLayout.avatar} height={theme==="light"?88:jcardLayout.avatar*1.1} shape="portrait" framed={false} optimized/></View>
        </Pressable>
        {!inlineIdentity&&onShare&&<Pressable accessibilityRole="button" accessibilityLabel="Compartir JCard personal" onPress={event=>{event.stopPropagation();onShare();}} style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}><Ionicons name="share-social-outline" size={20} color={finish.text}/></Pressable>}
        {inlineIdentity&&<View style={{flex:1,minWidth:0,justifyContent:"center",paddingLeft:8,paddingTop:8}}><View style={{alignItems:"flex-start",minWidth:0}}>
          {lastNameLine&&<JCardMaterialText inkRole="identity" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.72} style={{fontSize:nameFontSize,lineHeight:nameFontSize+4,fontWeight:"700",color:finish.text,maxWidth:"100%"}}>{firstNameLine}</JCardMaterialText>}
          <View style={{flexDirection:"row",alignItems:"center",gap:3,maxWidth:"100%",minWidth:0}}>
            <JCardMaterialText inkRole="identity" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={{fontSize:nameFontSize,lineHeight:nameFontSize+4,fontWeight:"700",color:finish.text,flexShrink:1}}>{lastNameLine??firstNameLine}</JCardMaterialText>
            <Pressable accessibilityRole="button" accessibilityLabel={card.identityVerified?"Persona verificada":"Persona sin verificar"} hitSlop={{top:6,bottom:6,right:6,left:0}} onPress={()=>setInfo(card.identityVerified?"Identidad verificada por Jobin.":"Identidad sin verificar.")} style={{width:17,height:19,alignItems:"center",justifyContent:"center",flexShrink:0}}><IdentityBadge verified={card.identityVerified===true} ink={finish.text} size={16}/></Pressable>
          </View>
        </View><JCardMaterialText numberOfLines={1} style={{color:finish.secondary,fontSize:12,marginTop:2}}>@{card.handle}</JCardMaterialText>        {inlineIdentity&&<View style={{flexDirection:"row",alignItems:"center",gap:5,marginTop:3}}><Pressable accessibilityRole="button" accessibilityLabel="Detalles de la profesión principal" hitSlop={{top:6,bottom:6,right:4,left:0}} onPress={()=>setInfo("Profesión principal: "+primaryProfession+"\nEspecialidades: "+(card.primarySpecialties?.length?card.primarySpecialties.join(", "):"No declaradas"))} style={{flexDirection:"row",alignItems:"center",gap:5,flexShrink:1}}><JCardMaterialMark color={finish.text}>{color=><ProfessionGlyph profession={card.role} fallback={primarySeal?.icon??"briefcase-outline"} size={17} color={color}/>}</JCardMaterialMark><JCardMaterialText numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.8} style={{fontSize:13,fontWeight:"600",color:finish.text,flexShrink:1}}>{primaryProfession}{!!card.primarySpecialties?.length?" · Especializado":""}</JCardMaterialText></Pressable></View>}
</View>}

      </View>

      <View style={{flex:1,minHeight:0,justifyContent:"flex-start",gap:5,paddingTop:0,paddingBottom:profilePortrait?0:theme==="light"?18:4}}>
        {!inlineIdentity&&<View style={{gap:0,marginTop:0}}>
        <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
          <View style={{flex:1,minWidth:0,flexDirection:"row",alignItems:"center",gap:4}}><JCardMaterialText inkRole="identity" numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={[s.h3,{color:finish.text,fontSize:Math.max(20,fs(expanded?22:22)),lineHeight:Math.max(23,fs(expanded?26:25)),flexShrink:1}]}>{card.name}</JCardMaterialText><Pressable accessibilityRole="button" accessibilityLabel={card.identityVerified?"Persona verificada":"Persona sin verificar"} hitSlop={{top:6,bottom:6,right:6,left:0}} onPress={()=>setInfo(card.identityVerified?"Identidad verificada por Jobin. Esta insignia no certifica licencias ni competencias profesionales.":"Identidad sin verificar. Para obtener la insignia se requerirá nombre legal, correo y teléfono confirmados, documento de identidad y validación de identidad.")} style={{width:19,height:19,alignItems:"center",justifyContent:"center",flexShrink:0}}><IdentityBadge verified={card.identityVerified===true} ink={finish.text}/></Pressable></View>
          
        </View>
        <JCardMaterialText numberOfLines={1} style={{color:finish.secondary,fontSize:14,lineHeight:19,marginTop:0}}>@{card.handle}</JCardMaterialText>
        {typeof card.followers==="number"&&<JCardMaterialText style={{color:finish.secondary,fontSize:10}}>{card.followers.toLocaleString()} seguidores</JCardMaterialText>}
        </View>}
        <View style={{flex:1,minHeight:0,justifyContent:theme==="light"?"flex-start":"center",gap:4,paddingTop:profilePortrait?0:theme==="light"?12:0}}>
        {!inlineIdentity&&<View style={{flexDirection:"row",alignItems:"center",gap:7,width:"100%"}}>
          <JCardMaterialText textBreakStrategy="simple" android_hyphenationFrequency="none" style={[lineStyle,{fontWeight:"600",flexShrink:1,flexGrow:0}]}>{primaryProfession}{!!card.primarySpecialties?.length?" / Especializado":""}</JCardMaterialText>
          <Pressable accessibilityRole="button" accessibilityLabel="Detalles de la profesión principal" onPress={()=>setInfo("Profesión principal: "+primaryProfession+"\nEspecialidades: "+(card.primarySpecialties?.length?card.primarySpecialties.join(", "):"No declaradas")+"\nExperiencia en esta profesión: "+(primarySealMonths===undefined?"No disponible":experienceLabel(primarySealMonths))+".\n"+(primarySeal?.verified?"Acreditación verificada.":"Acreditación pendiente de verificación."))} style={{width:undefined,height:undefined,alignItems:"center",justifyContent:"center",padding:3,borderWidth:1,borderColor:finish.line,borderRadius:22,flexShrink:0}}>
            <JCardMaterialMark color={finish.text}>{color=><ProfessionGlyph profession={card.role} fallback={primarySeal?.icon??"briefcase-outline"} size={19} color={color}/>}</JCardMaterialMark>
          </Pressable>
        </View>}
        {experienceAndAvailability}
        {personalActions}
        </View>
      </View>
      <View style={{height:theme==="light"?76:(secondarySeals.length?166:92),borderTopWidth:1,borderTopColor:finish.line,paddingTop:theme==="light"?3:(secondarySeals.length?9:5),paddingBottom:theme==="light"?0:(secondarySeals.length?17:0),justifyContent:"space-evenly"}}>
        {theme==="light"?<View style={{minHeight:62,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:8,paddingHorizontal:12}}><JCardMaterialText style={{fontSize:11,fontWeight:"700",letterSpacing:0.5,color:finish.secondary,textAlign:"center",minWidth:64}}>Idiomas</JCardMaterialText><View style={{width:1,height:24,backgroundColor:finish.line}}/>{card.languages.slice(0,2).map((language,index)=><View key={language.name+index} style={{flex:1,minWidth:0,alignItems:"center",justifyContent:"center"}}><Pressable accessibilityRole="button" accessibilityLabel={"Idioma "+language.name+", "+languageLabel(language.fluency)+". Ver detalles"} onPress={()=>setInfo(languageDetails(language.name,language.fluency))} style={{alignSelf:"center",maxWidth:"100%",minHeight:44,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:4,paddingHorizontal:2}}><View style={{width:25,height:25,borderRadius:13,backgroundColor:jobeen.yellow,alignItems:"center",justifyContent:"center"}}><JCardMaterialText style={{fontSize:10,fontWeight:"800",color:jobeen.ink}}>{language.name.toLowerCase().startsWith("es")?"ES":language.name.toLowerCase().startsWith("in")||language.name.toLowerCase().startsWith("en")?"EN":language.name.slice(0,2).toUpperCase()}</JCardMaterialText></View><View style={{flexShrink:1,justifyContent:"center",alignItems:"flex-start",gap:1}}><JCardMaterialText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{fontSize:10,color:finish.text}}>{language.name}</JCardMaterialText><JCardMaterialText numberOfLines={1} style={{fontSize:10,color:finish.text}}>{Math.round(language.fluency)}%</JCardMaterialText></View></Pressable></View>)}</View>:<View style={{minHeight:62,justifyContent:"center",gap:7}}>
          {<JCardMaterialText style={{fontSize:11,color:finish.secondary,textAlign:"center",letterSpacing:1.2}}>Idiomas</JCardMaterialText>}
          <View style={{flexDirection:"row",flexWrap:"wrap",justifyContent:"center",gap:sealGap}}>
            {card.languages.map((language,index)=><Pressable key={language.name+index} accessibilityRole="button" accessibilityLabel={"Idioma "+language.name+", "+languageLabel(language.fluency)+". Ver detalles"} onPress={()=>setInfo(languageDetails(language.name,language.fluency))} style={{alignItems:"center",justifyContent:"center",width:sealDiameter+4,height:sealDiameter+4,paddingVertical:0}}>
              <LanguageRing name={language.name} value={language.fluency} color={finish.text} track={finish.line} size={sealDiameter+4}/>
            </Pressable>)}
          </View>
        </View>}

        {secondaryProfessions}
      </View>
    </View>}
    <Modal visible={experienceOpen&&experience!==null} transparent animationType="fade" onRequestClose={()=>setExperienceOpen(false)}>
      <View style={{flex:1,backgroundColor:jcardCommon.scrim,justifyContent:"center",padding:24}}>
        <View style={{backgroundColor:jcardCommon.qrPaper,borderRadius:18,padding:20,gap:12}}>
          <Text style={{fontSize:17,fontWeight:"700",color:jcardCommon.qrInk}}>Experiencia profesional</Text>
          <Text style={{fontSize:12,color:jcardCommon.qrInk}}>La experiencia de la JCard muestra únicamente el tiempo del currículum correspondiente a la profesión principal.</Text>
          <View style={{flexDirection:"row",alignItems:"center",gap:9}}>
            <ProfessionGlyph profession={primaryProfession} fallback={primarySeal?.icon??"briefcase-outline"} size={22} color={jcardCommon.qrInk}/>
            <View style={{flex:1}}><Text numberOfLines={2} style={{fontWeight:"700",color:jcardCommon.qrInk}}>{primaryProfession}</Text><Text style={{fontSize:12,color:jcardCommon.qrInk}}>{card.primaryExperienceMonths===undefined?"No disponible":experienceLabel(card.primaryExperienceMonths)}</Text></View>
          </View>
          {!!card.secondaryProfessions?.length&&<><View style={{height:1,backgroundColor:finish.line,marginVertical:2}}/>
            <ScrollView style={{maxHeight:220}} contentContainerStyle={{gap:10}}>
              {card.secondaryProfessions?.map(profession=><View key={profession.code} style={{flexDirection:"row",alignItems:"center",gap:9}}>
                <View style={{width:28,height:28,borderRadius:14,borderWidth:1,borderColor:finish.line,alignItems:"center",justifyContent:"center"}}><ProfessionGlyph profession={profession.name} fallback={profession.icon} size={17} color={jcardCommon.qrInk}/></View>
                <Text numberOfLines={2} style={{flex:1,fontSize:12,color:jcardCommon.qrInk}}>{profession.name}</Text>
                <Text style={{fontSize:12,fontWeight:"600",color:jcardCommon.qrInk}}>{profession.months===undefined?"No disponible":experienceLabel(profession.months)}</Text>
              </View>)}
            </ScrollView></>}
          <Button title="Cerrar" onPress={()=>setExperienceOpen(false)}/>
        </View>
      </View>
    </Modal>
    <Modal visible={info!==null} transparent animationType="fade" onRequestClose={()=>setInfo(null)}><View style={{flex:1,backgroundColor:jcardCommon.scrim,justifyContent:"center",padding:24}}><View style={{backgroundColor:profileProfessionOpen?finish.start:jcardCommon.qrPaper,borderRadius:20,padding:24,gap:16}}><Text style={{fontSize:18,fontWeight:"700",color:infoInk}}>Información</Text><ScrollView style={{maxHeight:440}} nestedScrollEnabled contentContainerStyle={{paddingBottom:8}}><Text style={{fontSize:15,lineHeight:23,color:infoInk}}>{profileProfessionOpen?professionDetails:info}</Text>{profileProfessionOpen&&<>{personalActions}{secondaryProfessions}</>}</ScrollView><Button title="Entendido" onPress={()=>setInfo(null)}/></View></View></Modal>
  </View></JCardTextFinish.Provider>;
}

function BusinessAwardGlyph({label,icon}:{label:string;icon:React.ComponentProps<typeof Ionicons>["name"]}){
 return <Ionicons name={icon} size={21} color={BUSINESS_BADGE_NEUTRAL.ink}/>;
}
function BusinessAward({label,icon,level,finish,surface,onPress,compact=false}:{label:string;icon:React.ComponentProps<typeof Ionicons>["name"];level:number;finish:ReturnType<typeof jcardTokens>;surface:ReturnType<typeof businessInformationSurface>;onPress:()=>void;compact?:boolean}){
 const tone=level===3?jcardCommon.businessGold:level===2?jcardCommon.businessSilver:level===1?jcardCommon.businessBronze:BUSINESS_BADGE_NEUTRAL.border;
 const points=AWARD_POINTS;
 const path="M"+points.replaceAll(" "," L")+" Z";
 return <View style={{flex:1,minWidth:0,alignItems:"center",justifyContent:"center",marginHorizontal:compact?0:1}}><Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label+": "+(level===0?"Sin acreditar":level===1?"Bronce":level===2?"Plata":"Oro")} style={{width:compact?50:"100%",maxWidth:"100%",alignItems:"center",justifyContent:"center",minHeight:compact?59:77,overflow:"visible"}}>
  <View style={{width:compact?43:"100%",height:compact?43:undefined,minHeight:compact?43:42,aspectRatio:1,alignItems:"center",justifyContent:"center",borderRadius:28,backgroundColor:jcardFloating.awardFill,shadowColor:jcardFloating.shadow,shadowOffset:{width:0,height:3},shadowOpacity:0.23,shadowRadius:5,elevation:4}}>
   <Svg width="100%" height="100%" viewBox="0 0 54 54" style={{position:"absolute"}}><Defs><LinearGradient id={"metal-"+label.replace(/[^a-zA-Z0-9]/g,"")} x1="0%" y1="0%" x2="100%" y2="100%"><Stop offset="0%" stopColor={level===3?BUSINESS_MEDAL_COLORS[0]:level===2?BUSINESS_MEDAL_COLORS[1]:level===1?BUSINESS_MEDAL_COLORS[2]:BUSINESS_MEDAL_COLORS[3]}/><Stop offset="24%" stopColor={level===3?BUSINESS_MEDAL_COLORS[4]:level===2?BUSINESS_MEDAL_COLORS[5]:level===1?BUSINESS_MEDAL_COLORS[6]:BUSINESS_MEDAL_COLORS[7]}/><Stop offset="53%" stopColor={level===3?BUSINESS_MEDAL_COLORS[8]:level===2?BUSINESS_MEDAL_COLORS[9]:level===1?BUSINESS_MEDAL_COLORS[10]:BUSINESS_MEDAL_COLORS[11]}/><Stop offset="77%" stopColor={level===3?BUSINESS_MEDAL_COLORS[12]:level===2?BUSINESS_MEDAL_COLORS[13]:level===1?BUSINESS_MEDAL_COLORS[14]:BUSINESS_MEDAL_COLORS[15]}/><Stop offset="100%" stopColor={level===3?BUSINESS_MEDAL_COLORS[16]:level===2?BUSINESS_MEDAL_COLORS[17]:level===1?BUSINESS_MEDAL_COLORS[18]:BUSINESS_MEDAL_COLORS[19]}/></LinearGradient></Defs><Path d={path} fill={"url(#metal-"+label.replace(/[^a-zA-Z0-9]/g,"")+")"} stroke={tone} strokeWidth="1.4"/><Circle cx="27" cy="27" r="21" fill="none" stroke={BUSINESS_MEDAL_COLORS[1]} strokeOpacity="0.65" strokeWidth="1.3"/><Circle cx="27" cy="27" r="19.2" fill={BUSINESS_BADGE_NEUTRAL.face} stroke={tone} strokeWidth="1.4"/><Path d="M 12 26 A 15 15 0 0 1 41 23" fill="none" stroke={BUSINESS_MEDAL_COLORS[1]} strokeOpacity="0.45" strokeWidth="2"/></Svg>
   <BusinessAwardGlyph label={label} icon={icon}/>
  </View>
  <JCardMaterialText numberOfLines={1} style={{fontSize:10,color:compact?jcardArtTokens("light").ink:(level===0?surface.pending:tone),letterSpacing:-1}}>{level===0?"☆☆☆":"★".repeat(level)+"☆".repeat(3-level)}</JCardMaterialText>
 </Pressable></View>;
}
/** Same medal art, thresholds and explanation in the card and About. */
export function BusinessAwards({business:b,theme,finish:providedFinish,standalone=false}:{business?:BusinessCardData;theme:ThemeName;finish?:ReturnType<typeof jcardTokens>;standalone?:boolean}){
 const t=jobeenTokens(theme);
 const finish=providedFinish??{...jcardTokens(theme,"base"),start:t.surface,end:t.surface,text:t.ink,secondary:t.ink2,line:t.line};
 const surface=businessInformationSurface(finish.start);
 const [selectedAward,setSelectedAward]=useState<{label:string;level:number}|null>(null);
 const voteLevel=(key:"service"|"prices"|"punctuality"|"professionalism")=>{const total=b?.excellenceReviewCount??0;const percent=total>0?100*(b?.excellenceVotes?.[key]??0)/total:0;return (b?.reviewCount??0)<20||!(b?.excellenceVotes?.[key]??0)?0:percent>63?3:percent>33?2:1;};
 const awards=[
  {label:"Atención al cliente",icon:"headset-outline" as const,level:voteLevel("service")},
  {label:"Precios competitivos",icon:"cash-outline" as const,level:voteLevel("prices")},
  {label:"Puntualidad",icon:"calendar-outline" as const,level:voteLevel("punctuality")},
  {label:"Profesionalismo",icon:"people-outline" as const,level:voteLevel("professionalism")},
 ];

 if(standalone&&(!b||b.excellenceReviewCount===undefined||!b.excellenceVotes))return <Text style={{color:t.ink2,fontSize:12}}>Sellos no disponibles.</Text>;
 return <>
 <View style={{height:1,backgroundColor:finish.line,opacity:0.7,marginBottom:4}}/>
   <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:5,height:64,flexShrink:0,paddingHorizontal:5,marginTop:0}}>
    {awards.map(a=><BusinessAward key={a.label} {...a} finish={finish} surface={surface} compact={standalone||theme==="light"} onPress={()=>setSelectedAward({label:a.label,level:a.level})}/>)}
   </View>
 <Modal visible={selectedAward!==null} transparent animationType="fade" onRequestClose={()=>setSelectedAward(null)}><View style={{flex:1,justifyContent:"center",padding:24,backgroundColor:jcardFloating.modalBackdrop}}><Pressable style={StyleSheet.absoluteFill} onPress={()=>setSelectedAward(null)} accessibilityLabel="Cerrar información"/><View style={{backgroundColor:finish.start,borderRadius:20,padding:22,borderWidth:1,borderColor:finish.line}}><View style={{flexDirection:"row",justifyContent:"space-between",alignItems:"center"}}><Text style={{fontSize:19,fontWeight:"800",color:finish.text,flex:1}}>{selectedAward?.label}</Text><Pressable onPress={()=>setSelectedAward(null)} accessibilityRole="button" accessibilityLabel="Cerrar"><Ionicons name="close-circle-outline" size={27} color={finish.text}/></Pressable></View><Text style={{fontSize:15,fontWeight:"700",color:finish.text,marginTop:12}}>{selectedAward?.level===3?"Oro":selectedAward?.level===2?"Plata":selectedAward?.level===1?"Bronce":"Sin color"}</Text><Text style={{fontSize:14,lineHeight:21,color:finish.secondary,marginTop:8}}>{selectedAward?.level===0?"Este negocio aún no reúne suficientes reseñas para obtener un sello de color. No significa que su servicio sea malo.":selectedAward?.level===1?"Bronce: los clientes han reconocido esta cualidad en sus reseñas.":selectedAward?.level===2?"Plata: una proporción importante de las reseñas reconoce esta cualidad.":"Oro: una proporción destacada de las reseñas reconoce esta cualidad."}</Text><Text style={{fontSize:12,lineHeight:18,color:finish.secondary,marginTop:12}}>Los sellos se calculan a partir de reseñas de usuarios y no son certificaciones profesionales de Jobin.</Text></View></View></Modal>
 </>;
}

const profileFaceStyles=StyleSheet.create({
 contactRow:{alignSelf:"flex-start",maxWidth:"100%",flexDirection:"row",alignItems:"center",minHeight:JOBEEN_CONTROL.touchTarget},
 contactIcon:{width:26,alignItems:"flex-start",justifyContent:"center",flexShrink:0,marginRight:6},
 contactText:{minWidth:0,flexShrink:1,fontSize:12},
});

type BusinessContactGlyph="mail-outline"|"call-outline"|"location-outline"|"logo-whatsapp";
function BusinessContactIcon({name,ink}:{name:BusinessContactGlyph;ink:string}){
 return <View testID={"jcard-contact-"+name} style={profileFaceStyles.contactIcon}>
  <JCardMaterialMark color={ink}>{color=><Ionicons name={name} size={17} color={color}/>}</JCardMaterialMark>
 </View>;
}

function BusinessProfileLogo({uri,metrics,theme,onEdit,appearance,memoryScope}:{
 appearance:JCardPremiumBackgroundId;uri?:string|null;metrics:ReturnType<typeof jcardBusinessProfileMetrics>;theme:ThemeName;onEdit?:()=>void;memoryScope?:string;
}){
 const colors=jobeenTokens(theme);
 const {logoSize:size,logoRadius:radius,logoRight,logoBottom}=metrics;
 return <JCardBusinessPressable testID="jcard-business-logo" disabled={!onEdit} accessibilityRole={onEdit?"button":undefined} accessibilityLabel="Foto del negocio"
  onPress={event=>{event.stopPropagation();onEdit?.();}}
  style={{position:"absolute",bottom:logoBottom,right:logoRight,width:size,height:size,borderRadius:radius,overflow:"hidden",alignItems:"center",justifyContent:"center"}}>
   <JCardPortraitSupport id={appearance} width={size} height={size} radius={radius}/>
   {uri?<ProfileImage uri={uri} memoryScope={memoryScope} fit="contain" style={{width:size,height:size,borderRadius:radius}}/>:
    <View style={{width:size,height:size,backgroundColor:colors.cream,alignItems:"center",justifyContent:"center"}}>
     <Ionicons name="person-outline" size={size*(24/64)} color={colors.ink}/>
    </View>}
   <JCardPortraitSupport id={appearance} width={size} height={size} radius={radius} bevel/>
   {!!onEdit&&<ProfilePhotoEditMark/>}
 </JCardBusinessPressable>;
}

export function BusinessFace({card,theme,appearance="original",contact,onShare,onSaveContact,canEditMedia=false,onEditMedia,visibility=DEFAULT_JCARD_VISIBILITY,profilePortrait,materialActive,logoMemoryScope,previewOnly=false,contactScopeKey="",engraving,opticalViewport}:{opticalViewport?:JCardOpticalViewport;engraving?:JCardEngraving;materialActive?:boolean;logoMemoryScope?:string;previewOnly?:boolean;contactScopeKey?:string;card:CardData;theme:ThemeName;appearance?:JCardPremiumBackgroundId;contact?:{email:string|null;phone:string|null};onShare?:()=>void;onSaveContact?:()=>void;canEditMedia?:boolean;onEditMedia?:(slot:"banner"|"avatar")=>void;visibility?:typeof DEFAULT_JCARD_VISIBILITY;profilePortrait?:JCardProfilePortraitMetrics}){
 const b=card.business;const jobeen=jcardArtTokens(theme);const premium=appearance==="original"?null:getPremiumBackground(appearance);const showDecorativeCurves=false;const finish={...jcardTokens(theme,jcardTier(b?.rating??null,b?.reviewCount??0)),start:premium?.base??jobeen.biz,end:premium?.base??jobeen.biz,text:premium?.ink??jobeen.ink,secondary:premium?.ink??jobeen.textSoft,line:premium?.line??jobeen.bizBorder,sealFill:jobeen.surface};
 const [showBusinessVerification,setShowBusinessVerification]=useState(false);
 const [artSize,setArtSize]=useState({width:0,height:0});
 const company=!!b?.name.trim();const businessName=Array.from((b?.name??"").trim()).slice(0,30).join("");const [businessNameWidth,setBusinessNameWidth]=useState(180);const nameFontSize=Math.max(14,Math.min(21,Math.floor(businessNameWidth/Math.max(8,theme==="light"?Math.ceil(businessName.length/2):businessName.length)*1.65)));const rating=displayedRating(b?.rating??null,b?.reviewCount??0);
 const reviewCount=b?.reviewCount??0;const openingYear=company?declaredOpeningYear(b?.opened):null;
 const category=b?.category?.trim()||(/hvac|aire acondicionado|climatiz|refrigeraci/i.test([card.role,...(b?.services??[])].join(" "))?"Climatización":b?.services?.[0]||"Servicios profesionales");
 const profileName=b?.name.trim()||"Cargando negocio…";
 const metrics=profilePortrait?jcardBusinessProfileMetrics(profilePortrait.cardWidth):null;
 const profilePadding=metrics?0:theme==="light"?10:14;
 const profileCategory=b?.category?.trim()||"Servicios profesionales";
 const businessContactInk=premium?finish.text:jobeen.ink;
 const businessIconInk=premium?finish.text:jobeen.ink;
 const profilePhones=[{number:b?.phone,label:businessPhoneLabel(b?.phoneLabel)},{number:b?.phoneSecondary,label:businessPhoneLabel(b?.phoneSecondaryLabel)}].filter(item=>item.number);
 const {fontScale}=useWindowDimensions();
 const showReviews=visibility.business_show_reviews===true;
 const rows=profilePortrait?jcardBusinessProfileRows(profilePortrait,fontScale,showReviews):null;
 const stackPhones=fontScale>1.3;
 const contactText=[profileFaceStyles.contactText,{color:businessContactInk}];
 const call=(number:string)=>void Linking.openURL("tel:"+number.replace(/[^+\d]/g,"")).catch(()=>{});
 const contactRows=!profilePortrait&&<View testID="jcard-business-contacts" style={{alignSelf:"stretch",width:"100%"}}>
  {(visibility.business_show_email?(theme==="light"?[b?.email??b?.emailSecondary]:[b?.email,b?.emailSecondary]):[]).filter(Boolean).map((email,index)=>
   <Pressable key={index} accessibilityRole="link" accessibilityLabel={"Enviar correo a "+email}
    onPress={event=>{event.stopPropagation();void Linking.openURL("mailto:"+encodeURIComponent(email!)).catch(()=>{});}} style={profileFaceStyles.contactRow}>
    <BusinessContactIcon name="mail-outline" ink={businessIconInk}/>
    <JCardMaterialText style={contactText}>{email}</JCardMaterialText>
   </Pressable>)}
  {visibility.business_show_phone&&profilePhones.length>0&&<View style={{flexDirection:"row",alignItems:"flex-start"}}>
   <Pressable accessibilityRole="link" accessibilityLabel="Llamar al teléfono principal del negocio" style={{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"}}
     onPress={event=>{event.stopPropagation();call(profilePhones[0].number!);}}>
     <BusinessContactIcon name="call-outline" ink={businessIconInk}/>
    </Pressable>
   <View style={{flex:1,minWidth:0,flexDirection:stackPhones?"column":"row",columnGap:8}}>
    {profilePhones.map(({number,label},index)=>
     <Pressable key={index} testID={"jcard-phone-"+index} accessibilityRole="link" accessibilityLabel={"Llamar al número "+number}
      onPress={event=>{event.stopPropagation();call(number!);}}
      style={{flex:stackPhones?undefined:1,minWidth:0,minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"}}>
      {profilePhones.length>1&&<JCardMaterialText numberOfLines={1} style={{fontSize:10,color:businessContactInk}}>{label||" "}</JCardMaterialText>}
      <JCardMaterialText style={contactText}>{profilePhones.length===1&&label?label+" ":""}{number}</JCardMaterialText>
     </Pressable>)}
   </View>
  </View>}
  {!!b?.location&&<Pressable accessibilityRole="link" accessibilityLabel={"Abrir ubicación en Google Maps: "+b.location}
   onPress={event=>{event.stopPropagation();void Linking.openURL("https://www.google.com/maps/search/?api=1&query="+encodeURIComponent(b.location!.trim())).catch(()=>Alert.alert("Google Maps","No se pudo abrir el mapa. Comprueba que tengas un navegador o Google Maps disponible."));}}
   style={profileFaceStyles.contactRow}>
   <BusinessContactIcon name="location-outline" ink={businessIconInk}/>
   <JCardMaterialText style={contactText}>{b.location}</JCardMaterialText>
  </Pressable>}
  {theme==="light"&&visibility.business_show_phone&&profilePhones.length>0&&<Pressable accessibilityRole="link" accessibilityLabel="Abrir WhatsApp del negocio"
   onPress={event=>{event.stopPropagation();void Linking.openURL("https://wa.me/"+profilePhones[0].number!.replace(/\D/g,"")).catch(()=>{});}}
   style={profileFaceStyles.contactRow}>
   <BusinessContactIcon name="logo-whatsapp" ink={businessIconInk}/>
   <JCardMaterialText style={contactText}>WhatsApp</JCardMaterialText>
  </Pressable>}
 </View>;
 const material=cardMaterial(appearance);
 const profileRadius=profilePortrait?.faceRadius;
 const perforated=!!profilePortrait&&!!perforationSources(appearance,engraving,"business");
 const topRadius=profileRadius??(material?JCARD_MATERIAL_METRICS.radius:26);
 return <JCardTextFinish.Provider value={appearance}><View onLayout={e=>{const {width,height}=e.nativeEvent.layout;setArtSize(prev=>prev.width===width&&prev.height===height?prev:{width,height});}} style={{flex:1,borderRadius:profileRadius??(material?JCARD_MATERIAL_METRICS.radius:30),backgroundColor:perforated?JCARD_PERFORATION_CLEAR:finish.start,overflow:"hidden"}}>
  <Svg style={StyleSheet.absoluteFill} width="100%" height="100%" viewBox="0 0 400 650" preserveAspectRatio="none" pointerEvents="none">
   {showDecorativeCurves&&JCARD_LEFT_CURVES.map(({d,index:i})=><Path key={"left"+i} d={d} stroke={finish.text} strokeOpacity={0.12+(i%3)*0.018} strokeWidth={0.8} fill="none"/>)}
   {showDecorativeCurves&&JCARD_BOTTOM_CURVES.map(({d,index:i})=><Path key={"bottom"+i} d={d} stroke={finish.text} strokeOpacity={0.13+(i%4)*0.018} strokeWidth={0.8} fill="none"/>)}
   {showDecorativeCurves&&<Path d="M-20 420 C105 250 225 300 420 95" stroke={finish.text} strokeOpacity={0.12} strokeWidth="2" fill="none"/>}
  </Svg>

  <View style={{flex:1,paddingHorizontal:0,paddingTop:0,paddingBottom:0,gap:0}}>
   <View style={{flex:1,marginTop:0,borderTopLeftRadius:topRadius,borderTopRightRadius:topRadius,backgroundColor:perforated?JCARD_PERFORATION_CLEAR:finish.start,overflow:"hidden",paddingHorizontal:profilePadding,paddingTop:profilePortrait?0:theme==="light"?14:16,paddingBottom:profilePortrait?0:theme==="light"?8:9,gap:theme==="light"?3:5,zIndex:2}}>
   {premium&&artSize.width>0&&<View pointerEvents="none" style={StyleSheet.absoluteFill}><JCardPremiumTexture id={appearance} width={artSize.width} height={artSize.height} detail active={materialActive} engraving={profilePortrait?engraving:undefined} side="business" opticalViewport={opticalViewport}/></View>}
   {material&&appearance!=="original"&&<JCardFaceBevel id={appearance} radius={profileRadius}/>}
   {appearance==="original"&&artSize.width>0&&<JCardMetalSurface {...artSize} radius={profileRadius??JCARD_MATERIAL_METRICS.radius} light={theme==="light"}/>}
   {theme==="light"&&appearance==="original"&&<JobeenHoneycomb color={jobeen.bizBorder} compact={artSize.width>0&&artSize.width<360}/>}

   {profilePortrait&&metrics&&rows?<View testID="jcard-business-static" style={{flex:1,minHeight:0}}>
     <View style={{position:"absolute",top:rows.identityTop,left:0,right:0}}>
      <JCardProfileIdentity portrait={profilePortrait} side="business" name={profileName} subtitle={company?jcardCategoryLabel(profileCategory):"JCard de negocio"}
       ink={finish.text} muted={finish.secondary}
       verification={b?.licenseVerified?"Empresa verificada por Jobin.":"Empresa sin verificar."}
       badge={<IdentityBadge verified={b?.licenseVerified===true} ink={finish.text} size={18*profilePortrait.cardWidth/370}/>}
       subtitleIcon={<JCardMaterialMark color={businessIconInk}>{color=><CategoryGlyph value={profileCategory} size={metrics.categoryIcon} color={color}/>}</JCardMaterialMark>}/>
     </View>
     {showReviews&&<View testID="jcard-business-reputation" style={{position:"absolute",top:rows.reviewTop,left:metrics.inset,right:metrics.inset}}>
      <BusinessReviewSummary centered rating={rating} reviewCount={reviewCount} ink={finish.text} muted={finish.secondary} profileMetrics={metrics}
       starInk={material==="metal"&&appearance!=="metal-gunmetal-edge"?finish.text:undefined}/>
     </View>}
     <View style={{position:"absolute",top:rows.contactTop,left:0,right:0}}>
      <JCardBusinessContacts business={b} visibility={visibility} appearance={appearance} ink={businessIconInk}
       metrics={metrics} active={materialActive!==false} previewOnly={previewOnly} scopeKey={contactScopeKey}/>
     </View>
     {openingYear!==null&&<View testID="jcard-business-tenure" accessible accessibilityLabel={"Desde "+openingYear+", año de apertura declarado, sin verificar"}
      style={{position:"absolute",left:metrics.tenureLeft,bottom:metrics.tenureBottom}}>
      <JCardMaterialText style={{fontSize:metrics.tenureSize,lineHeight:metrics.tenureLine,includeFontPadding:false,color:finish.secondary}}
       maxFontSizeMultiplier={2} numberOfLines={1}>Desde {openingYear}</JCardMaterialText>
     </View>}
     <BusinessProfileLogo key={b?.avatarUrl} uri={b?.avatarUrl} metrics={metrics} theme={theme} appearance={appearance} memoryScope={logoMemoryScope}
      onEdit={!previewOnly&&canEditMedia&&onEditMedia?()=>onEditMedia("avatar"):undefined}/>
   </View>:<>
   <View style={{flexDirection:"row",alignItems:"center",gap:9,marginTop:5,paddingRight:5}}>
    <Pressable disabled={!canEditMedia} accessibilityLabel="Foto del negocio" onPress={event=>{event.stopPropagation();onEditMedia?.("avatar");}} style={{width:64,height:70.4,borderRadius:14,backgroundColor:jobeen.surface,alignItems:"center",justifyContent:"center",overflow:"hidden",flexShrink:0}}>{b?.avatarUrl?<ProfileImage uri={b.avatarUrl} style={{width:60,height:66,borderRadius:11}}/>:<Ionicons name="person-outline" size={27} color={businessIconInk}/>}</Pressable>
    <View style={{flex:1,minWidth:0,gap:3}}>
     <View style={{flexDirection:"row",alignItems:"center",gap:3}}><JCardMaterialText inkRole="identity" numberOfLines={2} adjustsFontSizeToFit minimumFontScale={0.7} style={{flexShrink:1,fontSize:15,lineHeight:18,fontWeight:"700",color:finish.text}}>{businessName?wrapBusinessCardName(businessName):"Cargando negocio…"}</JCardMaterialText><Pressable accessibilityRole="button" accessibilityLabel="Verificación de empresa" onPress={event=>{event.stopPropagation();setShowBusinessVerification(true);}} hitSlop={{top:7,bottom:7,right:6,left:0}} style={{width:18,height:20,alignItems:"center",justifyContent:"center",flexShrink:0}}><IdentityBadge verified={b?.licenseVerified===true} ink={finish.text}/></Pressable></View>
     <View style={{flexDirection:"row",alignItems:"center",gap:4}}><JCardMaterialMark color={businessIconInk}>{color=><CategoryGlyph value={category} size={14} color={color}/>}</JCardMaterialMark><JCardMaterialText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.8} style={{flexShrink:1,fontSize:12,color:finish.secondary}}>{company?category:"JCard de negocio"}</JCardMaterialText></View>
     {visibility.business_show_reviews===true&&<BusinessReviewSummary rating={rating} reviewCount={reviewCount} ink={finish.text} muted={finish.secondary}/>}
    </View>
   </View>

   {!!b?.services?.length&&<View style={{alignSelf:"stretch",paddingHorizontal:8,marginTop:3,marginBottom:1,paddingBottom:4,borderBottomWidth:1,borderBottomColor:finish.line,flexShrink:0}}><JCardMaterialText numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.75} style={{fontSize:14,lineHeight:19,fontWeight:"500",color:finish.secondary}}>{b.services.filter(Boolean).join(" · ")}</JCardMaterialText></View>}
   <View style={{flex:1,minHeight:0,justifyContent:"space-evenly",paddingVertical:2,alignSelf:"stretch"}}>{contactRows}</View>
   </>}
   </View>
  </View>
 {!profilePortrait&&onSaveContact&&<Pressable accessibilityRole="button" accessibilityLabel="Guardar contacto del negocio" onPress={event=>{event.stopPropagation();onSaveContact();}} style={{position:"absolute",top:61,right:12,width:44,height:44,alignItems:"center",justifyContent:"center",zIndex:8}}><View style={{width:34,height:30,borderRadius:15,backgroundColor:jobeen.yellow,alignItems:"center",justifyContent:"center"}}>
   <Ionicons name="person-add-outline" size={16} color={jobeen.ink}/></View>
 </Pressable>}
 <Modal visible={showBusinessVerification} transparent animationType="fade" onRequestClose={()=>setShowBusinessVerification(false)}><View style={{flex:1,justifyContent:"center",padding:24,backgroundColor:jcardFloating.modalBackdrop}}><Pressable style={StyleSheet.absoluteFill} onPress={()=>setShowBusinessVerification(false)} accessibilityLabel="Cerrar información"/><View style={{backgroundColor:finish.start,borderRadius:20,padding:22,borderWidth:1,borderColor:finish.line}}><Text style={{fontSize:19,fontWeight:"800",color:finish.text}}>{b?.licenseVerified?"Empresa verificada":"Empresa sin verificar"}</Text><Text style={{fontSize:14,lineHeight:21,color:finish.secondary,marginTop:12}}>{b?.licenseVerified?"Esta empresa figura como verificada en Jobin. La insignia no garantiza la calidad del servicio ni sustituye la comprobación de licencias profesionales.":"Esta empresa todavía no figura como verificada en Jobin. La ausencia de la insignia no indica que sus servicios sean deficientes."}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar" onPress={()=>setShowBusinessVerification(false)} style={{minHeight:44,alignSelf:"flex-end",justifyContent:"center",marginTop:12}}><Text style={{fontSize:14,fontWeight:"700",color:finish.text}}>Cerrar</Text></Pressable></View></View></Modal>

 </View></JCardTextFinish.Provider>;
}
/** Keep tappable owner controls in flow while the card and cover retain their parallax. */
function WebOwnerQuickActionRow({scrollY,style,children}:{scrollY:SharedValue<number>;style:ViewStyle;children:ReactNode}){
 const inFlow=useAnimatedStyle(()=>({transform:[{translateY:-profileHeroOffset(scrollY.value)}]}));
 return <Reanimated.View style={[style,inFlow]}>{children}</Reanimated.View>;
}
function OwnerQuickActionRow({scrollY,style,children}:{scrollY?:SharedValue<number>;style:ViewStyle;children:ReactNode}){
 if(Platform.OS==="web"&&scrollY)return <WebOwnerQuickActionRow scrollY={scrollY} style={style}>{children}</WebOwnerQuickActionRow>;
 return <View style={style}>{children}</View>;
}

export function JobinCard({card,previewTheme,onEditBusiness,onEditBusinessMedia,onEditPersonalPhoto,ownerId,showOwnerActions=false,initialSide="personal",selectedSide,employerLink,onDemoSaveContact,onActiveSideChange,ownerQuickActions,publicVisibility,publicScope,awardsInAbout=false,profileCoverScope,profileInset=0,previewAppearance,previewEngraving,previewOnly=false,ownAppearance,ownCover,onOwnCoverChange,opticalScrollY}:{card:CardData;previewTheme?:ThemeName;onEditBusiness?:()=>void;onEditBusinessMedia?:(slot:"banner"|"avatar")=>void;onEditPersonalPhoto?:()=>void;ownerId?:string;showOwnerActions?:boolean;initialSide?:"personal"|"business";selectedSide?:"personal"|"business";employerLink?:{id:string;name:string;handle:string}|null;onDemoSaveContact?:()=>void;onActiveSideChange?:(side:"personal"|"business")=>void;ownerQuickActions?:{onMore?:()=>void;onPanel:()=>void;onLive:()=>void;liveLabel:string};publicVisibility?:JCardVisibility;publicScope?:MessageScope;awardsInAbout?:boolean;profileCoverScope?:MessageScope|null;profileInset?:number;metalScrollY?:Animated.Value;opticalScrollY?:SharedValue<number>;previewAppearance?:JCardPremiumBackgroundId;previewEngraving?:JCardEngraving;previewOnly?:boolean;ownAppearance?:OwnAppearancePair;ownCover?:SharedCover;onOwnCoverChange?:(cover:SharedCover,scope:MessageScope)=>void}){
 const {theme}=useTheme();const {colors}=useUi(false);const {width,fontScale}=useWindowDimensions();const {type:profileType,lineHeight:profileLine,adaptive}=useRoyalHiveTypography();
 const [containerWidth,setContainerWidth]=useState(0);
 const [contact,setContact]=useState<{email:string|null;phone:string|null;details?:PersonalContactDetails}>({email:null,phone:null});
 useFocusEffect(useCallback(()=>{
  let live=true;setContact({email:null,phone:null});
  if(previewOnly||!ownerId||publicVisibility?.personal_enabled===false)return()=>{live=false;};
  void(async()=>{try{const scope=await captureMessageScope(publicScope);const [value,details]=await Promise.all([loadPublicContact(ownerId,scope),loadVisiblePersonalContactDetails(ownerId,scope)]);await assertMessageScope(scope);if(live)setContact({...value,details});}catch{if(live)setContact({email:null,phone:null});}})();
  return()=>{live=false;setContact({email:null,phone:null});};
 },[ownerId,publicScope,publicVisibility?.personal_enabled,previewOnly]));
 const appearanceOwnerScope=showOwnerActions?(profileCoverScope??publicScope):publicScope;
 const ownAppearanceScope=showOwnerActions&&appearanceOwnerScope?.owner===ownerId?appearanceOwnerScope:null;
 const [appearanceState,setAppearanceState]=useState<{target:string;scope:MessageScope;personal:JCardPremiumBackgroundId;business:JCardPremiumBackgroundId;engravings?:OwnAppearancePair["engravings"]}|null>(null);
 const matchedAppearance=appearanceState&&appearanceState.target===ownerId&&appearanceOwnerScope&&appearanceState.scope.owner===appearanceOwnerScope.owner&&appearanceState.scope.session===appearanceOwnerScope.session?appearanceState:null;
 const managedAppearance=!!ownAppearanceScope&&!!ownAppearance;
 // Only the verified owner can reuse immutable, public photo objects in its session.
 const portraitMemory=ownAppearanceScope?ownAppearanceScope.owner+":"+ownAppearanceScope.session:undefined;
 const appearance=(managedAppearance?ownAppearance?.personal:matchedAppearance?.personal)??"original",businessAppearance=(managedAppearance?ownAppearance?.business:matchedAppearance?.business)??"original";
 useFocusEffect(useCallback(()=>{
  let live=true;
  if(managedAppearance)return()=>{live=false;};
  if(!ownAppearanceScope)setAppearanceState(null);
  if(!ownerId||previewOnly)return()=>{live=false;};
  void(async()=>{try{
   if(ownAppearanceScope){
    const cached=await readOwnJCardAppearanceCache(ownerId,ownAppearanceScope);
    if(live)setAppearanceState({target:ownerId,scope:ownAppearanceScope,...cached});
   }
   const scope=await captureMessageScope(appearanceOwnerScope??undefined);
   if(!live)return;
   if(!showOwnerActions){
    const visible=await readPublicJCardAppearances(ownerId,scope);
    if(live)setAppearanceState({target:ownerId,scope,personal:visible.personal??"original",business:visible.business??"original",engravings:visible.engravings});
    return;
   }
   if(scope.owner!==ownerId||!live)return;
   const next=await refreshOwnJCardAppearances(ownerId,scope);
   await assertMessageScope(scope);
   if(live)setAppearanceState({target:ownerId,scope,...next});
  }catch{/* Own verified cosmetic snapshot may remain; visitors fail closed. */}})();
  return()=>{live=false;if(!ownAppearanceScope)setAppearanceState(null);};
 },[ownerId,showOwnerActions,appearanceOwnerScope?.owner,appearanceOwnerScope?.session,previewOnly,managedAppearance]));
 const [loadedVisibility,setVisibility]=useState<{scope:MessageScope;value:JCardVisibility}|null>(null);
 const visibilityOwner=ownAppearanceScope?.owner,visibilitySession=ownAppearanceScope?.session;
 const scopedVisibility=loadedVisibility&&loadedVisibility.scope.owner===visibilityOwner&&
  loadedVisibility.scope.session===visibilitySession?loadedVisibility.value:null;
 const visibility=publicVisibility??scopedVisibility??DEFAULT_JCARD_VISIBILITY;
 const showExperience=(publicVisibility??scopedVisibility)?.personal_show_experience===true;
 useFocusEffect(useCallback(()=>{
  if(previewOnly||publicVisibility||!visibilityOwner||!visibilitySession)return;
  const scope={owner:visibilityOwner,session:visibilitySession};
  let live=true;
  void readJCardVisibility(scope.owner,scope).then(value=>{
   if(live)setVisibility({scope,value});
  }).catch(()=>{if(live)setVisibility(null);});
  return()=>{live=false;setVisibility(null);};
 },[visibilityOwner,visibilitySession,publicVisibility,previewOnly]));
 const [localBack,setLocalBack]=useState(initialSide==="business");
 const [shareSide,setShareSide]=useState<"personal"|"business"|null>(null);
  useEffect(()=>{if(selectedSide===undefined)setLocalBack(initialSide==="business");},[initialSide,selectedSide]);
 const canFlip=!previewOnly&&(showOwnerActions||(visibility.personal_enabled&&visibility.business_enabled&&(!publicVisibility||!!card.business)));
 const activeBusiness=!visibility.personal_enabled&&visibility.business_enabled;
 const back=previewOnly?selectedSide==="business":canFlip?(selectedSide===undefined?localBack:selectedSide==="business"):activeBusiness;
 // Controlled profiles own the selected face; report gestures only, never echo props.
 useEffect(()=>{if(selectedSide===undefined)onActiveSideChange?.(back?"business":"personal");},[back,selectedSide,onActiveSideChange]);
 const cardTheme=previewTheme??theme;
 const focused=useIsFocused();
 const frontAppearance=previewAppearance??appearance,backAppearance=previewAppearance??businessAppearance;
 const engravings=(managedAppearance?ownAppearance:matchedAppearance)?.engravings;
 const cardColors=jobeenTokens(cardTheme);
 const surface=jcardSurfaceSize({screenWidth:containerWidth||width,measuredWidth:awardsInAbout?undefined:Math.min(containerWidth,jcardSurfaceMetrics.maxWidth),fontScale,theme:cardTheme,
  profile:awardsInAbout,horizontalInset:awardsInAbout?profileInset:undefined});
 const profilePortrait=awardsInAbout?jcardProfilePortraitMetrics(surface.width):undefined;
 const personal=profilePortrait&&jcardPersonalProfileMetrics(surface.width);
 const profileCounts=profilePortrait&&jcardProfileCountGeometry(profilePortrait);
 const actionScale=jcardProfileScale(containerWidth||width);
 const actionHeight=Math.max(JOBEEN_CONTROL.touchTarget,PROFILE_CONTROL_RHYTHM.actionTouchHeight*actionScale);
 // Identical outer footprint for both faces, independent of profile content.
 const cardHeight=surface.height;
 const opticalViewport=focused&&profilePortrait?{
  scrollY:opticalScrollY,
  bottom:cardHeight+(previewOnly?0:jcardProfileCoverGeometry(containerWidth||width,profilePortrait).bodyTop),
 }:undefined;
 useEffect(()=>{if(selectedSide===undefined&&!canFlip)setLocalBack(activeBusiness);},[canFlip,activeBusiness,selectedSide]);
 const savePersonal=()=>void presentJCardContact({name:card.name,phone:contact.details?.phone_primary||contact.details?.phone_secondary||contact.phone,email:contact.details?.email_primary||contact.details?.email_secondary||contact.email});
 const saveBusiness=()=>void presentJCardContact({name:card.business?.name?.trim()||card.name,phone:visibility.business_show_phone?(card.business?.phone||card.business?.phoneSecondary):null,email:visibility.business_show_email?(card.business?.email||card.business?.emailSecondary):null});
 const share=(side:"personal"|"business")=>setShareSide(side);
 const sideLink=(side:"personal"|"business")=>card.profileUrl+(card.profileUrl.includes("?")?"&":"?")+"card="+side;
 const sideLabel=(side:"personal"|"business")=>side==="business"?(card.business?.name?.trim()||card.name):card.name;
 return <>
  <JCardProfileLayers portrait={previewOnly?undefined:profilePortrait} cover={height=><JCardSharedCover target={ownerId} scope={profileCoverScope??publicScope} editable={showOwnerActions} height={height} ownCover={ownCover} onOwnCoverChange={onOwnCoverChange}/>}>
  <View pointerEvents="box-none" style={{width:"100%",paddingHorizontal:profilePortrait?surface.inset:0}}
   onLayout={event=>{const next=event.nativeEvent.layout.width;if(next>0)setContainerWidth(next);}}>
  <View style={{width:"100%",maxWidth:jcardSurfaceMetrics.maxWidth,alignSelf:"center"}}>
   <BusinessCard3D height={cardHeight} faceRadius={profilePortrait?surface.radius:undefined} topInset={previewOnly?0:profilePortrait?.height??0} enabled={canFlip} initialSide={back?"business":"personal"} side={back?"business":"personal"}
     cardWidth={surface.width} frontPaper={(showOwnerActions||visibility.personal_enabled)&&(!previewOnly||!back)?jcardPhysicalMaterial(frontAppearance,cardTheme,profilePortrait?.cardWidth):undefined} backPaper={(showOwnerActions||visibility.business_enabled)&&(!previewOnly||back)?jcardPhysicalMaterial(backAppearance,cardTheme,profilePortrait?.cardWidth):undefined}
     frontBackplate={profilePortrait?perforationSources(frontAppearance,previewEngraving??engravings?.personal,"personal")?.backing:undefined}
     backBackplate={profilePortrait?perforationSources(backAppearance,previewEngraving??engravings?.business,"business")?.backing:undefined}
     onSideChange={side=>{if(selectedSide===undefined)setLocalBack(side==="business");else onActiveSideChange?.(side);}} shadowColor={jcardCommon.cardShadowColor}
     front={(showOwnerActions||visibility.personal_enabled)?<CardFace card={card} theme={cardTheme} profilePortrait={profilePortrait} showExperience={!profilePortrait||showExperience} appearance={frontAppearance} engraving={previewEngraving??engravings?.personal} materialActive={focused&&!back} opticalViewport={opticalViewport} contact={contact} employerLink={employerLink} onEdit={()=>router.push("/professional")} onEditPhoto={showOwnerActions?onEditPersonalPhoto:undefined} onSaveContact={!profilePortrait&&!showOwnerActions?(onDemoSaveContact??(ownerId?savePersonal:undefined)):undefined} onShare={!showOwnerActions?()=>void share("personal"):undefined}/>:null}
     back={<View style={{height:cardHeight}}>{(showOwnerActions||visibility.business_enabled)&&<BusinessFace card={card} theme={cardTheme} appearance={backAppearance} engraving={previewEngraving??engravings?.business} materialActive={focused&&back} opticalViewport={opticalViewport} contact={contact} onSaveContact={!profilePortrait&&!showOwnerActions?(onDemoSaveContact??(ownerId?saveBusiness:undefined)):undefined} onShare={!showOwnerActions?()=>void share("business"):undefined} canEditMedia={showOwnerActions&&!!onEditBusinessMedia} onEditMedia={onEditBusinessMedia} visibility={visibility} profilePortrait={profilePortrait} previewOnly={previewOnly} logoMemoryScope={portraitMemory}
      contactScopeKey={JSON.stringify([ownerId,profileCoverScope?.owner??publicScope?.owner,profileCoverScope?.session??publicScope?.session])}/>}</View>}
   />
   {!previewOnly&&profilePortrait&&personal&&profileCounts&&(showOwnerActions||visibility.personal_enabled)?<View testID="jcard-fixed-portrait" pointerEvents="box-none"
     style={{position:"absolute",top:0,left:0,right:0,height:profilePortrait.height,zIndex:3}}>
      <Pressable disabled={!showOwnerActions||!onEditPersonalPhoto} accessibilityRole={showOwnerActions&&onEditPersonalPhoto?"button":undefined} accessibilityLabel="Foto de JCard personal" onPress={event=>{event.stopPropagation();onEditPersonalPhoto?.();}} style={{position:"absolute",top:0,left:profilePortrait.inset,width:profilePortrait.width,height:profilePortrait.height,borderRadius:profilePortrait.radius,overflow:"hidden",zIndex:3}}><JCardPortraitSupport id={frontAppearance} width={profilePortrait.width} height={profilePortrait.height} radius={profilePortrait.radius}/><Avatar uri={personalAvatarUrl(card.avatar)} name={card.name} size={profilePortrait.width} height={profilePortrait.height} shape="portrait" framed={false} optimized memoryScope={portraitMemory}/><JCardPortraitSupport id={frontAppearance} width={profilePortrait.width} height={profilePortrait.height} radius={profilePortrait.radius} bevel/>{showOwnerActions&&onEditPersonalPhoto&&<ProfilePhotoEditMark/>}</Pressable>
      <View pointerEvents="box-none" style={{position:"absolute",...profileCounts,zIndex:3,justifyContent:"center",
       width:Math.max(profileCounts.width,profilePortrait.cardWidth-profileCounts.left-personal.horizontalPadding)}}>
       <JCardTextFinish.Provider value={frontAppearance}>
        <ProfileConnectionCountRow ink={cardColors.ink} muted={cardColors.ink2} divider={false} numberSize={personal.count} labelSize={personal.countLabel}
         inlineFollowersWidth={profileCounts.width/2}/>
       </JCardTextFinish.Provider>
      </View>
   </View>:null}
   {showOwnerActions&&ownerQuickActions&&<OwnerQuickActionRow scrollY={opticalScrollY} style={{flexDirection:"row",gap:PROFILE_CONTROL_RHYTHM.gap*actionScale,paddingTop:PROFILE_CONTROL_RHYTHM.cardActionGap*actionScale,alignItems:"stretch"}}>
     <Pressable accessibilityRole="button" accessibilityLabel="Panel" onPress={ownerQuickActions.onPanel} style={({pressed})=>({flex:1,minWidth:48,minHeight:actionHeight,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:5*actionScale,paddingHorizontal:5*actionScale,paddingVertical:10*actionScale,position:"relative",opacity:pressed?0.8:1})}>
       <View pointerEvents="none" accessible={false} style={profileActionSurface(cardColors.ink,undefined,actionScale)}/>
       <Ionicons name="grid-outline" size={PROFILE_CONTROL_RHYTHM.icon*actionScale} color={cardColors.surface}/><Text style={{flexShrink:1,textAlign:"center",color:cardColors.surface,fontWeight:adaptive?"500":"700",...(adaptive?{fontSize:profileType.action,lineHeight:profileLine.action}:{})}}>Panel</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={ownerQuickActions.liveLabel} onPress={ownerQuickActions.onLive} style={({pressed})=>({flex:1,minWidth:48,minHeight:actionHeight,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:5*actionScale,paddingHorizontal:5*actionScale,paddingVertical:10*actionScale,position:"relative",opacity:pressed?0.8:1})}>
       <View pointerEvents="none" accessible={false} style={profileActionSurface(cardColors.yellow,undefined,actionScale)}/>
       <Ionicons name="radio-outline" size={PROFILE_CONTROL_RHYTHM.icon*actionScale} color={cardColors.onYellow}/><Text style={{flexShrink:1,textAlign:"center",color:cardColors.onYellow,fontWeight:adaptive?"500":"700",...(adaptive?{fontSize:profileType.action,lineHeight:profileLine.action}:{})}}>{ownerQuickActions.liveLabel}</Text>
     </Pressable>
     <Pressable accessibilityRole="button" accessibilityLabel={ownerQuickActions.onMore?"Opciones del perfil":back?"Compartir JCard de negocio":"Compartir JCard personal"} onPress={ownerQuickActions.onMore??(()=>void share(back?"business":"personal"))} style={({pressed})=>({width:actionHeight,minHeight:actionHeight,alignItems:"center",justifyContent:"center",position:"relative",opacity:pressed?0.8:1})}>
       <View pointerEvents="none" accessible={false} style={profileActionSurface(cardColors.surface,cardColors.outline,actionScale)}/>
       <Ionicons name={ownerQuickActions.onMore?"ellipsis-horizontal":"share-social-outline"} size={PROFILE_CONTROL_RHYTHM.icon*actionScale} color={cardColors.ink}/>
     </Pressable>
    </OwnerQuickActionRow>}
    {showOwnerActions&&!previewOnly&&!ownerQuickActions&&<View style={{flexDirection:"row",gap:10,paddingTop:10}}>
    <Pressable accessibilityRole="button" accessibilityLabel={back?"Compartir JCard de negocio":"Compartir JCard personal"} onPress={()=>void share(back?"business":"personal")} style={{flex:1,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,paddingVertical:13,borderRadius:12,backgroundColor:cardColors.ink}}>
      <Ionicons name="share-social-outline" size={20} color={cardColors.surface}/><Text style={{color:cardColors.surface,fontWeight:"700"}}>Compartir</Text>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel="Editar JCard" onPress={()=>back?onEditBusiness?.():router.push("/professional")} style={{flex:1,flexDirection:"row",alignItems:"center",justifyContent:"center",gap:9,paddingVertical:13,borderRadius:12,borderWidth:1,borderColor:cardColors.yellow,backgroundColor:cardColors.cream}}>
      <Ionicons name="create-outline" size={20} color={cardColors.ink}/><Text style={{color:cardColors.ink,fontWeight:"700"}}>Editar JCard</Text>
    </Pressable>
   </View>}
  </View>
  </View>
  </JCardProfileLayers>
  <JCardShareSheet visible={shareSide!==null} onClose={()=>setShareSide(null)}
  label={sideLabel(shareSide??(back?"business":"personal"))}
  link={sideLink(shareSide??(back?"business":"personal"))} side={shareSide??(back?"business":"personal")} theme={cardTheme}/>
 </>;
}


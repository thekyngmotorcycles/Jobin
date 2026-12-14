import {JCARD_MATERIAL_METRICS} from "./jcard-material-finish.ts";
import {JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO} from "../lib/avatar-editor-geometry.ts";
import { composite,opacity,contrastRatio,secondaryText } from "./color.ts";
import type { ThemeName } from "../state/ThemeProvider";
import type { JCardTier } from "../lib/jcard";
import { JOBEEN_CONTROL } from "./control-metrics.ts";

/** JCard-specific tokens. Existing global theme palettes remain unchanged. */
const silver = {
  start: "#454950", end: "#555a62", text: "#ffffff", secondary: "#eeeeee",
  line: "#989ca3", sealFill: "#33373d", sealText: "#ffffff",
  pendingText: "#e0e0e0", pendingLine: "#b8bbc0", pendingFill: "#4a4f56",
};
const gold = {
  start: "#a47b36", end: "#b78e48", text: "#111111", secondary: "#111111",
  line: "#644718", sealFill: "#302519", sealText: "#ffffff",
  pendingText: "#24201a", pendingLine: "#49371f", pendingFill: "#ac833e",
};
function inverted(theme:ThemeName){
 const p=theme==="light"?{paper:"#F5F4F0",ink:"#171717"}:{paper:"#000000",ink:"#ffffff"};const fill=composite(opacity(p.paper,.12),p.ink);
 return {start:p.ink,end:p.ink,text:p.paper,secondary:secondaryText(p.paper,[p.ink]),line:opacity(p.paper,.3),sealFill:fill,sealText:p.paper,pendingText:secondaryText(p.paper,[p.ink]),pendingLine:opacity(p.paper,.5),pendingFill:p.ink};
}
const finishes = {light:{base:inverted("light"),silver,gold},dark:{base:inverted("dark"),silver,gold}};
export const jcardLayout = {
  avatar: 64, qr: 56, qrQuietZone: 4, radius: 18, padding: 14,
  gap: 5, minimumSealWidth: 38,
};
/** Shared responsive measurements for real JCard faces and the loading skeleton. */
export const jcardSurfaceMetrics={
 maxWidth:520, horizontalScreenInset:32, compactThreshold:350,
 lightHeight:330, darkHeight:400, compactHeightExtra:8,
 maxFontScale:1.3, fontScaleExtra:40, radius:JCARD_MATERIAL_METRICS.radius,
} as const;
export const JCARD_PROFILE_FACE_RADIUS=18;
const profileReference={viewport:402,width:370,height:232,photoWidth:86};
export function jcardProfileScale(viewportWidth:number){
 return Math.min(Math.max(0,viewportWidth)/profileReference.viewport,jcardSurfaceMetrics.maxWidth/profileReference.width);
}
/** Personal profile content follows the logical width of the card. */
export function jcardPersonalProfileMetrics(cardWidth:number){
 const step=cardWidth>=408?2:cardWidth>=358?1:0;
 const scale=cardWidth/profileReference.width;
 return {
  step,subtitle:Math.max(9,11.5*scale),subtitleLine:Math.max(14,17*scale),
  profession:Math.max(10,12*scale),professionIcon:Math.max(10,13*scale),
  professionLine:Math.max(15,14.5*scale+3),
  count:13+Math.max(0,step-1),countLabel:11+Math.max(0,step-1),countWidth:194*scale,countGap:12*scale,
  pill:11+step,pillLine:14+step,horizontalPadding:16*scale,rowGap:4*scale,
  experienceInset:26*scale,experienceBottom:20*scale,experienceValue:15*scale,experienceValueLine:20*scale,
  experienceLabel:Math.max(7.5,8.5*scale),experienceLabelLine:Math.max(11,12*scale),
 } as const;
}
export function jcardProfileBodyHeight(width:number){
 return width*profileReference.height/profileReference.width;
}
export function jcardSurfaceSize(args:{screenWidth:number;measuredWidth?:number;fontScale:number;theme:ThemeName;profile?:boolean;horizontalInset?:number}){
 const m=jcardSurfaceMetrics;
 const inset=(args.horizontalInset??m.horizontalScreenInset/2)*(args.profile?jcardProfileScale(args.screenWidth):1);
 const width=args.measuredWidth&&args.measuredWidth>0?args.measuredWidth:Math.min(Math.max(args.screenWidth-2*inset,0),m.maxWidth);
 const compact=width<m.compactThreshold;
 const height=args.profile?jcardProfileBodyHeight(width):(args.theme==="light"?m.lightHeight:m.darkHeight)+(compact?m.compactHeightExtra:0)+
  Math.round(Math.max(0,Math.min(args.fontScale,m.maxFontScale)-1)*m.fontScaleExtra);
 return {width,height,inset,compact,radius:args.profile?JCARD_PROFILE_FACE_RADIUS*width/profileReference.width:m.radius};
}
export function jcardProfilePortraitMetrics(cardWidth:number){
 const scale=cardWidth/profileReference.width;
 const width=profileReference.photoWidth*scale;
 const height=Math.round(profileReference.photoWidth*JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO)*scale;
 const overlap=height/4;
 return {width,height,overlap,inset:14*scale,radius:14*scale,cardWidth,faceRadius:JCARD_PROFILE_FACE_RADIUS*scale};
}
export type JCardProfilePortraitMetrics=ReturnType<typeof jcardProfilePortraitMetrics>;
/** Center against the full card/screen axis where possible, then constrain the
 * group to clear the portrait. The card itself is horizontally centered. */
export function jcardProfileCountGeometry(portrait:JCardProfilePortraitMetrics){
 const m=jcardPersonalProfileMetrics(portrait.cardWidth),scale=portrait.cardWidth/370;
 const minLeft=portrait.inset+portrait.width+m.countGap,right=16*scale;
 const width=Math.max(0,Math.min(m.countWidth,portrait.cardWidth-minLeft-right));
 const left=Math.max(minLeft,(portrait.cardWidth-width)/2);
 return {left,width,top:portrait.height/2,bottom:0};
}
/** Uploaded covers keep the original 5:2 crop. The profile uses a shorter viewport. */
export const JCARD_PROFILE_COVER_RATIO=5/2;
export function jcardProfileCoverGeometry(coverWidth:number,portrait:JCardProfilePortraitMetrics){
 const coverHeight=Math.round(Math.max(0,coverWidth)/JCARD_PROFILE_COVER_RATIO)*0.90;
 const frameTop=coverHeight-portrait.height/2;
 const bodyTop=frameTop+portrait.height;
 return {coverHeight,bodyTop,frameTop};
}
/** The business controls take their proportions from the same profile reference. */
export function jcardBusinessProfileMetrics(cardWidth:number){
 const scale=cardWidth/profileReference.width;
 const contactSize=44*scale;
 const touchSize=Math.max(JOBEEN_CONTROL.touchTarget,contactSize);
 return {inset:12*scale,logoSize:60*scale,logoRadius:8*scale,logoRight:16*scale,logoBottom:16*scale,
  contactSize,contactRadius:8*scale,contactIcon:24*scale,touchSize,
  // The requested gap is measured between the painted squares.
  contactGap:Math.max(0,contactSize+24*scale-touchSize),
  tenureSize:Math.max(9,11*scale),tenureLine:Math.max(14,16*scale),tenureLeft:16*scale,tenureBottom:20*scale,
  categorySize:Math.max(10.5,13*scale),categoryLine:Math.max(15,18*scale),categoryIcon:Math.max(10,12*scale),
  reviewSize:13*scale,reviewLine:16*scale,reviewIcon:12*scale};
}
/** Centered identity with a fixed number of lines. */
export function jcardProfileIdentitySpace(portrait:JCardProfilePortraitMetrics,fontScale:number,side:"personal"|"business"="personal"){
 const scale=Math.max(1,Number.isFinite(fontScale)?fontScale:1);
 // Preserve the established row geometry while reducing the painted glyphs.
 const rowNameSize=Math.max(13,(side==="personal"?21.5:22)*portrait.cardWidth/profileReference.width);
 const personal=jcardPersonalProfileMetrics(portrait.cardWidth);
 const business=jcardBusinessProfileMetrics(portrait.cardWidth);
 const subtitleSize=side==="personal"?personal.subtitle:business.categorySize;
 const subtitleLine=side==="personal"?personal.subtitleLine:business.categoryLine;
 const textScale=Math.min(2,scale);
 const lineHeight=rowNameSize+(textScale>1.5?1.5:3)*portrait.cardWidth/profileReference.width;
 const nameHeight=Math.ceil(lineHeight*textScale),subtitleHeight=Math.ceil(subtitleLine*textScale);
 const paddingTop=textScale>1.5?0:personal.rowGap,paddingBottom=textScale>1.5?0:2;
 const paddingLeft=side==="personal"?personal.horizontalPadding:business.inset;
 const paddingRight=paddingLeft;
 const height=paddingTop+nameHeight+subtitleHeight+paddingBottom;
 return {paddingLeft,paddingRight,
  paddingTop,paddingBottom,nameHeight,subtitleHeight,subtitleSize,subtitleLine,lineHeight,width:Math.max(1,portrait.cardWidth-paddingLeft-paddingRight-2),
  minHeight:height};
}
/** Reserve the experience footer even when it is hidden so the identity stays fixed. */
export function jcardPersonalIdentityTop(portrait:JCardProfilePortraitMetrics,fontScale:number){
 const scale=portrait.cardWidth/profileReference.width;
 const metrics=jcardPersonalProfileMetrics(portrait.cardWidth);
 const textScale=Math.min(2,fontScale);
 const footerHeight=metrics.experienceBottom+(metrics.experienceValueLine+metrics.experienceLabelLine)*textScale;
 const identityHeight=jcardProfileIdentitySpace(portrait,fontScale).minHeight;
 return Math.max(0,Math.min(53*scale,
  jcardProfileBodyHeight(portrait.cardWidth)-footerHeight-identityHeight-JOBEEN_CONTROL.touchTarget));
}

/** Place painted controls at the reference center and reflow when text is enlarged. */
export function jcardBusinessProfileRows(portrait:JCardProfilePortraitMetrics,fontScale:number,showReviews:boolean){
 const scale=portrait.cardWidth/profileReference.width;
 const height=jcardProfileBodyHeight(portrait.cardWidth);
 const m=jcardBusinessProfileMetrics(portrait.cardWidth);
 const identityHeight=jcardProfileIdentitySpace(portrait,fontScale,"business").minHeight;
 const textScale=Math.min(2,fontScale);
 const reviewHeight=showReviews?Math.ceil(m.reviewLine*textScale):0;
 const gap=4*scale;
 const desiredContact=142*scale-m.touchSize/2;
 const footerLimit=height-m.tenureBottom-m.tenureLine*textScale-(m.touchSize+m.contactSize)/2;
 const reservedHeight=identityHeight+reviewHeight+(showReviews?2:1)*gap;
 const contactTop=Math.max(reservedHeight,Math.min(desiredContact,footerLimit));
 const reviewTop=Math.max(identityHeight+gap,Math.min(104*scale,contactTop-reviewHeight-gap));
 const identityLimit=showReviews?reviewTop:contactTop;
 const identityTop=Math.max(0,Math.min(45*scale,identityLimit-identityHeight-gap));
 return {identityTop,reviewTop,contactTop};
}
export const proficiencyColors = {low:'#d84b54',middle:'#e4af42',high:'#219765'};
export const businessCardAccents = {name:"#151B24",category:"#465B6C",contact:"#354553",icon:"#416477"};
export const businessCardPaper = { background:"#ffffff", ink:"#111111", secondary:"#5d6165", border:"#dedede", muted:"#f5f5f5", outerBorder:"#e5e5e5" }; 
export const jcardReviewGlass = { border:"rgba(255,255,255,0.72)",fill:"rgba(238,243,249,0.17)",shadow:"#4D5C70",highlight:"#FFFFFF",highlightSoft:"#FFFFFF",mid:"#C4CFDA",shade:"#8C9BAC",ink:"#303B49",pending:"#687788",textHighlight:"rgba(255,255,255,0.75)" } as const;
export const jcardFloating = { modalBackdrop:"rgba(0,0,0,0.55)", shadow:"#000000", reviewFill:"rgba(32,33,36,0.68)", reviewInk:"#FFFFFF", awardFill:"rgba(245,245,245,0.13)", ribbonFill:"rgba(240,240,240,0.78)" } as const;
export const jcardCommon = {
  cardShadowColor:"#000000", cardShadowSurface:"#FFFFFF",
  scrim: "#000000aa", qrPaper: "#ffffff", qrBorder: "#d1d5db", qrInk: "#111111", editBackground: "#e5e5e5", editInk: "#555555", flipShadow: "rgba(0,0,0,0.09)", flipSurface: "rgba(0,0,0,0.035)", flipOutline: "rgba(0,0,0,0.10)", flipShadowDark: "rgba(255,255,255,0.22)", flipSurfaceDark: "rgba(255,255,255,0.13)", flipOutlineDark: "rgba(255,255,255,0.32)", flipInkDark:"#ffffff", glintEdge:"#ffffff",glintCenter:"#ffffff", verifiedBubble: "#38bdf8", unverifiedBubble: "#9ca3af", businessBronze:"#a36b43",businessSilver:"#a9b0bb",businessGold:"#c99a38",
};
export function jcardTokens(theme: ThemeName, tier: JCardTier) {
  // Rating-based silver and gold finishes remain unchanged in every appearance.
  if (tier === "silver") return silver;
  if (tier === "gold") return gold;
  // Only the unrated/base card switches between black and white.
  return theme === "dark" ? finishes.dark.base : finishes.light.base;
}

/** Opaque surfaces with guaranteed readable foreground for business ratings and badges. */
export const BUSINESS_INFORMATION_SURFACES={light:"#FFFFFF",dark:"#202124",lightInk:"#202124",darkInk:"#FFFFFF",lightBorder:"#74777D",darkBorder:"#9EA2A8",pendingLight:"#43464C",pendingDark:"#DADDE1"} as const;
export function businessInformationSurface(background:string){
 const t=BUSINESS_INFORMATION_SURFACES;
 const dark=contrastRatio(t.darkInk,background)>=4.5;
 return {fill:dark?t.dark:t.light,ink:dark?t.darkInk:t.lightInk,border:dark?t.darkBorder:t.lightBorder,pending:dark?t.pendingDark:t.pendingLight};
}

export const avatarEditorColors = {background:"#0B0D10",preview:"#20252B",guide:"rgba(20,26,38,0.30)",accent:"#B8C8FF",text:"#FFFFFF"} as const;

/** Shadow follows the rotating face instead of drawing a fixed Android elevation plate. */
export const jcardFlipShadow={rest:"0px 8px 18px rgba(0,0,0,0.22)"} as const;

/** Approved Jobin turquoise identity badge; never use for tenure or availability. */
export const jcardIdentityBadge={highlight:"#A1FFF5",bright:"#00E4D4",mid:"#00B9AD",deep:"#00867F",edge:"#006D69",check:"#FFFFFF",checkShade:"#006B65",shadow:"#004C4B"} as const;

import {JCARD_MATERIAL_METRICS} from "./jcard-material-finish.ts";
import {JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO} from "../lib/avatar-editor-geometry.ts";
import { composite,opacity,contrastRatio,secondaryText } from "./color.ts";
import type { ThemeName } from "../state/ThemeProvider";
import type { JCardTier } from "../lib/jcard";
import { JOBEEN_CONTROL } from "./control-metrics.ts";
import {jcardProfileNameLimits} from "../lib/jcard-profile-name.ts";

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
/** Personal content scale follows logical card width; compact and business typography stay unchanged. */
export function jcardPersonalProfileMetrics(cardWidth:number){
 const step=cardWidth>=408?2:cardWidth>=358?1:0;
 return {step,subtitle:12+step,subtitleLine:16+step,profession:13+step,professionIcon:17+step,count:14+step,countLabel:12+step,pill:11+step,pillLine:12+step,pillHeight:28+step*2,horizontalPadding:12+step*2,rowGap:step*3,bodyExtra:step===2?16:step===1?8:0} as const;
}
// Fixed responsive body size shared by both faces, owner, visitor and skeleton.
 // Content never determines the outer footprint.
export function jcardProfileBodyHeight(width:number,fontScale:number){
 const scale=Math.max(1,Number.isFinite(fontScale)?fontScale:1);
 const identity=jcardProfileIdentitySpace(jcardProfilePortraitMetrics(width),scale).minHeight;
 // Reserve space for profession, connections and pills without shrinking touch targets.
 const personal=jcardPersonalProfileMetrics(width);
 const minimum=identity+3*JOBEEN_CONTROL.touchTarget+16+personal.rowGap*2;
 // Both faces retain one responsive footprint, with enough room for three contact rows,
 // reputation, and the stacked phone layout at accessibility sizes. No internal scroll.
 const businessIdentity=jcardProfileIdentitySpace(jcardProfilePortraitMetrics(width),scale,"business").minHeight;
 const stackPhones=scale>1.3||width<300&&scale>1.12;
 const contactHeight=Math.max(JOBEEN_CONTROL.touchTarget,Math.ceil(32*scale));
 const phoneHeight=Math.max(JOBEEN_CONTROL.touchTarget,Math.ceil(44*scale));
 const businessMinimum=businessIdentity+Math.max(20,Math.ceil((scale>1.15?30:20)*scale))+
  2*contactHeight+(stackPhones?2:1)*phoneHeight+16;
 return Math.max(226+personal.bodyExtra+Math.round((scale-1)*84),Math.ceil(minimum),Math.ceil(businessMinimum));
}
export function jcardSurfaceSize(args:{screenWidth:number;measuredWidth?:number;fontScale:number;theme:ThemeName;profile?:boolean;horizontalInset?:number}){
 const m=jcardSurfaceMetrics;
 const inset=args.horizontalInset===undefined?m.horizontalScreenInset:args.horizontalInset*2;
 const width=args.measuredWidth&&args.measuredWidth>0?args.measuredWidth:Math.min(Math.max(args.screenWidth-inset,0),m.maxWidth);
 const compact=width<m.compactThreshold;
 const height=args.profile?jcardProfileBodyHeight(width,args.fontScale):(args.theme==="light"?m.lightHeight:m.darkHeight)+(compact?m.compactHeightExtra:0)+
  Math.round(Math.max(0,Math.min(args.fontScale,m.maxFontScale)-1)*m.fontScaleExtra);
 return {width,height,compact,radius:m.radius};
}
export function jcardProfilePortraitMetrics(cardWidth:number){
 const width=Math.max(60,Math.min(86,Math.round(cardWidth*.24)));
 const height=Math.round(width*JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO);
 const overlap=height/4;
 return {width,height,overlap,coverOverlap:Math.round(overlap/2),inset:14,radius:14,cardWidth};
}
export type JCardProfilePortraitMetrics=ReturnType<typeof jcardProfilePortraitMetrics>;
/** The shared cover follows its own full-width 5:2 aspect ratio, not the card width. */
export const JCARD_PROFILE_COVER_RATIO=5/2;
export function jcardProfileCoverGeometry(coverWidth:number,portrait:JCardProfilePortraitMetrics){
 const coverHeight=Math.round(Math.max(0,coverWidth)/JCARD_PROFILE_COVER_RATIO);
 const bodyTop=Math.max(0,coverHeight-portrait.coverOverlap);
 const frameTop=Math.max(0,bodyTop-portrait.overlap);
 return {coverHeight,bodyTop,frameTop};
}
/** Common business row inset, measured from the card edge. */
export const JCARD_BUSINESS_COLUMN_INSET=22;
/** Portrait clearance and fixed identity height, independent of name length. */
export function jcardProfileIdentitySpace(portrait:JCardProfilePortraitMetrics,fontScale:number,side:"personal"|"business"="personal"){
 const scale=Math.max(1,Number.isFinite(fontScale)?fontScale:1);
 const gutter=portrait.inset+portrait.width+10,edge=side==="business"?JCARD_BUSINESS_COLUMN_INSET:14;
 const {max}=jcardProfileNameLimits(portrait.cardWidth,side);
 const personal=jcardPersonalProfileMetrics(portrait.cardWidth);
 const subtitleSize=side==="personal"?personal.subtitle:12,subtitleLine=side==="personal"?personal.subtitleLine:16;
 const lineHeight=max+3;
 const nameHeight=Math.ceil(lineHeight*scale),subtitleHeight=Math.ceil(subtitleLine*scale);
 const paddingTop=12,paddingBottom=2;
 return {paddingLeft:side==="personal"?gutter:edge,paddingRight:side==="business"?gutter:edge,
  paddingTop,paddingBottom,nameHeight,subtitleHeight,subtitleSize,subtitleLine,lineHeight,width:Math.max(1,portrait.cardWidth-gutter-edge-2),
  minHeight:Math.max(JOBEEN_CONTROL.touchTarget,Math.ceil(portrait.height-portrait.overlap),paddingTop+nameHeight+subtitleHeight+paddingBottom)};
}
/** Fit the logo frame to the source instead of letterboxing the image inside the portrait. */
export function jcardBusinessLogoMetrics(portrait:JCardProfilePortraitMetrics,aspectRatio=1){
 const ratio=Number.isFinite(aspectRatio)&&aspectRatio>0?aspectRatio:1;
 const width=Math.min(portrait.width,portrait.height*ratio);
 const height=width/ratio;
 return {width,height,top:portrait.overlap-height/4,radius:Math.min(portrait.radius,width/2,height/2)};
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

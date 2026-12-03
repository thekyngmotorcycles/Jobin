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
export const JCARD_PROFILE_FACE_RADIUS=14;
const profileReference={viewport:402,width:370,height:238,photoWidth:86};
export function jcardProfileScale(viewportWidth:number){
 return Math.min(Math.max(0,viewportWidth)/profileReference.viewport,jcardSurfaceMetrics.maxWidth/profileReference.width);
}
/** Personal content scale follows logical card width; compact and business typography stay unchanged. */
export function jcardPersonalProfileMetrics(cardWidth:number){
 const step=cardWidth>=408?2:cardWidth>=358?1:0;
 const scale=cardWidth/profileReference.width;
 return {step,subtitle:12+step,subtitleLine:16+step,profession:13+step,professionIcon:17+step,count:14+Math.max(0,step-1),countLabel:10+Math.max(0,step-1),pill:11+step,pillLine:14+step,horizontalPadding:16*scale,rowGap:6*scale} as const;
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
 return {width,height,inset,compact,radius:args.profile?JCARD_PROFILE_FACE_RADIUS:m.radius};
}
export function jcardProfilePortraitMetrics(cardWidth:number){
 const scale=cardWidth/profileReference.width;
 const width=profileReference.photoWidth*scale;
 const height=Math.round(profileReference.photoWidth*JCARD_PERSONAL_PORTRAIT_HEIGHT_RATIO)*scale;
 const overlap=height/4;
 return {width,height,overlap,inset:14*scale,radius:14*scale,cardWidth};
}
export type JCardProfilePortraitMetrics=ReturnType<typeof jcardProfilePortraitMetrics>;
/** Uploaded covers keep the original 5:2 crop. The profile uses a shorter viewport. */
export const JCARD_PROFILE_COVER_RATIO=5/2;
export function jcardProfileCoverGeometry(coverWidth:number,portrait:JCardProfilePortraitMetrics){
 const coverHeight=Math.round(Math.max(0,coverWidth)/JCARD_PROFILE_COVER_RATIO)*0.90;
 const frameTop=coverHeight-portrait.height/2;
 const bodyTop=frameTop+portrait.height;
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
 const textScale=side==="personal"?Math.min(2,scale):scale;
 const nameHeight=Math.ceil(lineHeight*textScale),subtitleHeight=Math.ceil(subtitleLine*textScale);
 const paddingTop=side==="personal"?(textScale>1.5?2:personal.rowGap):12,paddingBottom=2;
 const paddingLeft=side==="personal"?personal.horizontalPadding:edge;
 const paddingRight=side==="personal"?personal.horizontalPadding:gutter;
 const height=paddingTop+nameHeight+subtitleHeight+paddingBottom;
 return {paddingLeft,paddingRight,
  paddingTop,paddingBottom,nameHeight,subtitleHeight,subtitleSize,subtitleLine,lineHeight,width:Math.max(1,portrait.cardWidth-paddingLeft-paddingRight-2),
  minHeight:side==="personal"?height:Math.max(JOBEEN_CONTROL.touchTarget,Math.ceil(portrait.height-portrait.overlap),height)};
}
/** Fit the logo frame to the source instead of letterboxing the image inside the portrait. */
export function jcardBusinessLogoMetrics(portrait:JCardProfilePortraitMetrics,aspectRatio=1){
 const ratio=Number.isFinite(aspectRatio)&&aspectRatio>0?aspectRatio:1;
 const width=Math.min(portrait.width,portrait.height*ratio);
 const height=width/ratio;
 return {width,height,top:portrait.height-height/4,radius:Math.min(portrait.radius,width/2,height/2)};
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

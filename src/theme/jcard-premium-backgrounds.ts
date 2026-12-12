import {materialPigment} from "./jcard-material-finish.ts";
import {JCARD_FINISH_BACKGROUNDS} from "./jcard-finish-backgrounds.ts";
import {JCARD_CLASSIC_BACKGROUNDS,JCARD_NO_BACKGROUND} from "./jcard-classic-backgrounds.ts";
/** Jobin Premium JCard background catalog.
 * The approved original JCard is the default and remains unchanged.
 * Premium access must be validated server-side before a paid style is applied.
 */
export const JCARD_PREMIUM_BACKGROUNDS=[
 {id:"pearl-ripple",name:"Pearl Ripple",base:"#F3F1EC",ink:"#252525",line:"#B9B6B0",pattern:"ripple",shadow:.12},
 {id:"obsidian-silk",name:"Obsidian Silk",base:"#111215",ink:"#F4F1EA",line:"#777D86",pattern:"silk",shadow:.30},
 {id:"champagne-arc",name:"Champagne Arc",base:"#E9DFCB",ink:"#342D26",line:"#B39C73",pattern:"arc",shadow:.15},
 {id:"graphite-wave",name:"Graphite Wave",base:"#292B30",ink:"#F4F3EF",line:"#83878D",pattern:"wave",shadow:.27},
 {id:"ivory-contour",name:"Ivory Contour",base:"#F4EFE4",ink:"#34322D",line:"#A9A49A",pattern:"contour",shadow:.12},
 {id:"rose-quartz",name:"Rose Quartz",base:"#EEDFE1",ink:"#392E33",line:"#B99BA4",pattern:"fan",shadow:.13},
 {id:"emerald-satin",name:"Emerald Satin",base:"#143A32",ink:"#F5F3EB",line:"#71998C",pattern:"satin",shadow:.27},
 {id:"silver-fog",name:"Silver Fog",base:"#DEE1E2",ink:"#282D32",line:"#9AA4AA",pattern:"mist",shadow:.16},
 {id:"bronze-dune",name:"Bronze Dune",base:"#66503E",ink:"#FAF2E7",line:"#B08D6B",pattern:"dune",shadow:.25},
] as const;
/** Approved paper materials, independent of the original Royal Hive. */
export const JCARD_PAPER_BACKGROUNDS=[
 {id:"paper-light",name:"Paper Light",base:"#F5EEE5",ink:"#242321",line:"#C6BFB2",pattern:"paper",shadow:.12},
 {id:"paper-dark",name:"Paper Dark",base:"#403C38",ink:"#F5F1E9",line:"#746D65",pattern:"paper",shadow:.18},
 {id:"paper-linen",name:"Paper Linen",...materialPigment("paper-linen"),pattern:"paper",shadow:.14},
 {id:"paper-kraft",name:"Paper Kraft",...materialPigment("paper-kraft"),pattern:"paper",shadow:.16},
 {id:"paper-sand",name:"Paper Sand",base:"#C9B492",ink:"#27231D",line:"#9C896D",pattern:"paper",shadow:0.15},
 {id:"paper-slate",name:"Paper Slate",base:"#8C9699",ink:"#171C1E",line:"#657278",pattern:"paper",shadow:0.17},
] as const;
export const JCARD_PLASTIC_BACKGROUNDS=[
 {id:"plastic-frost-clear",name:"Frost Clear",...materialPigment("plastic-frost-clear"),pattern:"plastic-frost",shadow:0.14},
 {id:"plastic-gloss-white",name:"Gloss White",...materialPigment("plastic-gloss-white"),pattern:"plastic-gloss",shadow:0.12},
 {id:"plastic-smoke-black",name:"Smoke Black",...materialPigment("plastic-smoke-black"),pattern:"plastic-gloss",shadow:0.24},
 {id:"plastic-satin-blue",name:"Satin Blue",...materialPigment("plastic-satin-blue"),pattern:"plastic-satin",shadow:0.22},
 {id:"plastic-brushed-polymer",name:"Brushed Polymer",...materialPigment("plastic-brushed-polymer"),pattern:"plastic-brushed",shadow:0.22},
] as const;
export const JCARD_METAL_BACKGROUNDS=[
 {id:"metal-brushed-silver",name:"Brushed Silver",...materialPigment("metal-brushed-silver"),pattern:"metal-brushed",shadow:0.2},
 {id:"metal-graphite",name:"Graphite Metal",...materialPigment("metal-graphite"),pattern:"metal-brushed",shadow:0.28},
 {id:"metal-titanium-gold",name:"Titanium Gold",...materialPigment("metal-titanium-gold"),pattern:"metal-brushed",shadow:0.22},
 {id:"metal-black-satin",name:"Black Metal Satin",...materialPigment("metal-black-satin"),pattern:"metal-satin",shadow:0.3},
 {id:"metal-brushed-copper",name:"Brushed Copper",...materialPigment("metal-brushed-copper"),pattern:"metal-brushed",shadow:0.24},
 {id:"metal-rose-gold",name:"Rose Gold Metal",...materialPigment("metal-rose-gold"),pattern:"metal-brushed",shadow:0.22},
] as const;
const legacyMetal={id:"metal-gunmetal-edge",name:"Gunmetal Edge",...materialPigment("metal-gunmetal-edge"),pattern:"metal-edge",shadow:0.27} as const;
export const JCARD_CLASSIC_RELIEF={
 light:["rgba(255,255,255,0.18)","rgba(255,255,255,0)","rgba(0,0,0,0.07)"],
 dark:["rgba(255,255,255,0.12)","rgba(255,255,255,0)","rgba(0,0,0,0.15)"],
} as const;
export type JCardPremiumBackgroundId=typeof JCARD_PAPER_BACKGROUNDS[number]["id"]|typeof JCARD_PREMIUM_BACKGROUNDS[number]["id"]|typeof JCARD_CLASSIC_BACKGROUNDS[number]["id"]|typeof JCARD_NO_BACKGROUND["id"]|typeof JCARD_FINISH_BACKGROUNDS[number]["id"]|typeof JCARD_PLASTIC_BACKGROUNDS[number]["id"]|typeof JCARD_METAL_BACKGROUNDS[number]["id"]|typeof legacyMetal["id"];
export const JCARD_DEFAULT_BACKGROUND_ID="original" as const;
const backgrounds=[...JCARD_CLASSIC_BACKGROUNDS,...JCARD_PREMIUM_BACKGROUNDS,...JCARD_FINISH_BACKGROUNDS,...JCARD_PAPER_BACKGROUNDS,JCARD_NO_BACKGROUND,...JCARD_PLASTIC_BACKGROUNDS,...JCARD_METAL_BACKGROUNDS,legacyMetal];
const backgroundById=new Map<string,typeof backgrounds[number]>(backgrounds.map(item=>[item.id,item]));
export function getPremiumBackground(id:string){return backgroundById.get(id)??null;}

/** Neutral QR swatches shared by premium JCard previews. */
export const JCARD_PREMIUM_QR_COLORS = {paper:"#FFFFFF",ink:"#111111"} as const;

export const JCARD_PREMIUM_TRANSPARENT="transparent" as const;

/** Sculpted default navy JCard texture, shared by personal and business faces. */
export const JCARD_DEFAULT_RELIEF_COLORS = {
 c0: "#00072E",
 c1: "#020B36",
 c2: "#00051D",
 c3: "#23345D",
 c4: "#14224D",
 c5: "#000316",
 c6: "#00020F",
 c7: "#06123B",
 c8: "#27375D",
 c9: "#866C36",
 c10: "#E5C67E",
 c11: "#AD8649",
 c12: "#F0D79B",
 c13: "#34436B",
} as const;

/** Commercial classification only: the development gallery does not enforce entitlements. */
export const JCARD_FREE_IDS=["original","paper-light","paper-dark","paper-linen","paper-kraft","paper-sand","paper-slate"] as const;
/** New selections only: keep legacy definitions in getPremiumBackground so
 * previously saved own/public JCards and Wallet previews remain unchanged.
 * The current metal row excludes the saved-only Gunmetal Edge. */
export const JCARD_BACKGROUND_GROUPS=[
 {id:"paper",label:"Papel",access:"Gratis",items:[JCARD_NO_BACKGROUND,...JCARD_PAPER_BACKGROUNDS.filter(item=>item.id!=="paper-sand"&&item.id!=="paper-slate")]},
 {id:"plastic",label:"Plástico duro",access:"Plan intermedio",items:JCARD_PLASTIC_BACKGROUNDS},
 {id:"metal",label:"Metal",access:"Plan superior",items:JCARD_METAL_BACKGROUNDS},
] as const;
export function isPremiumBackground(id:JCardPremiumBackgroundId){return !JCARD_FREE_IDS.some(free=>free===id);}

/** Optical parameters shared by the prerenderer, the catalog and the live card. */
export const JCARD_MATERIAL_VERSION=1;
export const JCARD_MATERIAL_METRICS={radius:9,depth:3,bevel:1.5,relief:.7,portraitBevel:.8,portraitDepth:.7} as const;

type Pigment={base:string;ink:string;line:string};
type Optics={
 family:"paper"|"plastic"|"metal";
 sheen:number;roughness:number;grain:number;direction:number;seed:number;
};
type Material=Pigment & Optics;
export const jcardMaterialFinishes={
 "paper-linen":{family:"paper",base:"#E3D9C6",ink:"#342C25",line:"#A69277",sheen:.01,roughness:.9,grain:.18,direction:.65,seed:1},
 "paper-kraft":{family:"paper",base:"#C19C72",ink:"#130E08",line:"#8C6845",sheen:.01,roughness:1,grain:.24,direction:.18,seed:2},
 "plastic-frost-clear":{family:"plastic",base:"#B9CCCA",ink:"#162B2B",line:"#839C9A",sheen:.19,roughness:.79,grain:.12,direction:0,seed:3},
 "plastic-gloss-white":{family:"plastic",base:"#F5F5F7",ink:"#20232A",line:"#C4C6CE",sheen:.45,roughness:.16,grain:.012,direction:0,seed:4},
 "plastic-smoke-black":{family:"plastic",base:"#272D33",ink:"#F4F5F7",line:"#626B73",sheen:.39,roughness:.23,grain:.02,direction:0,seed:5},
 "plastic-satin-blue":{family:"plastic",base:"#385E88",ink:"#FFFFFF",line:"#7391B3",sheen:.21,roughness:.56,grain:.05,direction:.15,seed:6},
 "plastic-brushed-polymer":{family:"plastic",base:"#646F73",ink:"#FFFFFF",line:"#AAB5B8",sheen:.17,roughness:.65,grain:.13,direction:.75,seed:7},
 "metal-brushed-silver":{family:"metal",base:"#B8BDC2",ink:"#20252A",line:"#858E95",sheen:.40,roughness:.32,grain:.23,direction:1,seed:8},
 "metal-graphite":{family:"metal",base:"#4A4F55",ink:"#FFFFFF",line:"#8B9299",sheen:.26,roughness:.45,grain:.20,direction:.90,seed:9},
 "metal-titanium-gold":{family:"metal",base:"#BCA76B",ink:"#140E07",line:"#84703D",sheen:.48,roughness:.24,grain:.17,direction:.73,seed:10},
 "metal-black-satin":{family:"metal",base:"#222427",ink:"#F5F5F7",line:"#65686E",sheen:.24,roughness:.71,grain:.14,direction:.59,seed:11},
 "metal-gunmetal-edge":{family:"metal",base:"#626C76",ink:"#FFFFFF",line:"#9AA5B0",sheen:.34,roughness:.39,grain:.21,direction:.93,seed:12},
} as const satisfies Record<string,Material>;
export type JCardRenderedMaterial=keyof typeof jcardMaterialFinishes;
export function isRenderedMaterial(id:string):id is JCardRenderedMaterial{
 return Object.prototype.hasOwnProperty.call(jcardMaterialFinishes,id);
}
export function materialPigment(id:JCardRenderedMaterial):Pigment{
 const {base,ink,line}=jcardMaterialFinishes[id];
 return {base,ink,line};
}

const light="rgba(255,255,255,0.56)",softLight="rgba(255,255,255,0.30)",shade="rgba(0,0,0,0.48)";
const {relief}=JCARD_MATERIAL_METRICS;
const paperRelief={textShadowColor:"rgba(253,231,187,0.44)",textShadowOffset:{width:0,height:-relief},textShadowRadius:.36};
const plasticRelief={textShadowColor:shade,textShadowOffset:{width:.18,height:relief},textShadowRadius:.48};
const metalRelief={textShadowColor:light,textShadowOffset:{width:0,height:relief},textShadowRadius:.42};
export function cardMaterial(id:string){
 if(isRenderedMaterial(id))return jcardMaterialFinishes[id].family;
 return id==="original"||id==="paper-light"||id==="paper-dark"?"paper":undefined;
}
export function materialTextStyle(id:string){
 const kind=cardMaterial(id);
 return kind==="metal"?metalRelief:kind==="plastic"?plasticRelief:kind==="paper"?paperRelief:undefined;
}
export function materialOpticalEdges(id:string){
 const kind=cardMaterial(id);
 return {
  highlight:kind==="paper"?softLight:light,
  shade,
  backing:isRenderedMaterial(id)?jcardMaterialFinishes[id].line:undefined,
 };
}

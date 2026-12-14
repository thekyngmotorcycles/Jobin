/** Optical parameters shared by the prerenderer, the catalog and the live card. */
export const JCARD_MATERIAL_METRICS={radius:11,depth:3,bevel:1.5,portraitBevel:.8,portraitDepth:.7} as const;

export const JCARD_PROFILE_METAL_THICKNESS=4;
export const JCARD_PERFORATION_CLEAR="transparent";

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
 "metal-brushed-silver":{family:"metal",base:"#B1B9C1",ink:"#19232D",line:"#7D8994",sheen:.43,roughness:.29,grain:.17,direction:1,seed:8},
 "metal-graphite":{family:"metal",base:"#434950",ink:"#FFFFFF",line:"#78848F",sheen:.31,roughness:.42,grain:.16,direction:.92,seed:9},
 "metal-titanium-gold":{family:"metal",base:"#B8A166",ink:"#1B1208",line:"#867044",sheen:.43,roughness:.24,grain:.14,direction:.82,seed:10},
 "metal-black-satin":{family:"metal",base:"#212326",ink:"#F5F5F7",line:"#515861",sheen:.23,roughness:.68,grain:.14,direction:.79,seed:11},
 "metal-gunmetal-edge":{family:"metal",base:"#626C76",ink:"#FFFFFF",line:"#9AA5B0",sheen:.34,roughness:.39,grain:.21,direction:.93,seed:12},
 "metal-brushed-copper":{family:"metal",base:"#BC8A6B",ink:"#1B120C",line:"#8B573B",sheen:.40,roughness:.40,grain:.16,direction:.96,seed:13},
 "metal-rose-gold":{family:"metal",base:"#C69B99",ink:"#332020",line:"#95686B",sheen:.37,roughness:.32,grain:.13,direction:.87,seed:14},
} as const satisfies Record<string,Material>;
export type JCardRenderedMaterial=keyof typeof jcardMaterialFinishes;
export function materialSurfaceVersion(id:JCardRenderedMaterial){
 if(id==="metal-gunmetal-edge")return 2;
 return jcardMaterialFinishes[id].family==="metal"?6:1;
}
export function isRenderedMaterial(id:string):id is JCardRenderedMaterial{
 return Object.prototype.hasOwnProperty.call(jcardMaterialFinishes,id);
}
export function materialPigment(id:JCardRenderedMaterial):Pigment{
 const {base,ink,line}=jcardMaterialFinishes[id];
 return {base,ink,line};
}

const light="rgba(255,255,255,0.56)",softLight="rgba(255,255,255,0.30)",shade="rgba(0,0,0,0.48)";
export function cardMaterial(id:string){
 if(isRenderedMaterial(id))return jcardMaterialFinishes[id].family;
 return id==="original"||id==="paper-light"||id==="paper-dark"?"paper":undefined;
}
export type JCardInkRole="identity"|"primary"|"secondary"|"icon"|"mark";

/** Paper Light only: champagne face, narrow polished lip and warmer extruded side. */
export const PAPER_LIGHT_FOIL={face:"#795820",top:"#FFF2C5",side:"#B58B3C",bottom:"#503813",depth:1.05,upperOffset:-.52,sideOffset:.43,lowerOffset:.96,sideX:.16} as const;
const pressed={depth:.7,top:"rgba(24,17,12,0.74)",bottom:"rgba(255,249,235,0.58)",raised:false};
const graphiteEtch={depth:.9,top:"rgba(5,9,15,0.96)",bottom:"rgba(218,231,247,0.72)",raised:false};
const silverEtch={depth:.9,top:"rgba(10,16,23,0.82)",bottom:"rgba(255,255,255,0.91)",raised:false};
const goldEtch={depth:.9,top:"rgba(31,19,7,0.82)",bottom:"rgba(255,244,186,0.85)",raised:false};
const polymer={depth:1,top:"rgba(255,255,255,0.90)",bottom:"rgba(8,14,22,0.90)",raised:true};
const frost={...polymer,top:"rgba(250,255,255,0.75)",bottom:"rgba(29,51,54,0.71)"};
const foil={depth:.8,top:"rgba(248,249,246,0.95)",bottom:"rgba(46,39,31,0.75)",raised:true};
const warmFoil={...foil,top:"rgba(255,238,188,0.95)",bottom:"rgba(47,31,17,0.87)"};
export function materialInk(id:string,role:JCardInkRole){
 if(id==="paper-light")return role==="identity"?{depth:PAPER_LIGHT_FOIL.depth,top:PAPER_LIGHT_FOIL.top,bottom:PAPER_LIGHT_FOIL.bottom,raised:true}:pressed;
 switch(cardMaterial(id)){
  case "paper":return (role==="primary"||role==="identity")?(id==="paper-kraft"||id==="paper-dark"?warmFoil:foil):pressed;
  case "plastic":return id==="plastic-frost-clear"?frost:polymer;
  case "metal":
   if(id==="metal-brushed-copper"||id==="metal-rose-gold")return;
   return id==="metal-titanium-gold"?goldEtch:id==="metal-brushed-silver"?silverEtch:graphiteEtch;
 }
}
export function materialOpticalEdges(id:string){
 const kind=cardMaterial(id);
 if(kind==="metal"&&id!=="metal-gunmetal-edge"){
  const warm=id==="metal-titanium-gold"||id==="metal-brushed-copper"||id==="metal-rose-gold";
  return {highlight:warm?"rgba(255,232,216,0.64)":"rgba(224,235,248,0.59)",shade:"rgba(10,14,19,0.62)",
   backing:isRenderedMaterial(id)?jcardMaterialFinishes[id].line:undefined};
 }
 return {
  highlight:kind==="paper"?softLight:light,
  shade,
  backing:isRenderedMaterial(id)?jcardMaterialFinishes[id].line:undefined,
 };
}

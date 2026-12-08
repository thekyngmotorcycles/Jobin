import type {JCardEngraving,JCardEngravingSide} from "./jcard-engraving";
import {JCARD_BACKGROUND_GROUPS} from "./jcard-premium-backgrounds";

export const JCARD_OPTICAL_WIDTH=864;
export const JCARD_OPTICAL_HEIGHT=544;
const masks={
 b1:{technique:2,personal:require("../../assets/jcard/optics/b1-personal.png"),business:require("../../assets/jcard/optics/b1-business.png")},
 g:{technique:3,personal:require("../../assets/jcard/optics/g-personal.png"),business:require("../../assets/jcard/optics/g-personal.png")},
 e1:{technique:4,personal:require("../../assets/jcard/optics/e1-personal.png"),business:require("../../assets/jcard/optics/e1-business.png")},
} as const;
const metals=new Set<string>(JCARD_BACKGROUND_GROUPS.find(group=>group.id==="metal")?.items.map(item=>item.id));

export function opticalMask(id:string,engraving:JCardEngraving|undefined,side:JCardEngravingSide){
 if(!metals.has(id))return undefined;
 if(engraving!=="b1"&&engraving!=="g"&&engraving!=="e1")return undefined;
 return {asset:masks[engraving][side],technique:masks[engraving].technique};
}

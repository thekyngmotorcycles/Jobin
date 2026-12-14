import {createContext} from "react";
import type {SharedValue} from "react-native-reanimated";
import type {JCardEngravingSide} from "../theme/jcard-engraving";
import {profileHeroOffset} from "./profile-section-scroll.ts";

export type JCardOpticalViewport={scrollY?:SharedValue<number>;bottom:number};
export const JCardOpticalAngle=createContext<SharedValue<number>|null>(null);

export function jcardOpticalVisible(rotation:number,side:JCardEngravingSide,scroll:number,bottom:number,foreground:boolean){
 "worklet";
 return foreground&&scroll-profileHeroOffset(scroll)<bottom&&(side==="personal"?rotation<90:rotation>90);
}

/** Two-degree steps avoid redrawing for the subpixel tail of the existing spring. */
export function jcardOpticalYaw(angle:number){
 "worklet";
 const local=((angle+90)%180+180)%180-90;
 const degrees=Math.round(local/2)*2;
 return degrees===0?0:Math.max(-72,Math.min(72,degrees))*Math.PI/180;
}

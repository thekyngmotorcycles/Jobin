import {JOBEEN_CONTROL} from "./control-metrics.ts";
import {royalHiveTypography} from "./typography.ts";

/** Shared Videos destinations: logical dp, not device-specific physical pixels. */
export const VIDEO_NAVIGATION={icon:JOBEEN_CONTROL.secondaryIcon,touch:JOBEEN_CONTROL.touchTarget,margin:4,gap:4,indicator:2,chevron:12,headerMin:56} as const;
export function videoNavigationGeometry(width:number,fontScale=1,leftInset=0,rightInset=0){
 const {touch,margin,gap,headerMin}=VIDEO_NAVIGATION;
 const {type,lineHeight}=royalHiveTypography(width,true);
 const rowHeight=Math.max(headerMin,Math.ceil(lineHeight.segmented*Math.max(1,fontScale))+20);
 const railWidth=margin+touch+gap;
 return {rowHeight,railWidth,selectorWidth:Math.max(0,width-leftInset-rightInset-2*railWidth),railHeight:rowHeight+2*touch,center:margin+touch/2,centers:[rowHeight/2,rowHeight/2+touch,rowHeight/2+2*touch],fontSize:type.segmented,lineHeight:lineHeight.segmented} as const;
}

/** The temporary selector overlay never participates in catalogue layout. */
export function videoCatalogGeometry(width:number,fontScale=1,leftInset=0,rightInset=0){
 const nav=videoNavigationGeometry(width,fontScale,leftInset,rightInset);
 const padding=width<360?12:width<400?16:20;
 return {top:VIDEO_NAVIGATION.margin+nav.rowHeight,left:leftInset,right:rightInset,padding,gap:width<400?8:12} as const;
}

/** Reuse the bottom navigation's satin finish; the painted pill is inset from the 48 dp touch cells. */
export const VIDEO_FORMAT_BUBBLE={inset:2,radius:22,collapsedHeight:48,expandedHeight:144,duration:180} as const;

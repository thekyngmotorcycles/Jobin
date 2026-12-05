/** Shared option 2: satin surface, no paint outside the capsule. */
export const NAVIGATION_SATIN={rowHeight:52,sideMargin:10,bottomGap:8,iconPadding:2,radius:26,topInset:4} as const;
/** Home uses a fuller header without enlarging profile/visitor chrome. */
export const HOME_NAVIGATION_SATIN={paintHeight:44,inset:2,radius:22,icon:24,createIcon:26} as const;
export const NAVIGATION_SATIN_STOPS=[{offset:0,opacity:.96},{offset:.5,opacity:.88},{offset:1,opacity:.94}] as const;
export function bottomNavigationGeometry(bottomInset:number){
 const {rowHeight,sideMargin,bottomGap,iconPadding,radius}=NAVIGATION_SATIN;
 return {height:rowHeight+bottomGap+bottomInset,paintHeight:rowHeight,sideMargin,radius,bottom:bottomInset+bottomGap,paddingTop:iconPadding,paddingBottom:bottomInset+bottomGap+iconPadding};
}
export function sectionSatinGeometry(_trackMargin:number,_trackInset:number){
 return {left:0,right:0,top:0,bottom:0};
}

/** Profile accordion silhouette: follow the top capsule, then merge smoothly with the full-width sheet. */
export function sectionSatinPath(width:number,height:number,trackMargin:number,trackInset:number){
 const w=Math.max(1,width),h=Math.max(1,height),top=Math.max(0,trackInset-4);
 const shoulder=Math.min(w/3,Math.max(12,trackMargin+(h-2*trackInset)/2));
 const edge=h*.68;
 return `M 0 ${edge} C ${shoulder*.42} ${edge} ${shoulder*.40} ${top} ${shoulder} ${top} H ${w-shoulder} C ${w-shoulder*.40} ${top} ${w-shoulder*.42} ${edge} ${w} ${edge} V ${h} H 0 Z`;
}

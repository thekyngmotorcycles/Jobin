/** Shared option 2: satin surface, no paint outside the capsule. */
export const NAVIGATION_SATIN={rowHeight:52,sideMargin:10,bottomGap:8,iconPadding:2,radius:26,topInset:4} as const;
/** Home uses a fuller header without enlarging profile/visitor chrome. */
export const HOME_NAVIGATION_SATIN={paintHeight:44,inset:2,radius:22,icon:24,createIcon:26} as const;
export const NAVIGATION_SATIN_STOPS=[{offset:0,opacity:.96},{offset:.5,opacity:.88},{offset:1,opacity:.94}] as const;
export function bottomNavigationGeometry(bottomInset:number){
 const {rowHeight,sideMargin,bottomGap,iconPadding,radius}=NAVIGATION_SATIN;
 return {height:rowHeight+bottomGap+bottomInset,paintHeight:rowHeight,sideMargin,radius,bottom:bottomInset+bottomGap,paddingTop:iconPadding,paddingBottom:bottomInset+bottomGap+iconPadding};
}
export function sectionSatinGeometry(trackMargin:number,trackInset:number){
 return {left:0,right:0,top:Math.min(0,trackInset-trackMargin),bottom:0};
}
/** Exact offset of the painted capsule. The SVG uses the original measured row
 * coordinates, including the negative top when the lateral gap is wider. */
export function sectionSatinPath(width:number,height:number,trackMargin:number,trackInset:number){
 const w=Math.max(1,width),h=Math.max(1,height),margin=Math.max(0,trackMargin);
 const top=trackInset-margin;
 const innerRadius=Math.max(0,Math.min((w-2*margin)/2,(h-2*trackInset)/2));
 const radius=Math.min(w/2,innerRadius+margin),centerY=top+radius;
 return `M 0 ${centerY} A ${radius} ${radius} 0 0 1 ${radius} ${top} H ${w-radius} A ${radius} ${radius} 0 0 1 ${w} ${centerY} V ${h} H 0 Z`;
}

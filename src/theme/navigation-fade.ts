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
 return {left:Math.max(0,trackMargin-trackInset),right:Math.max(0,trackMargin-trackInset),top:0,bottom:0};
}

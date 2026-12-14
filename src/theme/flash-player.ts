/** Visible marks and independent touch areas; all sizes are logical dp. */
export const FLASH_PLAYER={avatar:36,action:24,audio:26,touch:48,railWidth:48,railMargin:8,infoMargin:12,progressHeight:48,seekHideMs:2200,countFont:11,countLine:14,railCells:6} as const;
export function flashPlayerGeometry(height:number,navClearance:number,top:number,infoHeight:number,fontScale=1){
 const m=FLASH_PLAYER,scale=Number.isFinite(fontScale)?Math.max(1,fontScale):1;
 // Keep the six targets equal. Only accessibility scaling increases their height.
 const railCellHeight=Math.max(m.touch,Math.ceil(m.action+1+m.countLine*scale+6));
 const railBottom=navClearance+8,railHeight=Math.min(railCellHeight*m.railCells,Math.max(0,height-top-railBottom));
 const railTop=Math.max(top,(top+height-railBottom-railHeight)/2);
 return {railTop,railHeight,railCellHeight,infoBottom:navClearance+4,progressBottom:navClearance+4+infoHeight} as const;
}
/** A status never reserves space or covers the right action rail or the lower identity block. */
export function flashStatusGeometry(height:number,navClearance:number,infoHeight:number,topInset:number,contextualHome=false,hasDisclosure=false){
 const preferredTop=topInset+(contextualHome?140:92)+(hasDisclosure?44:0);
 const bottom=navClearance+4+Math.max(0,infoHeight);
 const top=Math.min(preferredTop,Math.max(0,height-bottom));
 return {top,bottom,height:Math.max(0,height-top-bottom)} as const;
}

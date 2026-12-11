/** Visible marks and independent touch areas; all sizes are logical dp. */
export const FLASH_PLAYER={avatar:36,action:24,audio:26,touch:48,railWidth:48,railMargin:8,infoMargin:12,progressHeight:48,seekHideMs:2200} as const;
export function flashPlayerGeometry(height:number,navClearance:number,top:number,infoHeight:number){
 const m=FLASH_PLAYER,railBottom=navClearance+8,railHeight=Math.min(m.touch*6,Math.max(m.touch,height-top-railBottom));
 const railTop=Math.max(top,(top+height-railBottom-railHeight)/2);
 return {railTop,railHeight,infoBottom:navClearance+4,progressBottom:navClearance+4+infoHeight} as const;
}

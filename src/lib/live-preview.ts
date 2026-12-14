/** Local preview is never a publication authorization or a streaming transport. */
export type PreviewScope={owner:string;session:string};
export function canShowLivePreview(input:{
 focused:boolean;foreground:boolean;requested:boolean;cameraGranted:boolean;
 verified:PreviewScope|null;current:PreviewScope|null;
}):boolean{
 const {verified,current}=input;
 return input.focused&&input.foreground&&input.requested&&input.cameraGranted&&
  !!verified&&!!current&&!!verified.owner&&!!verified.session&&
  verified.owner===current.owner&&verified.session===current.session;
}

/** Keep the wide viewfinder visible while leaving room for one-handed controls. */
export function emitterPreviewHeight(width:number,height:number):number{
 return Math.round(Math.max(160,Math.min(520,Math.max(0,width)*1.15,Math.max(0,height)*0.52)));
}

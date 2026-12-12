/** Presentation-only fixtures; never use this flag to authorize private or real content. */
export function videoDemoAllowed(dev:boolean,platform:string,channel:string|null|undefined,webFlag:string|undefined):boolean{
 if(dev)return true;
 return platform==="web"?webFlag==="1":channel==="development";
}
export function demoWebFlag(environment:string|undefined,branch:string|undefined):"0"|"1"{
 if(environment!=="preview")return "0";
 return branch==="development"||branch==="test/web-device-viewer"||branch==="fix/video-demo-playback"||branch==="fix/video-catalog-layout"||branch==="sync/viewer-video-fix1"||branch==="sync/viewer-video-fix2"||branch==="fix/video-unified-search"||branch==="sync/viewer-video-fix3"||branch==="fix/flash-player-refinement"||branch==="sync/viewer-video-fix4"||branch==="fix/video-selector-opacity"||branch==="sync/viewer-video-selector-opacity"?"1":"0";
}
/** Ready, error, duration limit and loading remain distinct; a missing source is never a playing clip. */
export function demoPlaybackState(status:string,duration:number){
 if(status==="error")return "error";
 if(status==="readyToPlay")return Number.isFinite(duration)&&duration>180?"limit":"ready";
 return "loading";
}

import {spawnSync} from "node:child_process";
// Match video-demo-policy.ts. Never enable demos for a production export or unknown branch.
const branch=process.env.VERCEL_GIT_COMMIT_REF;
const flag=process.env.VERCEL_ENV==="preview"&&(branch==="development"||branch==="test/web-device-viewer"||branch==="fix/video-demo-playback"||branch==="fix/video-catalog-layout"||branch==="sync/viewer-video-fix1"||branch==="sync/viewer-video-fix2"||branch==="fix/video-unified-search"||branch==="sync/viewer-video-fix3"||branch==="fix/flash-player-refinement"||branch==="sync/viewer-video-fix4"||branch==="fix/video-selector-opacity"||branch==="sync/viewer-video-selector-opacity")?"1":"0";
const env={...process.env,EXPO_PUBLIC_JOBIN_VIDEO_DEMO:flag};
for(const [command,args] of [["npm",["run","export:web"]],["node",["scripts/stage-jcard-skia-web.mjs"]]]){
 const result=spawnSync(command,args,{stdio:"inherit",env});
 if(result.error||result.status!==0)process.exit(result.status??1);
}

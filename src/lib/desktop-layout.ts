/** Desktop uses web logical pixels only. Native geometry remains unchanged. */
export const DESKTOP_BREAKPOINTS={intermediate:768,desktop:1100,split:640} as const;
export type DesktopMode="mobile"|"intermediate"|"desktop";
export function desktopMode(platform:string,width:number):DesktopMode{
 if(platform!=="web"||!Number.isFinite(width)||width<DESKTOP_BREAKPOINTS.intermediate)return "mobile";
 return width<DESKTOP_BREAKPOINTS.desktop?"intermediate":"desktop";
}
export function desktopSplit(mode:DesktopMode,contentWidth:number){
 return mode==="desktop"&&Number.isFinite(contentWidth)&&contentWidth>=DESKTOP_BREAKPOINTS.split;
}
export function desktopDestination(path:string):"index"|"shop"|"videos"|"inbox"|"profile"|null{
 const p=path.replace(/^\/\(tabs\)/,"")||"/";
 if(p==="/"||p.startsWith("/post/"))return "index";
 if(p==="/shop"||p==="/jshop"||p.startsWith("/jshop/"))return "shop";
 if(["/videos","/streams","/academy"].includes(p)||p.startsWith("/stream/")||p.startsWith("/work-media/"))return "videos";
 if(p==="/inbox"||p==="/message"||p.startsWith("/message/")||p==="/message-requests")return "inbox";
 if(["/profile","/jcard","/panel","/panel-module","/jadmin","/identity-admin","/safety-review","/company","/professional","/certificates","/credential-review","/employer-links","/services","/my-network"].includes(p)||p.startsWith("/settings")||p.startsWith("/menu/")||p.startsWith("/jcard-"))return "profile";
 return null;
}

/** Presentation eligibility only; the protected Stack continues to own authorization.
 * Immersive, transactional, identity and authentication screens keep their focused surface. */
export function desktopNavigationEligible(phase:string,path:string,rootSegment?:string){
 if(phase!=="signed-in"||!rootSegment||rootSegment==="index")return false;
 const p=path.replace(/^\/\(tabs\)/,"")||"/";
 const focused=["/login","/account","/recover-account","/choose-username","/security-loading","/live","/stream","/story","/personal-avatar-editor","/verify-identity","/verify-phone","/change-password","/settings/cierre-cuenta","/jshop/location","/jshop/sale-location"];
 return !focused.some(route=>p===route||p.startsWith(route+"/"));
}

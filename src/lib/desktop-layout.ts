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
 if(p==="/profile"||p==="/jcard"||p==="/panel"||p==="/panel-module")return "profile";
 return null;
}

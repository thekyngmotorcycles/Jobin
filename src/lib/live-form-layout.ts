/** Presentation preferences only. Server work-context rules remain authoritative. */
type ProfessionOption={code:string};
type RegisteredProfession={profession_code:string;primary_profession:boolean};
export function suggestedLiveProfession(options:readonly ProfessionOption[],registered:readonly RegisteredProfession[]=[]):string{
 if(options.length===1)return options[0].code;
 const primary=registered.find(p=>p.primary_profession)?.profession_code;
 return primary&&options.some(p=>p.code===primary)?primary:"";
}
export function preferredLiveActivities(profession:string):readonly string[]{
 if(profession==="actor")return ["academy","film_set","interview"];
 if(["musico","cantante","dj"].includes(profession))return ["artist_performance","interview"];
 if(["guardia_de_seguridad","vigilador"].includes(profession))return ["security_outside","interview"];
 return ["work","interview"];
}
export function suggestedLiveActivity(profession:string):string{
 if(!profession||profession==="actor")return "";
 return preferredLiveActivities(profession)[0];
}
export function compactLivePreviewHeight(width:number,height:number):number{
 const w=Number.isFinite(width)?Math.max(0,width):320;
 const h=Number.isFinite(height)?Math.max(0,height):600;
 return Math.round(Math.max(128,Math.min(340,w*.76,h*.34)));
}

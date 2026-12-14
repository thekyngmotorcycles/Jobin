import type {MessageScope} from "./session-continuity";
type Storage={getItem(key:string):Promise<string|null>;setItem(key:string,value:string):Promise<void>};
export type OwnJCardFace="personal"|"business";
export function ownJCardFace(value:unknown):OwnJCardFace|null{
 return value==="personal"||value==="business"?value:null;
}
export function ownJCardFaceKey(owner:string){
 if(!/^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(owner)||owner.length!==36)throw Error("Cuenta inválida.");
 return "jobeen.jcard.last-face.v1."+owner;
}
/** Only the selected face is a preference. Nothing rendered on the card is stored. */
export function createOwnJCardFacePreference(storage:Storage,verify:(scope:MessageScope)=>Promise<void>){
 return {
  async read(scope:MessageScope):Promise<OwnJCardFace>{
   const key=ownJCardFaceKey(scope.owner);
   await verify(scope);
   let raw:string|null=null;
   try{raw=await storage.getItem(key);}catch{/* Fast fallback if device storage is unavailable. */}
   await verify(scope);
   const prefix=scope.session+"|";
   return raw?.startsWith(prefix)?ownJCardFace(raw.slice(prefix.length))??"personal":"personal";
  },
  async write(scope:MessageScope,face:OwnJCardFace):Promise<void>{
   if(!ownJCardFace(face))throw Error("Cara inválida.");
   const key=ownJCardFaceKey(scope.owner);
   await verify(scope);
   await storage.setItem(key,scope.session+"|"+face);
   await verify(scope);
  },
 };
}

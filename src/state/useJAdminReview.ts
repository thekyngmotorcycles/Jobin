import { Linking } from "react-native";
import { useAuthSessionKey } from "../components/AuthGate";
import { useProfessionalData, useScopedProfessionalAction } from "./useProfessionalData";

/** Keep review data out of the workspace cache. Link opening is not a decision. */
export function useJAdminReview<T>(load:()=>Promise<T>) {
 const auth = useAuthSessionKey();
 const resource = useProfessionalData(load,false,true);
 const scope = !resource.loading && !resource.error && resource.scope?.session===auth ? resource.scope : null;
 const action = useScopedProfessionalAction(resource.reload,scope);
 const preview = useScopedProfessionalAction(()=>{},scope);
 const busy = action.busy || preview.busy;
 const clear = ()=>{action.setNotice("");preview.setNotice("");};
 function open(link:()=>Promise<string>,show?:(url:string)=>void){
  if(busy)return;
  clear();
  void preview.run(async(_,check)=>{
   const url=await link();
   await check();
   if(show)show(url);
   else await Linking.openURL(url);
  },"Vista privada abierta.");
 }
 function decide(task:()=>Promise<unknown>,success:string){
  if(busy)return;
  clear();
  return action.run(task,success);
 }
 return {...resource,data:scope?resource.data:null,busy,open,decide,notice:action.notice||preview.notice,clear};
}

import {useEffect,useState,type ReactNode} from "react";
import {useIsFocused} from "@react-navigation/native";
import {loadLocalJQuoteWorkspace,localJQuoteEnabled} from "../lib/jquote-runtime";
import {useAuthSessionKey} from "./AuthGate";
import {PageState} from "./ui";

type LocalAccess=Awaited<ReturnType<typeof loadLocalJQuoteWorkspace>>;
export function JQuoteEntry({preview,children}:{preview:ReactNode;children:(workspace:LocalAccess["workspace"],access:LocalAccess)=>ReactNode}){
 const session=useAuthSessionKey(),focused=useIsFocused();
 const [access,setAccess]=useState<LocalAccess|null>(null);
 const [failure,setFailure]=useState<string|null>(null),[retry,setRetry]=useState(0);
 const current=access&&access.scope.session===session?access:null;
 useEffect(()=>{
  if(!localJQuoteEnabled||!focused||!session||current)return;
  let active=true;
  void loadLocalJQuoteWorkspace().then(result=>{
   if(!active)return;
   if(result.scope.session!==session){setFailure(session);return;}
   setAccess(result);setFailure(null);
  },()=>{if(active)setFailure(session);});
  return()=>{active=false;};
 },[focused,session,current,retry]);
 if(!localJQuoteEnabled)return preview;
 if(!focused)return null;
 if(!session||failure===session)return <PageState kind="error" message="No se pudo verificar la sesión de Presupuestos." actionLabel="Reintentar"
  onAction={()=>{setFailure(null);setRetry(n=>n+1);}}/>;
 return current?children(current.workspace,current):<PageState kind="loading"/>;
}

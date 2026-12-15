import {useEffect,useState,type ReactNode} from "react";
import {AppState,Platform} from "react-native";
import {useIsFocused} from "@react-navigation/native";
import {hostedJQuoteEnabled,loadHostedJQuoteWorkspace,loadLocalJQuoteWorkspace,localJQuoteEnabled} from "../lib/jquote-runtime";
import {useAuthSessionKey} from "./AuthGate";
import {PageState} from "./ui";

type LocalAccess=Awaited<ReturnType<typeof loadLocalJQuoteWorkspace>>;
type EntryProps={preview:ReactNode;children:(workspace:LocalAccess["workspace"],access:LocalAccess)=>ReactNode};

export function JQuoteEntry(props:EntryProps){
 const session=useAuthSessionKey(),focused=useIsFocused();
 if(localJQuoteEnabled)return <LocalEntry {...props}/>;
 if(!hostedJQuoteEnabled||!session||!focused)return props.preview;
 // Never reuse a prior grant when the route is reopened or the session changes.
 return <HostedEntry key={session} session={session} {...props}/>;
}

function HostedEntry({session,preview,children}:EntryProps&{session:string}){
 const [access,setAccess]=useState<LocalAccess|null>(null);
 useEffect(()=>{
  let foreground=false;
  let pending:AbortController|undefined;
  const update=(active:boolean)=>{
   if(active===foreground)return;
   foreground=active;
   pending?.abort();
   setAccess(null);
   if(!active)return;
   const check=new AbortController();
   pending=check;
   const timeout=setTimeout(()=>check.abort(),8000);
   void loadHostedJQuoteWorkspace(session,check.signal).then(result=>{
    if(!check.signal.aborted&&result?.scope.session===session)setAccess(result);
   }).finally(()=>clearTimeout(timeout));
   check.signal.addEventListener("abort",()=>clearTimeout(timeout),{once:true});
  };
  let remove:()=>void;
  if(Platform.OS==="web"&&typeof document!=="undefined"){
   const sync=()=>update(document.visibilityState==="visible"&&document.hasFocus());
   window.addEventListener("focus",sync);
   window.addEventListener("blur",sync);
   document.addEventListener("visibilitychange",sync);
   sync();
   remove=()=>{
    window.removeEventListener("focus",sync);
    window.removeEventListener("blur",sync);
    document.removeEventListener("visibilitychange",sync);
   };
  }else{
   const subscription=AppState.addEventListener("change",state=>update(state==="active"));
   update(AppState.currentState===null||AppState.currentState==="active");
   remove=()=>subscription.remove();
  }
  return()=>{remove();pending?.abort();};
 },[session]);
 return access?children(access.workspace,access):preview;
}

function LocalEntry({children}:EntryProps){
 const session=useAuthSessionKey(),focused=useIsFocused();
 const [access,setAccess]=useState<LocalAccess|null>(null);
 const [failure,setFailure]=useState<string|null>(null),[retry,setRetry]=useState(0);
 const current=access&&access.scope.session===session?access:null;
 useEffect(()=>{
  if(!focused||!session||current)return;
  let active=true;
  void loadLocalJQuoteWorkspace().then(result=>{
   if(!active)return;
   if(result.scope.session!==session){setFailure(session);return;}
   setAccess(result);setFailure(null);
  },()=>{if(active)setFailure(session);});
  return()=>{active=false;};
 },[focused,session,current,retry]);
 if(!focused)return null;
 if(!session||failure===session)return <PageState kind="error" message="No se pudo verificar la sesión de Presupuestos." actionLabel="Reintentar"
  onAction={()=>{setFailure(null);setRetry(n=>n+1);}}/>;
 return current?children(current.workspace,current):<PageState kind="loading"/>;
}

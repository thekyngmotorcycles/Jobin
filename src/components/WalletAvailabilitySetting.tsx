import {useFocusEffect} from "expo-router";
import {useCallback,useRef,useState} from "react";
import {Text,View} from "react-native";
import {ProfilePreferenceSwitch} from "./ProfilePreferenceSwitch";
import {captureMessageScope,type MessageScope} from "../lib/message-session";
import {loadWalletAvailabilityPreference,saveWalletAvailabilityPreference} from "../lib/saved-jcards";
import {useUi} from "./ui";
export function WalletAvailabilitySetting(){
 const {s}=useUi();
 const [value,setValue]=useState<boolean|null>(null),[busy,setBusy]=useState(false),[error,setError]=useState("");
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0),busyRef=useRef(false);
 useFocusEffect(useCallback(()=>{
  const generation=++revision.current;scopeRef.current=null;setValue(null);setError("");setBusy(false);busyRef.current=false;
  void (async()=>{try{const scope=await captureMessageScope();const current=await loadWalletAvailabilityPreference(scope.owner,scope);if(revision.current===generation){scopeRef.current=scope;setValue(current);}}catch{if(revision.current===generation)setError("No se pudo cargar la preferencia de disponibilidad.");}})();
  return()=>{revision.current++;scopeRef.current=null;};
 },[]));
 const save=async(next:boolean)=>{const scope=scopeRef.current,generation=revision.current;if(!scope||busyRef.current||value===null)return;busyRef.current=true;setBusy(true);setError("");
  try{await saveWalletAvailabilityPreference(next,scope.owner,scope);if(revision.current===generation&&scopeRef.current===scope)setValue(next);}
  catch{if(revision.current===generation)setError("No se pudo guardar. Vuelve a intentarlo.");}
  finally{if(revision.current===generation){busyRef.current=false;setBusy(false);}}
 };
 if(value===null&&!error)return null;
 return <View style={{padding:12,gap:6}}>
  {value!==null&&<><View style={{flexDirection:"row",alignItems:"center",gap:8,minHeight:48}}><Text style={[s.text,{flex:1}]}>Compartir disponibilidad en Mis JCards</Text><ProfilePreferenceSwitch accessibilityLabel="Compartir disponibilidad en Mis JCards" value={value} disabled={busy} onValueChange={next=>void save(next)}/></View><Text style={s.muted}>Quienes guarden tu JCard personal podrán ver tu estado laboral declarado. Puedes desactivarlo en cualquier momento.</Text></>}
  {!!error&&<Text accessibilityLiveRegion="polite" style={s.muted}>{error}</Text>}
 </View>;
}

import AsyncStorage from "@react-native-async-storage/async-storage";
import {useCallback,useEffect,useState} from "react";
import {assertMessageScope,type MessageScope} from "../lib/message-session";
import {createOwnJCardFacePreference,ownJCardFace,ownJCardFaceKey,type OwnJCardFace} from "../lib/own-jcard-face-preference";
import {serializePrivateWrite} from "../lib/private-write-queue";

const preference=createOwnJCardFacePreference(AsyncStorage,assertMessageScope);

export function useOwnJCardFace(scope:MessageScope|null|undefined,authSession:string|null,routeFace:unknown){
 const explicit=ownJCardFace(routeFace);
 const owner=scope?.owner;
 const session=scope?.session===authSession?scope?.session:undefined;
 const key=owner&&session?owner+":"+session+":"+(explicit??"auto"):null;
 const [selection,setSelection]=useState<{key:string;face:OwnJCardFace;provisional?:boolean}|null>(null);
 useEffect(()=>{
  if(!owner||!session||!key||explicit)return;
  let live=true;
  const origin={owner,session};
  // The deadline unblocks the screen without treating Personal as an explicit choice.
  const deadline=setTimeout(()=>{if(live)setSelection(current=>current?.key===key?current:{key,face:"personal",provisional:true});},350);
  void serializePrivateWrite(ownJCardFaceKey(owner),()=>preference.read(origin)).then(face=>{
   if(live)setSelection(current=>current?.key===key&&!current.provisional?current:{key,face});
  }).catch(()=>{if(live)setSelection(current=>current?.key===key?current:{key,face:"personal"});});
  return()=>{live=false;clearTimeout(deadline);};
 },[key,owner,session,explicit]);
 const select=useCallback((face:OwnJCardFace)=>{
  if(!owner||!session||!key)return;
  const origin={owner,session};
  setSelection({key,face});
  void serializePrivateWrite(ownJCardFaceKey(owner),()=>preference.write(origin,face)).catch(()=>{});
 },[key,owner,session]);
 const matching=key&&selection?.key===key?selection:null;
 return {face:matching?.face??explicit??"personal",select,ready:!!(matching||explicit)};
}

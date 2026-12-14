import {useCallback,useRef,useState} from "react";
import {Pressable,Text,View} from "react-native";
import {useFocusEffect} from "expo-router";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {requireSupabase} from "../lib/supabase";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {BusinessReviewSummary} from "./BusinessReviewSummary";

type Review={id:string;rating:number;comment:string|null;created_at:string};
const pageSize=20;

/** Reviews remain available in About even when their summary is hidden on the card. */
export function ProfileBusinessReviews({target,scope,rating,count}:{target:string;scope:MessageScope;rating:number|null;count:number}){
 const {theme}=useTheme(),colors=jobeenTokens(theme);
 const {type,lineHeight}=useRoyalHiveTypography();
 const [expanded,setExpanded]=useState(false);
 const [rows,setRows]=useState<Review[]>([]);
 const [busy,setBusy]=useState(false);
 const [more,setMore]=useState(true);
 const [error,setError]=useState("");
 const generation=useRef(0),loading=useRef(false);
 useFocusEffect(useCallback(()=>{
  return()=>{generation.current++;loading.current=false;setExpanded(false);setRows([]);setMore(true);setBusy(false);setError("");};
 },[]));
 async function load(offset:number){
  if(loading.current)return;
  const revision=++generation.current;
  loading.current=true;setBusy(true);setError("");
  try{
   const origin=await captureMessageScope(scope),db=requireSupabase();
   if(origin.owner!==target){
    const permission=await db.from("jobeen_public_business_cards" as never).select("owner_id").eq("owner_id",target).maybeSingle();
    if(permission.error||!permission.data)throw Error("Reseñas no disponibles.");
    await assertMessageScope(origin);
   }
   if(revision!==generation.current)return;
   const {data,error}=await db.from("jcard_business_reviews" as never).select("id,rating,comment,created_at")
    .eq("business_owner_id",target).in("status",["published","under_dispute"])
    .order("created_at",{ascending:false}).order("id",{ascending:false}).range(offset,offset+pageSize);
   if(error)throw error;
   await assertMessageScope(origin);
   if(revision!==generation.current)return;
   const page=(data??[]) as Review[];
   setRows(previous=>offset?[...previous,...page.slice(0,pageSize)]:page.slice(0,pageSize));
   setMore(page.length>pageSize);
  }catch{
   if(revision===generation.current){setRows([]);setMore(true);setError("No se pudieron cargar las reseñas.");}
  }finally{
   if(revision===generation.current){loading.current=false;setBusy(false);}
  }
 }
 return <View style={{gap:8}}>
  <Text accessibilityRole="header" style={{color:colors.ink,fontSize:type.sectionTitle,lineHeight:lineHeight.sectionTitle,fontWeight:"700"}}>Reseñas</Text>
  <BusinessReviewSummary rating={rating} reviewCount={count} ink={colors.ink} muted={colors.ink2}/>
  <Pressable accessibilityRole="button" accessibilityState={{expanded}} onPress={()=>{
   if(expanded){generation.current++;loading.current=false;setExpanded(false);setRows([]);setMore(true);setBusy(false);setError("");return;}
   setExpanded(true);void load(0);
  }} style={{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"}}>
   <Text style={{color:colors.ink,fontSize:type.body,fontWeight:"600"}}>{expanded?"Ocultar reseñas":"Ver reseñas"}</Text>
  </Pressable>
  {expanded&&<>
   {rows.map(row=><View key={row.id} style={{gap:4,borderTopWidth:1,borderTopColor:colors.line,paddingTop:8}}>
    <Text accessibilityLabel={row.rating+" de 5 estrellas"} style={{color:colors.ink,fontWeight:"700"}}>{"★".repeat(row.rating)}{"☆".repeat(5-row.rating)}</Text>
    {!!row.comment?.trim()&&<Text style={{color:colors.ink,fontSize:type.body,lineHeight:lineHeight.body}}>{row.comment}</Text>}
    <Text style={{color:colors.ink2,fontSize:type.micro}}>{new Date(row.created_at).toLocaleDateString()}</Text>
   </View>)}
   {busy&&<Text accessibilityLiveRegion="polite" style={{color:colors.ink2}}>Cargando reseñas…</Text>}
   {!busy&&error&&<Text accessibilityLiveRegion="polite" style={{color:colors.ink2}}>{error}</Text>}
   {!busy&&!error&&!rows.length&&<Text style={{color:colors.ink2}}>Sin reseñas publicadas</Text>}
   {!busy&&(error||(more&&rows.length>0))&&<Pressable accessibilityRole="button" onPress={()=>void load(rows.length)} style={{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center"}}>
    <Text style={{color:colors.ink,fontWeight:"700"}}>{error?"Reintentar":"Ver más reseñas"}</Text>
   </Pressable>}
  </>}
 </View>;
}

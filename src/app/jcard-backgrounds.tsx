import {useCallback,useRef,useState} from "react";
import {Stack,useFocusEffect} from "expo-router";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {readJCardAppearance,saveJCardAppearance,type AppearanceSide} from "../lib/jcard-appearance";
import type {AppearanceSelection} from "../lib/jcard-appearance-editor";
import {JCardAppearanceEditor,JCardAppearanceHeader} from "../components/JCardAppearanceEditor";
import {JCardPremiumSample} from "../components/JCardPremiumSample";
import {loadWorkspace,loadCatalog} from "../lib/professional-api";
import {loadCloudHistory,readCloudBusiness,readBusinessRating} from "../lib/jcard-cloud";
import {identityVerified} from "../lib/identity-status";
import {EMPTY_BUSINESS_CARD} from "../lib/business-card-cache";
import {readJCardVisibility,type JCardVisibility} from "../lib/jcard-visibility";
import {employmentMonths} from "../lib/employment";
import type {CardData} from "../lib/jcard";

type FaceDraft={
 side:AppearanceSide;
 card:CardData;
 scope:MessageScope;
 visibility:JCardVisibility;
 selection:AppearanceSelection;
 saved:AppearanceSelection;
};
const defaultSelection:AppearanceSelection={id:"original",engraving:"none"};

export default function JCardBackgroundGallery({side:initialSide="personal"}:{side?:AppearanceSide}){
 const [side,setSide]=useState(initialSide);
 const [loaded,setLoaded]=useState<FaceDraft|null>(null);
 const preview=loaded?.side===side?loaded:null;
 const [saving,setSaving]=useState(false),[error,setError]=useState(""),[retry,setRetry]=useState(0);
 const [notice,setNotice]=useState<{title:string;description:string;tone:"success"|"warning"}|null>(null);
 const scopeRef=useRef<MessageScope|null>(null),writing=useRef(false);
 const drafts=useRef<Partial<Record<AppearanceSide,FaceDraft>>>({});
 useFocusEffect(useCallback(()=>()=>{drafts.current={};},[]));
 useFocusEffect(useCallback(()=>{
  let active=true;
  scopeRef.current=null;
  setLoaded(null);
  setError("");setNotice(null);
  void(async()=>{try{
   const scope=await captureMessageScope();
   if(!active)return;
   const cached=drafts.current[side];
   if(cached?.scope.owner===scope.owner&&cached.scope.session===scope.session){
    scopeRef.current=cached.scope;
    setLoaded(cached);
    return;
   }
   for(const key of ["personal","business"] as const){
    const origin=drafts.current[key]?.scope;
    if(origin&&(origin.owner!==scope.owner||origin.session!==scope.session))delete drafts.current[key];
   }
   const [value,workspace,visibility,verified,business,rating,history,catalog]=await Promise.all([
    readJCardAppearance(scope.owner,side,scope),loadWorkspace(scope),readJCardVisibility(scope.owner,scope),identityVerified(scope.owner),
    side==="business"?readCloudBusiness(scope.owner,scope):Promise.resolve(null),
    side==="business"?readBusinessRating(scope.owner):Promise.resolve({rating:null,count:0}),
    side==="personal"?loadCloudHistory(scope.owner,scope,false).catch(()=>null):Promise.resolve(null),
    side==="personal"?loadCatalog().catch(()=>null):Promise.resolve(null)
   ]);
   await assertMessageScope(scope);
   if(!active)return;
   if(!workspace||workspace.card.id!==scope.owner)throw Error("No se pudo verificar la JCard.");
   const normalize=(v:string)=>v.toLocaleLowerCase("es").normalize("NFD").replace(/[\u0300-\u036f]/g,"").replace(/[^a-z0-9]/g,"");
   const professionKey=(v:string)=>workspace.professions.find(p=>p.profession_code===v||normalize(p.label)===normalize(v))?.profession_code??catalog?.professions.find(p=>p.code===v||normalize(p.label)===normalize(v))?.code??normalize(v);
   const primary=workspace.professions.find(p=>p.primary_profession)?.profession_code??professionKey(workspace.card.role);
   const months=history?employmentMonths(history.rows.filter(row=>(row.professions?.length?row.professions:[row.role]).some(v=>professionKey(v)===primary))):undefined;
   const card:CardData={...workspace.card,identityVerified:verified,rating:null,reviewCount:0,primaryExperienceMonths:months,years:months===undefined?workspace.card.years:Math.floor(months/12),business:{...EMPTY_BUSINESS_CARD,...business,rating:rating.rating,reviewCount:rating.count}};
   const draft={side,card,scope,visibility,selection:value,saved:value};
   drafts.current[side]=draft;
   scopeRef.current=scope;
   setLoaded(draft);
  }catch{if(active)setError("No se pudo cargar tu JCard. Inténtalo nuevamente.");}})();
  return()=>{active=false;scopeRef.current=null;setLoaded(null);};
 },[side,retry]));
 const select=(selection:AppearanceSelection)=>{
  if(!preview||scopeRef.current!==preview.scope||writing.current)return;
  const draft={...preview,selection};
  drafts.current[side]=draft;
  setLoaded(draft);
 };
 const apply=async()=>{
  const scope=scopeRef.current;
  if(!scope||writing.current||preview?.scope!==scope)return;
  writing.current=true;
  setSaving(true);
  const {id,engraving:chosenEngraving}=preview.selection;
  try{
   await saveJCardAppearance(scope.owner,id,side,scope,chosenEngraving);
   await assertMessageScope(scope);
   if(scopeRef.current===scope){
    const draft={...preview,saved:preview.selection};
    drafts.current[side]=draft;
    setLoaded(draft);
    setNotice({title:"JCard actualizada",description:"La apariencia se guardó y estará visible en tu perfil.",tone:"success"});
   }
  }catch(e){if(scopeRef.current===scope)setNotice({title:"No se pudo guardar",description:e instanceof Error?e.message:"Inténtalo de nuevo.",tone:"warning"});}
  finally{writing.current=false;setSaving(false);}
 };
 const changeSide=(next:AppearanceSide)=>{if(!writing.current)setSide(next);};
 return <>
  <Stack.Screen options={{header:({navigation,back})=><JCardAppearanceHeader side={side} onSelect={changeSide} onBack={back?()=>navigation.goBack():undefined}/>}}/>
  <JCardAppearanceEditor side={side}
  selection={preview?.selection??defaultSelection} saved={preview?.saved??defaultSelection}
  preview={preview&&<JCardPremiumSample id={preview.selection.id} side={side} engraving={preview.selection.engraving}
   card={preview.card} scope={preview.scope} visibility={preview.visibility}/>}
  ready={!!preview} saving={saving} error={error}
  onSelect={select} onApply={()=>void apply()} onRetry={()=>setRetry(value=>value+1)}/>
  {notice&&preview&&<JobeenNoticeDialog visible {...notice} singleAction onConfirm={()=>setNotice(null)} onCancel={()=>setNotice(null)}/>}
 </>;
}

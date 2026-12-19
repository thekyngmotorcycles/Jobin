import {useEffect,useState} from "react";
import {Text,View} from "react-native";
import {JQuoteEntry} from "./JQuoteEntry";
import {QuoteVersionHistory} from "./QuoteVersionHistory";
import {SettingsMenuRow} from "./SettingsMenuRow";
import {BottomSheet} from "./social-ui";
import {Button,PageState,useUi} from "./ui";
import {isChatQuoteCase,loadChatQuotePage} from "../lib/chat-quote-access";
import type {MessageScope} from "../lib/message-session";
import {requestKind,REQUEST_STATUS} from "../lib/quote-request-ui";
import type {CaseSummary,ServiceCase,ServiceCasePage,ServiceCaseRepository} from "../lib/service-case";
import type {QuoteVersionHistoryRepository} from "../lib/quote-version";

export function ConversationQuotes({scope,peer,onClose}:{scope:MessageScope;peer:string;onClose:()=>void}){
 return <BottomSheet visible title="Presupuestos con este contacto" onClose={onClose}>
  <JQuoteEntry preview={<PageState kind="info" message="Aquí aparecen los presupuestos cuando JQuote está disponible para tu cuenta."/>}>
   {(workspace,access)=>access.scope.owner===scope.owner&&access.scope.session===scope.session
    ?<ContactQuotes key={scope.session+":"+peer} peer={peer} owner={scope.owner} {...workspace.requests}/>
    :null}
  </JQuoteEntry>
 </BottomSheet>;
}

function ContactQuotes({repository,quoteHistory,peer,owner}:{repository:ServiceCaseRepository;quoteHistory:QuoteVersionHistoryRepository;peer:string;owner:string}){
 const {s}=useUi();
 const [cursor,setCursor]=useState<string|null>(null),[attempt,retry]=useState(0);
 const [result,setResult]=useState<{repository:ServiceCaseRepository;page:ServiceCasePage|null;failed:boolean}|null>(null);
 const [selected,select]=useState<CaseSummary|null>(null);
 const [verified,setVerified]=useState<{repository:ServiceCaseRepository;id:string;value:ServiceCase|null;failed:boolean}|null>(null);
 useEffect(()=>{
  let active=true;setResult(null);
  void loadChatQuotePage(repository,peer,cursor).then(page=>{if(active)setResult({repository,page,failed:false});},
   ()=>{if(active)setResult({repository,page:null,failed:true});});
  return ()=>{active=false;};
 },[repository,peer,cursor,attempt]);
 useEffect(()=>{
  let active=true;setVerified(null);
  if(selected)void repository.read(selected.id).then(value=>{
   if(active)setVerified({repository,id:selected.id,value:isChatQuoteCase(value,selected,owner,peer)?value:null,failed:false});
  },()=>{if(active)setVerified({repository,id:selected.id,value:null,failed:true});});
  return ()=>{active=false;};
 },[repository,selected,owner,peer]);
 if(selected){
  const current=verified?.repository===repository&&verified.id===selected.id?verified:null;
  return <View style={{gap:8}}>
   <Button title="Volver a expedientes" secondary onPress={()=>{setVerified(null);select(null);}}/>
   <Text style={s.h3}>{requestKind(selected.kind)?.title??"Solicitud"}</Text>
   {!current?<PageState kind="loading"/>:current.failed?<PageState kind="error" message="No se pudo verificar el expediente."
    actionLabel="Reintentar" onAction={()=>{setVerified(null);select({...selected});}}/>:!current.value
    ?<PageState kind="info" message="Expediente no disponible."/>
    :<QuoteVersionHistory repository={quoteHistory} caseId={current.value.id}/>}
  </View>;
 }
 const current=result?.repository===repository?result:null,page=current?.page;
 return <View style={{gap:8}}>
  <Text style={s.muted}>Expedientes de JQuote entre tú y este contacto.</Text>
  {!current?<PageState kind="loading"/>:current.failed?<PageState kind="error" message="No se pudieron consultar los expedientes."
   actionLabel="Reintentar" onAction={()=>{setResult(null);retry(n=>n+1);}}/>:page&&<>
   {page.items.map(row=><SettingsMenuRow key={row.id} title={requestKind(row.kind)?.title??"Solicitud"}
    value={(row.role==="requester"?"Solicitud enviada":"Solicitud recibida")+" · "+REQUEST_STATUS[row.status]}
    description={"Creada el "+row.createdAt.slice(0,10)} icon="document-text-outline"
    onPress={()=>{setVerified(null);select(row);}}/>)}
   {!page.items.length&&<PageState kind="info" message={page.nextCursor?"No hay expedientes de este contacto en esta página.":"No hay más expedientes con este contacto."}/>}
   {page.nextCursor&&<Button title="Siguiente página" secondary onPress={()=>{setResult(null);setCursor(page.nextCursor);}}/>}
   {cursor&&<Button title="Volver a la primera página" secondary onPress={()=>{setResult(null);setCursor(null);}}/>}
  </>}
 </View>;
}

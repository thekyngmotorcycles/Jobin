import {Redirect,Stack,router,useLocalSearchParams} from "expo-router";
import {Ionicons} from "@expo/vector-icons";
import {useCallback,useState} from "react";
import {useIsFocused} from "@react-navigation/native";
import {Platform,Text,View} from "react-native";
import {Button,Chips,Notice,PageFrame,PageState,useUi} from "../components/ui";
import {MyWorkMedia} from "../components/MyWorkMedia";
import {JobeenNoticeDialog} from "../components/JobeenNoticeDialog";
import {ProfileSegmentedSelector} from "../components/ProfileSegmentedSelector";
import {SettingsMenuRow} from "../components/SettingsMenuRow";
import {JQuotePrivateDrafts} from "../components/JQuotePrivateDrafts";
import {JQuoteEntry} from "../components/JQuoteEntry";
import {QuoteRequestsWorkspace} from "../components/QuoteRequestsWorkspace";
import {ManualQuoteEditor} from "../components/ManualQuoteEditor";
import {SmartQuoteWorkspace} from "../components/SmartQuoteWorkspace";
import {JAssistPanel} from "../components/JAssistPanel";
import {JTeamWorkspace} from "../components/JTeamWorkspace";
import {JClientsWorkspace} from "../components/JClientsWorkspace";
import {DesktopPanelFrame} from "../components/DesktopShell";
import {DesktopPanelSidebar} from "../components/DesktopPanelSidebar";
import {MoneyWorkspace} from "../components/MoneyWorkspace";
import {isMoneyModule,moneyAccount} from "../lib/money-workspace";
import {AdaptiveCatalog} from "../components/AdaptiveCatalog";
import {QUOTE_MENU,quoteDestination,type QuoteDestinationId} from "../lib/quote-navigation";
import {MediaEditorSurface} from "../components/MediaEditorSurface";
import {loadWorkspace} from "../lib/professional-api";
import {loadMyMedia} from "../lib/safety-api";
import {highlightSourceId,ownedEndedLive} from "../lib/highlight-source";
import {panelAccess,allowedPanelModule,panelPreview,PANEL_PERIODS,PANEL_PERIOD_LABELS,panelPostsInPeriod,panelPostTotals,type PanelPeriod} from "../lib/panel-workspace";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {loadAllProfilePosts,deleteHomePost} from "../lib/social-content";
import {useProfessionalData,useScopedProfessionalAction} from "../state/useProfessionalData";

async function loadOwnedPosts(requireEngagement=false){
 const scope=await captureMessageScope();
 const posts=await loadAllProfilePosts(scope.owner,scope.owner,scope,requireEngagement);
 await assertMessageScope(scope);
 if(posts.some(post=>post.authorId!==scope.owner))throw Error("No se pudo verificar la titularidad de las publicaciones.");
 return posts;
}
const loadOwnedStatistics=()=>loadOwnedPosts(true);
const loadOwnedContent=()=>loadOwnedPosts();
function PostManager({statistics,owner,session}:{statistics:boolean;owner:string;session:string}){
 const {s}=useUi();
 const [period,setPeriod]=useState<PanelPeriod>("all");
 const [visible,setVisible]=useState(20);
 const [deletePostId,setDeletePostId]=useState<string|null>(null);
 const resource=useProfessionalData(statistics?loadOwnedStatistics:loadOwnedContent,false,true);
 const action=useScopedProfessionalAction(resource.reload,resource.scope);
 if(resource.loading&&!resource.data)return <PageState kind="loading"/>;
 if(resource.error)return <PageState kind="error" message={resource.error} actionLabel="Reintentar" onAction={resource.reload}/>;
 if(!resource.data||resource.scope?.owner!==owner||resource.scope.session!==session)return <PageState kind="info" message="No se pudo verificar el contenido de tu cuenta." actionLabel="Reintentar" onAction={resource.reload}/>;
 const posts=resource.data;
 const pendingDelete=posts.find(post=>post.id===deletePostId&&post.authorId===owner);
 function confirmDelete(){
  if(!pendingDelete||action.busy)return;
  const id=pendingDelete.id;
  setDeletePostId(null);
  void action.run(async(scope,check)=>{
   await check();
   if(scope.owner!==owner||scope.session!==session)throw Error("La sesión cambió.");
   await deleteHomePost(id,scope);
  },"Publicación eliminada.");
 }
 if(statistics){
  const selected=panelPostsInPeriod(posts,period,Date.now()),total=panelPostTotals(selected);
  return <View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>Publicaciones</Text>
   <Chips values={PANEL_PERIODS} value={period} onChange={setPeriod} label="Fecha de publicación" getLabel={value=>PANEL_PERIOD_LABELS[value]}/>
   {([["Publicadas",total.posts],["Me gusta",total.likes],["Comentarios",total.comments],["Compartidos",total.shares]] as const).map(([label,value])=><View key={label} style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}><Text style={s.text}>{label}</Text><Text style={s.h3}>{value}</Text></View>)}
   <Text style={s.muted}>Interacciones acumuladas de las publicaciones creadas en el período seleccionado. La audiencia de Lives y los ingresos aún no están disponibles.</Text>
   <Button secondary title="Actualizar" onPress={resource.reload}/>
  </View>;
 }
 return <>
  {!!action.notice&&<Notice text={action.notice} onClose={()=>action.setNotice("")}/>}
  <View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>Publicaciones</Text>
   {!posts.length?<PageState kind="empty" message="Todavía no tienes publicaciones."/>:posts.slice(0,visible).map(post=><View key={post.id} style={{gap:8,paddingVertical:8}}>
    <Text style={s.text} numberOfLines={3}>{post.body.trim()||({text:"Publicación",photos:"Fotos",video:"Video",live:"Live"}[post.kind])}</Text>
    <Text style={s.muted}>{new Date(post.createdAt).toLocaleDateString()}</Text>
    <View style={s.row}>
     <Button secondary title="Ver" onPress={()=>router.push({pathname:"/post/[id]",params:{id:post.id}})}/>
     <Button variant="danger" title="Eliminar" disabled={action.busy||post.authorId!==owner} onPress={()=>setDeletePostId(post.id)}/>
    </View>
   </View>)}
   {posts.length>visible&&<Button secondary title="Ver más" onPress={()=>setVisible(n=>n+20)}/>}
  </View>
  {pendingDelete&&<JobeenNoticeDialog visible tone="danger" title="Eliminar publicación"
   description="¿Eliminar esta publicación de tu perfil y de Casa? Esta acción no se puede deshacer."
   confirmLabel="Eliminar publicación" onConfirm={confirmDelete} onCancel={()=>setDeletePostId(null)}/>}
 </>;
}
const contentKinds=[
 {id:"posts",label:"Publicaciones"},
 {id:"video",label:"Videos y Flashes"},
 {id:"live",label:"Lives"},
] as const;
function ContentManager({statistics,owner,session}:{statistics:boolean;owner:string;session:string}){
 const [kind,setKind]=useState<(typeof contentKinds)[number]["id"]>("posts");
 if(statistics)return <PostManager statistics owner={owner} session={session}/>;
 return <>
  <ProfileSegmentedSelector options={contentKinds} value={kind} onSelect={setKind} label="Tipo de contenido" testID="panel-content-kind"/>
  {kind==="posts"?<PostManager statistics={false} owner={owner} session={session}/>:<MyWorkMedia key={kind} kind={kind} managementScope={{owner,session}}/>}
 </>;
}
function HighlightsEditorEntry({sourceTitle}:{sourceTitle?:string}={}){
 const {s}=useUi();const [open,setOpen]=useState(!!sourceTitle);
 return <View style={{gap:16}}>
  <View style={s.panel}>
   <Text accessibilityRole="header" style={s.h3}>{sourceTitle??"Highlights"}</Text>
   {!!sourceTitle&&<Text style={s.tag}>Finalizada</Text>}
   <Text style={s.muted}>En preparación. Los candidatos privados estarán disponibles al integrar la generación de clips.</Text>
   <Button secondary title={open?"Cerrar editor":"Ver editor de Highlights"} onPress={()=>setOpen(value=>!value)}/>
  </View>
  {open&&<MediaEditorSurface mode="highlight"/>}
  <Text style={s.muted}>Clips de hasta tres minutos. Los candidatos automáticos no guardados caducarán a los siete días. No se archivarán Lives completos.</Text>
 </View>;
}
function LiveHighlightsSource({live,scope}:{live:unknown;scope:MessageScope}){
 const focused=useIsFocused();
 if(!focused)return null;
 if(!highlightSourceId(live))return <PageState kind="info" message="Esta transmisión no está disponible." />;
 return <VerifiedLiveHighlights key={scope.owner+":"+scope.session+":"+live} live={live} scope={scope}/>;
}
function VerifiedLiveHighlights({live,scope}:{live:string;scope:MessageScope}){
 const {owner,session}=scope;
 const loader=useCallback(async()=>{
  const expected={owner,session};
  const rows=await loadMyMedia(expected);
  await assertMessageScope(expected);
  return ownedEndedLive(rows,live,owner);
 },[owner,session,live]);
 const resource=useProfessionalData(loader,false,true);
 if(resource.loading)return <PageState kind="loading" message="Comprobando transmisión…"/>;
 if(resource.error)return <PageState kind="error" message={resource.error} actionLabel="Reintentar" onAction={resource.reload}/>;
 if(resource.scope?.owner!==owner||resource.scope?.session!==session||!resource.data)return <PageState kind="info" message="Esta transmisión no está disponible." actionLabel="Volver a Highlights" onAction={()=>router.replace({pathname:"/panel-module",params:{module:"highlights"}})}/>;
 return <HighlightsEditorEntry sourceTitle={resource.data.title}/>;
}
function QuoteWorkspace({destination,professionCodes,scope}:{destination:unknown;professionCodes:readonly string[];scope:MessageScope}){
 const {s,colors}=useUi();
 const selected=quoteDestination(destination);
 function open(id:QuoteDestinationId){
  router.push({pathname:"/panel-module",params:{module:"quotes",quote:id}});
 }
 if(destination!==undefined){
  if(!selected)return <><Stack.Screen options={{title:"Presupuestos"}}/><PageState kind="info" message="Esta sección no está disponible." actionLabel="Volver a Presupuestos" onAction={()=>router.replace({pathname:"/panel-module",params:{module:"quotes"}})}/></>;
  return <>
   <Stack.Screen options={{title:selected.title}}/>
   {selected.id==="requests"?<JQuoteEntry preview={<QuoteRequestsWorkspace context="panel"/>}>{(workspace,access)=><QuoteRequestsWorkspace context="panel" {...workspace.requests} requestAccess={access}/>}</JQuoteEntry>:selected.id==="new"?<JQuoteEntry preview={<ManualQuoteEditor/>}>{(_,access)=><JQuotePrivateDrafts access={access}/>}</JQuoteEntry>:selected.id==="ai"?<SmartQuoteWorkspace/>:selected.id==="catalog"||selected.id==="published"?<JQuoteEntry preview={<AdaptiveCatalog scope={scope} professionCodes={professionCodes} initialTab={selected.id==="published"?"published":"catalog"}/>}>{(workspace)=><AdaptiveCatalog scope={scope} professionCodes={professionCodes} initialTab={selected.id==="published"?"published":"catalog"} repository={workspace.library}/>}</JQuoteEntry>:<View style={s.panel}>
    <Ionicons name={selected.icon} size={26} color={colors.muted} style={{alignSelf:"center"}}/>
    <PageState kind="info" title="En preparación" message={selected.description}/>
   </View>}
  </>;
 }
 return <>
  <View style={s.panel}>
   <View style={{flexDirection:"row",alignItems:"center",gap:12}}>
    <Ionicons name="lock-closed-outline" size={20} color={colors.muted}/>
    <Text style={[s.muted,{flex:1}]}>Espacio privado de gestión de servicios y presupuestos.</Text>
   </View>
   {QUOTE_MENU.filter(entry=>entry.id!=="new").map(entry=><SettingsMenuRow key={entry.id} title={entry.title} icon={entry.icon} onPress={()=>open(entry.id)}/>)}
  </View>
  <Button title="Nuevo presupuesto" onPress={()=>open("new")}/>
  <Text style={s.muted}>Herramientas en preparación. Todavía no se crean ni envían presupuestos.</Text>
 </>;
}
export default function PanelModule(){
 const {module:id,live,quote}=useLocalSearchParams<{module?:string;live?:string;quote?:string}>();
 const {s,colors}=useUi();
  const workspace=useProfessionalData(loadWorkspace,false,true);
 const access=panelAccess(workspace.data,workspace.scope);
 const item=allowedPanelModule(workspace.data,workspace.scope,id);
 if(workspace.loading&&!item)return <PageFrame kind="management"><PageState kind="loading"/></PageFrame>;
 if(workspace.error)return <PageFrame kind="management"><PageState kind="error" message={workspace.error} actionLabel="Reintentar" onAction={workspace.reload}/></PageFrame>;
 if(!item||!workspace.scope)return <PageFrame kind="management"><PageState kind="info" message="Esta herramienta no está disponible para tu cuenta." actionLabel="Volver al Panel" onAction={()=>router.replace("/panel")}/></PageFrame>;
 const scope=workspace.scope;
 if(item.id==="courses")return <Redirect href={{pathname:"/(tabs)/academy",params:{view:"courses"}}}/>;
 const content=<PageFrame kind="management">
  <Stack.Screen options={{title:item.title}}/>
  {item.id==="quotes"?<QuoteWorkspace key={scope.owner+":"+scope.session} destination={quote} professionCodes={workspace.data?.professions.map(p=>p.profession_code)??[]} scope={scope}/>:item.id==="team"?<JTeamWorkspace key={scope.owner+":"+scope.session} scope={scope} companyName={workspace.data?.card.name??"Empresa"}/>:item.id==="clients"?<JClientsWorkspace key={scope.owner+":"+scope.session} scope={scope}/>:item.id==="assistant"?<JAssistPanel key={scope.owner+":"+scope.session}/>:isMoneyModule(item.id)?<MoneyWorkspace key={scope.owner+":"+scope.session+":"+item.id} module={item.id} account={moneyAccount(workspace.data,scope)} onNavigate={module=>router.push({pathname:"/panel-module",params:{module}})}/>:item.id==="content"||item.id==="statistics"?<ContentManager key={scope.owner+":"+scope.session+":"+item.id} owner={scope.owner} session={scope.session} statistics={item.id==="statistics"}/>:item.id==="highlights"?(live!==undefined?<LiveHighlightsSource live={live} scope={scope}/>:<HighlightsEditorEntry key={scope.owner+":"+scope.session}/>):!item.ready?<View style={s.panel}>
   <Text style={s.muted}>En preparación</Text>
   {panelPreview[item.id]?.map(label=><View key={label} style={{minHeight:48,flexDirection:"row",alignItems:"center",gap:12}}>
    <Ionicons name="lock-closed-outline" color={colors.muted} size={18}/>
    <Text style={[s.text,{flex:1,color:colors.muted}]}>{label}</Text>
   </View>)}
  </View>:<PageState kind="info" message="Abre esta herramienta desde el Panel."/>}
 </PageFrame>;
 return Platform.OS!=="web"||!access?content:<DesktopPanelFrame sidebar={<DesktopPanelSidebar access={access} active={item.id}/>}>{content}</DesktopPanelFrame>;
}

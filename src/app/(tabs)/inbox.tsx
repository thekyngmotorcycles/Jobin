import {JobinLoadingIndicator} from "../../components/JobinLoadingGears";
import {Ionicons} from "@expo/vector-icons";
import {router,useFocusEffect,useLocalSearchParams} from "expo-router";
import {useCallback,useEffect,useRef,useState} from "react";
import {Image,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useIsFocused} from "@react-navigation/native";
import {ConversationPane,type ConversationTarget} from "../../components/ConversationPane";
import {useDesktopMode} from "../../components/DesktopShell";
import {desktopSplit} from "../../lib/desktop-layout";
import {AccountAvatar} from "../../components/AccountAvatar";
import {ProfileSegmentedSelector} from "../../components/ProfileSegmentedSelector";
import {SocialHeader} from "../../components/SocialHeader";
import {useUi} from "../../components/ui";
import {JQuoteEntry} from "../../components/JQuoteEntry";
import {QuoteRequestsWorkspace} from "../../components/QuoteRequestsWorkspace";
import {JAssistInboxBar,JAssistInboxPreview} from "../../components/JAssistInboxPreview";
import {assistChannelFilter} from "../../lib/jassist-preview";
import {loadPublicCard} from "../../lib/professional-api";
import {loadJShopInbox,jshopConversationPrice,type JShopInboxThread} from "../../lib/jshop-messaging";
import {updateInboxPreview,type InboxChange} from "../../lib/message-inbox";
import {loadBlockedMessagePeers,loadChatRequestPreviews,loadIncomingRequests,loadJShopSpamIds} from "../../lib/message-requests";
import {requireSupabase} from "../../lib/supabase";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../../lib/message-session";
import {useJobinNotices} from "../../state/NoticeProvider";
import {useTabClearance} from "../../theme/navigation";
import {jobeenTokens} from "../../theme/jobeen";
import {useTheme} from "../../state/ThemeProvider";
import {royalHiveTypography} from "../../theme/typography";

type DirectThread={id:string;name:string;text:string;createdAt:string};
type InboxTab="personal"|"commercial";
type CommercialFilter="all"|"jshop"|"services";
const inboxTabs=[{id:"personal",label:"Personal"},{id:"commercial",label:"Comercial"}] as const;
const commercialFilters=[{id:"all",label:"Todo"},{id:"jshop",label:"JShop"},{id:"services",label:"Servicios"}] as const;
type ShopFilter="Todo"|"Compras"|"Ventas"|"Spam";

export default function Messages(){
 const {assistPreview,assistPending}=useLocalSearchParams<{assistPreview?:string;assistPending?:string}>();
 const previewChannel=assistChannelFilter(assistPreview);
 const [assistFiltered,setAssistFiltered]=useState(false),[verified,setVerified]=useState(false);
 
 const {markInboxRead}=useJobinNotices();
 useEffect(()=>{markInboxRead();},[]);
 const {s}=useUi(),{theme}=useTheme(),t=jobeenTokens(theme),{contentBottom}=useTabClearance();
 const {width}=useWindowDimensions(),typography=royalHiveTypography(width,true);
 const scroll=useRef<ScrollView>(null);
 const [tab,setTab]=useState<InboxTab>("personal");
 const [commercialFilter,setCommercialFilter]=useState<CommercialFilter>("all");
 const [shopFilter,setShopFilter]=useState<ShopFilter>("Todo");
 const [directThreads,setDirectThreads]=useState<DirectThread[]>([]);
 const [shopThreads,setShopThreads]=useState<JShopInboxThread[]>([]);
 const [requestCounts,setRequestCounts]=useState({pending:0,spam:0});
 const inboxScope=useRef<MessageScope|null>(null);
 const [blockedPeers,setBlockedPeers]=useState<Set<string>>(new Set());
 const [shopSpamIds,setShopSpamIds]=useState<Set<string>>(new Set());
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const focused=useIsFocused(),desktopMode=useDesktopMode();
 const [contentWidth,setContentWidth]=useState(0);
 const [selection,setSelection]=useState<{kind:"personal"|"jshop";id:string}|null>(null);
 useEffect(()=>{if(previewChannel){setTab("commercial");setCommercialFilter(previewChannel);setShopFilter("Todo");setAssistFiltered(true);}},[previewChannel,assistPending]);
 function closeAssistPreview(){setAssistFiltered(false);router.setParams({assistPreview:"",assistPending:""});}
 const assistVisible=tab==="commercial"&&!!previewChannel&&verified&&!loading;

 useFocusEffect(useCallback(()=>{
  let active=true;setBlockedPeers(new Set());setVerified(false);setLoading(true);setError("");setDirectThreads([]);setShopThreads([]);setRequestCounts({pending:0,spam:0});setShopSpamIds(new Set());
  void(async()=>{
   try{
    const db=requireSupabase(),scope=await captureMessageScope(),user={id:scope.owner};
    if(!active)return;
    const [direct,shop,incoming,spamFolders,blocks]=await Promise.allSettled([
     (async()=>{
      const {data,error:readError}=await db.from("jobeen_direct_messages" as never)
       .select("sender_id,recipient_id,body,created_at").is("jshop_conversation_id",null)
       .or(`sender_id.eq.${user.id},recipient_id.eq.${user.id}`)
       .order("created_at",{ascending:false}).limit(160);
      if(readError)throw readError;
      const recent=new Map<string,{body:string;createdAt:string}>();
      for(const row of (data??[]) as unknown as {sender_id:string;recipient_id:string;body:string;created_at:string}[]){
       if(row.sender_id!==user.id&&row.recipient_id!==user.id)continue;
       const other=row.sender_id===user.id?row.recipient_id:row.sender_id;
       if(!recent.has(other))recent.set(other,{body:row.body,createdAt:row.created_at});
      }
      for(const preview of await loadChatRequestPreviews(user.id,scope)){
       const previous=recent.get(preview.id);
       if(!previous||Date.parse(preview.createdAt)>Date.parse(previous.createdAt))recent.set(preview.id,preview);
      }
      return await Promise.all([...recent].sort((a,b)=>Date.parse(b[1].createdAt)-Date.parse(a[1].createdAt)).map(async([id,value])=>{
       const card=await loadPublicCard(id).catch(()=>null);
       return {id,name:card?.name??"Usuario de Jobin",text:value.body,createdAt:value.createdAt};
      }));
     })(),
     loadJShopInbox(scope),
     loadIncomingRequests(scope),
     loadJShopSpamIds(scope),
     loadBlockedMessagePeers(scope)
    ]);
    await assertMessageScope(scope);
    if(!active)return;
    inboxScope.current=scope;setVerified(true);
    if(direct.status==="fulfilled")setDirectThreads(direct.value);else setError("No se pudieron cargar los chats personales.");
    if(shop.status==="fulfilled"&&spamFolders.status==="fulfilled")setShopThreads(shop.value);
    else setError(prev=>[prev,"No se pudieron cargar los mensajes de JShop de forma segura."].filter(Boolean).join(" "));
    if(incoming.status==="fulfilled")setRequestCounts({pending:incoming.value.filter(r=>r.status==="pending").length,spam:incoming.value.filter(r=>r.status==="spam"||r.status==="reported").length});
    else setError(prev=>[prev,"No se pudieron cargar las solicitudes."].filter(Boolean).join(" "));
    if(spamFolders.status==="fulfilled")setShopSpamIds(spamFolders.value);else setError(prev=>[prev,"No se pudo cargar Spam de JShop."].filter(Boolean).join(" "));
    if(blocks.status==="fulfilled")setBlockedPeers(blocks.value);else setError(prev=>[prev,"No se pudieron cargar los bloqueos."].filter(Boolean).join(" "));
   }catch(e){if(active){setError(e instanceof Error?e.message:"No se pudieron cargar los mensajes.");setDirectThreads([]);setShopThreads([]);}}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;inboxScope.current=null;};
 },[]));

 const applyInboxChange=useCallback((change:InboxChange)=>{
  const scope=inboxScope.current;
  if(!scope||scope.owner!==change.scope.owner||scope.session!==change.scope.session)return;
  if(change.kind==="block"){
   setBlockedPeers(old=>new Set(old).add(change.peer));
  }else if(change.kind==="spam"){
   setShopSpamIds(old=>{
    const next=new Set(old);
    if(change.flag)next.add(change.thread);else next.delete(change.thread);
    return next;
   });
  }else if(change.thread){
   const threadId=change.thread;
   setShopThreads(old=>updateInboxPreview(old,threadId,change.createdAt,
    thread=>thread.lastMessageAt??thread.createdAt,thread=>({...thread,lastMessage:change.body,lastMessageAt:change.createdAt})));
  }else{
   setDirectThreads(old=>updateInboxPreview(old,change.peer,change.createdAt,
    thread=>thread.createdAt,thread=>({...thread,text:change.body,createdAt:change.createdAt})));
  }
 },[]);

 function selectTab(next:InboxTab){
  setSelection(null);
  if(next==="personal"&&previewChannel)closeAssistPreview();
  setTab(next);scroll.current?.scrollTo({y:0,animated:false});
 }
 function selectCommercial(next:CommercialFilter){
  setSelection(null);
  setCommercialFilter(next);setShopFilter("Todo");
 }
 const visibleDirectThreads=directThreads.filter(thread=>!blockedPeers.has(thread.id));
 const visibleShopThreads=shopThreads.filter(thread=>!blockedPeers.has(thread.otherId)&&
  (shopFilter==="Spam"?shopSpamIds.has(thread.id):!shopSpamIds.has(thread.id)&&(shopFilter==="Todo"||thread.side===shopFilter)));
 const split=desktopSplit(desktopMode,contentWidth)&&!(tab==="commercial"&&(commercialFilter==="services"||(assistVisible&&assistFiltered&&!!previewChannel)));
 const currentDirect=selection?.kind==="personal"&&tab==="personal"?visibleDirectThreads.find(thread=>thread.id===selection.id):undefined;
 const currentShop=selection?.kind==="jshop"&&tab==="commercial"?visibleShopThreads.find(thread=>thread.id===selection.id):undefined;
 // Select only a row from the current verified inbox; never fetch a chat from an arbitrary desktop parameter.
 const target:ConversationTarget|null=focused&&verified&&!loading?(currentDirect?{user:currentDirect.id,name:currentDirect.name}:currentShop?{user:currentShop.otherId,name:currentShop.otherName,conversation:currentShop.id}:null):null;
 function openDirect(thread:DirectThread){
  if(split){if(verified&&!loading)setSelection({kind:"personal",id:thread.id});return;}
  router.push({pathname:"/message",params:{user:thread.id,name:thread.name}});
 }
 function openShop(thread:JShopInboxThread){
  if(split){if(verified&&!loading)setSelection({kind:"jshop",id:thread.id});return;}
  router.push({pathname:"/message",params:{user:thread.otherId,name:thread.otherName,conversation:thread.id}});
 }
 return <SafeAreaView edges={["top","left","right"]} style={s.screen}>
  <View style={{flex:1,minWidth:0,flexDirection:split?"row":"column"}} onLayout={desktopMode==="desktop"?event=>{const w=event.nativeEvent.layout.width;setContentWidth(previous=>previous===w?previous:w);}:undefined}>
  <ScrollView ref={scroll} style={split?{flexGrow:0,flexShrink:0,width:Math.min(420,Math.max(300,contentWidth*.36)),borderRightWidth:1,borderRightColor:t.line}:{flex:1}} keyboardShouldPersistTaps="handled" contentContainerStyle={{paddingBottom:split?16:contentBottom,gap:10}} showsVerticalScrollIndicator={false}>
   <SocialHeader />
   <View style={{paddingHorizontal:16,gap:14,marginTop:8}}>
    <ProfileSegmentedSelector<InboxTab> options={inboxTabs} value={tab} onSelect={selectTab} label="Bandejas de mensajes" testID="inbox-bandejas"/>
    {tab==="commercial"&&<View accessibilityRole="tablist" accessibilityLabel="Tipo de conversación comercial" style={{flexDirection:"row",gap:4}}>
     {commercialFilters.map(option=>{
      const selected=commercialFilter===option.id;
      return <Pressable key={option.id} accessibilityRole="tab" accessibilityState={{selected}} accessibilityLabel={option.label}
       onPress={()=>selectCommercial(option.id)} style={({pressed})=>({flex:1,minWidth:48,minHeight:48,paddingHorizontal:4,
        justifyContent:"center",alignItems:"center",opacity:pressed?0.75:1})}>
       <Text style={{textAlign:"center",fontSize:typography.type.segmented,lineHeight:typography.lineHeight.segmented,
        fontWeight:selected?"600":"500",color:selected?t.ink:t.ink2,textDecorationLine:selected?"underline":"none"}}>{option.label}</Text>
      </Pressable>;
     })}
    </View>}
    {assistVisible&&<JAssistInboxBar selected={assistFiltered} onSelect={()=>setAssistFiltered(v=>!v)} onClose={closeAssistPreview}/>}
    {(tab!=="commercial"||commercialFilter!=="services")&&!!error&&<Text accessibilityLiveRegion="polite" style={{fontSize:12,color:t.ink2}}>{error}</Text>}
    {(tab!=="commercial"||commercialFilter!=="services")&&loading&&<JobinLoadingIndicator size={26} label="Cargando conversaciones"/>}
    {tab==="personal"?<View style={{gap:10}}>
     <Pressable accessibilityRole="button" accessibilityLabel={"Abrir solicitudes de mensajes, "+(requestCounts.pending+requestCounts.spam)+" pendientes"}
      onPress={()=>router.push("/message-requests")}
      style={({pressed})=>({minHeight:72,flexDirection:"row",alignItems:"center",gap:12,padding:13,borderRadius:18,
       borderWidth:1,borderColor:t.line,backgroundColor:pressed?t.cream:t.surface})}>
      <View style={{width:42,height:42,alignItems:"center",justifyContent:"center",backgroundColor:t.cream,borderRadius:14}}>
       <Ionicons name="mail-unread-outline" size={22} color={t.ink}/>
      </View>
      <View style={{flex:1,gap:3}}>
       <Text style={{color:t.ink,fontSize:15,fontWeight:"800"}}>Solicitudes de mensajes</Text>
       <Text style={{color:t.ink2,fontSize:12}}>{requestCounts.spam?"Incluye "+requestCounts.spam+" posible(s) spam":"Revisar contactos que no has aceptado"}</Text>
      </View>
      {requestCounts.pending+requestCounts.spam>0&&<View style={{borderRadius:16,backgroundColor:t.cream,paddingHorizontal:10,paddingVertical:5}}>
       <Text style={{fontSize:12,color:t.ink,fontWeight:"800"}}>{requestCounts.pending+requestCounts.spam}</Text>
      </View>}
      <Ionicons name="chevron-forward" size={18} color={t.ink2}/>
     </Pressable>
     <Text accessibilityRole="header" style={{fontSize:17,fontWeight:"800",color:t.ink}}>Mensajes personales</Text>
     {!loading&&visibleDirectThreads.length===0&&<View style={{backgroundColor:t.surface,padding:18,borderWidth:1,borderColor:t.line,borderRadius:18,gap:5}}>
      <Text style={{color:t.ink,fontWeight:"700"}}>Todavía no tienes conversaciones</Text>
      <Text style={{color:t.ink2,fontSize:13}}>Tus conversaciones directas aparecerán aquí.</Text>
     </View>}
     {visibleDirectThreads.map(thread=><Pressable key={thread.id} accessibilityRole="button"
      accessibilityLabel={"Abrir conversación con "+thread.name}
      accessibilityState={{selected:split&&currentDirect?.id===thread.id}} onPress={()=>openDirect(thread)}
      style={({pressed})=>({flexDirection:"row",alignItems:"center",gap:12,padding:12,borderRadius:18,
       backgroundColor:pressed||(split&&currentDirect?.id===thread.id)?t.cream:t.surface,borderWidth:1,borderColor:t.line})}>
      <AccountAvatar accountId={thread.id} fallbackName={thread.name} size={46}/>
      <View style={{flex:1,gap:4}}>
       <Text numberOfLines={1} style={{fontSize:15,fontWeight:"800",color:t.ink}}>{thread.name}</Text>
       <Text numberOfLines={1} style={{fontSize:13,color:t.ink2}}>{thread.text}</Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color={t.ink2}/>
     </Pressable>)}
    </View>:assistVisible&&assistFiltered&&previewChannel?<JAssistInboxPreview key={previewChannel+":"+assistPending} enabled={previewChannel} filter={commercialFilter} initialPending={assistPending==="1"}/>:commercialFilter==="services"?<JQuoteEntry preview={<QuoteRequestsWorkspace context="inbox"/>}>{(workspace,access)=><QuoteRequestsWorkspace context="inbox" {...workspace.requests} requestAccess={access}/>}</JQuoteEntry>:<View style={{gap:12}}>
     <Text accessibilityRole="header" style={{fontSize:typography.type.sectionTitle,fontWeight:"600",color:t.ink}}>{commercialFilter==="all"?"Conversaciones comerciales":"Mensajes de JShop"}</Text>
     {commercialFilter==="jshop"&&<><View accessibilityRole="tablist" style={{flexDirection:"row",gap:7}}>
      {(["Todo","Compras","Ventas"] as const).map(filter=><Pressable key={filter} accessibilityRole="tab"
       accessibilityLabel={"Filtrar "+filter} accessibilityState={{selected:shopFilter===filter}}
       onPress={()=>setShopFilter(filter)}
       style={({pressed})=>({flex:1,minHeight:48,alignItems:"center",justifyContent:"center",borderRadius:16,
        borderWidth:1,borderColor:shopFilter===filter?t.yellow:t.line,
        backgroundColor:shopFilter===filter?t.cream:t.surface,opacity:pressed?0.75:1})}>
       <Text style={{color:t.ink,fontSize:13,fontWeight:shopFilter===filter?"800":"500"}}>{filter}</Text>
      </Pressable>)}
     </View>
     <Pressable accessibilityRole="button" accessibilityState={{selected:shopFilter==="Spam"}}
      onPress={()=>setShopFilter(shopFilter==="Spam"?"Todo":"Spam")}
      style={({pressed})=>({alignSelf:"flex-start",minHeight:48,paddingHorizontal:12,gap:7,flexDirection:"row",alignItems:"center",borderRadius:14,
       backgroundColor:shopFilter==="Spam"?t.cream:pressed?t.cream:t.surface,borderWidth:1,borderColor:shopFilter==="Spam"?t.yellow:t.line})}>
      <Ionicons name="shield-outline" size={18} color={t.ink}/>
      <Text style={{fontSize:12,fontWeight:"700",color:t.ink}}>Spam de JShop</Text>
      {shopSpamIds.size>0&&<Text style={{color:t.ink2,fontSize:12}}>{shopSpamIds.size}</Text>}
     </Pressable></>}
     {!loading&&visibleShopThreads.length===0&&<View style={{borderRadius:18,backgroundColor:t.surface,borderWidth:1,borderColor:t.line,padding:20,gap:8,alignItems:"center"}}>
      <Ionicons name="chatbubbles-outline" size={31} color={t.ink2}/>
      <Text style={{color:t.ink,fontWeight:"800",fontSize:15}}>{commercialFilter==="all"?"No hay conversaciones comerciales":`No hay conversaciones de ${shopFilter==="Todo"?"JShop":shopFilter==="Spam"?"spam":shopFilter.toLowerCase()}`}</Text>
      <Text style={{color:t.ink2,textAlign:"center",lineHeight:20,fontSize:13}}>Al contactar a un vendedor o recibir preguntas sobre tus anuncios, verás aquí los mensajes vinculados a cada artículo.</Text>
     </View>}
     {visibleShopThreads.map(thread=><Pressable key={thread.id} accessibilityRole="button"
      accessibilityLabel={"Abrir mensaje con "+thread.otherName+" sobre "+thread.title}
      accessibilityState={{selected:split&&currentShop?.id===thread.id}} onPress={()=>openShop(thread)}
      style={({pressed})=>({padding:12,borderRadius:19,backgroundColor:pressed||(split&&currentShop?.id===thread.id)?t.cream:t.surface,borderWidth:1,borderColor:t.line,gap:10})}>
      <View style={{flexDirection:"row",alignItems:"center",gap:11}}>
       <AccountAvatar accountId={thread.otherId} fallbackName={thread.otherName} size={43}/>
       <View style={{flex:1,gap:3}}>
        <Text numberOfLines={1} style={{color:t.ink,fontSize:15,fontWeight:"800"}}>{thread.otherName}</Text>
        <Text numberOfLines={1} style={{color:t.ink2,fontSize:12}}>{thread.lastMessage}</Text>
       </View>
       <Ionicons name="chevron-forward" size={19} color={t.ink2}/>
      </View>
      <View style={{borderRadius:14,padding:8,backgroundColor:t.bg,flexDirection:"row",gap:10,alignItems:"center"}}>
       {thread.photoUrl?<Image source={{uri:thread.photoUrl}} style={{width:55,height:55,borderRadius:10,backgroundColor:t.cream}} resizeMode="cover"/>:
        <View style={{width:55,height:55,borderRadius:10,backgroundColor:t.cream,justifyContent:"center",alignItems:"center"}}>
         <Ionicons name="bag-handle-outline" size={24} color={t.ink}/>
        </View>}
       <View style={{flex:1,gap:4}}>
        <Text numberOfLines={1} style={{fontWeight:"700",fontSize:13,color:t.ink}}>{thread.title}</Text>
        <Text numberOfLines={1} style={{fontWeight:"800",fontSize:13,color:t.ink}}>{jshopConversationPrice(thread)}</Text>
       </View>
       <View style={{borderRadius:12,backgroundColor:t.cream,paddingHorizontal:9,paddingVertical:6}}>
        <Text style={{fontSize:11,fontWeight:"600",color:t.ink}}>{commercialFilter==="all"?"JShop · ":""}{thread.side}</Text>
       </View>
      </View>
     </Pressable>)}
    </View>}
   </View>
  </ScrollView>
  {split&&<View style={{flex:1,minWidth:0,backgroundColor:t.bg}}>
   {target?<ConversationPane key={String(target.user)+":"+String(target.conversation??"")} {...target} embedded onInboxChange={applyInboxChange} spamInInbox={currentShop?shopSpamIds.has(currentShop.id):undefined} onClose={()=>setSelection(null)}/>:<View style={{flex:1,alignItems:"center",justifyContent:"center",padding:24,gap:12}}><Ionicons name="chatbubbles-outline" size={36} color={t.ink2}/><Text accessibilityRole="header" style={{color:t.ink,fontSize:typography.type.sectionTitle,fontWeight:"600",textAlign:"center"}}>Selecciona una conversación</Text><Text style={{color:t.ink2,textAlign:"center"}}>Tus mensajes se mostrarán aquí.</Text></View>}
  </View>}
  </View>
 </SafeAreaView>;
}

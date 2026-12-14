import {JobinLoadingIndicator} from "./JobinLoadingGears";
import {Ionicons} from "@expo/vector-icons";
import {router,useFocusEffect} from "expo-router";
import * as Linking from "expo-linking";
import {useCallback,useEffect,useLayoutEffect,useRef,useState,type ReactNode} from "react";
import {ActivityIndicator,AppState,Pressable,Text,TextInput,View,type LayoutChangeEvent} from "react-native";
import {BottomSheet} from "./social-ui";
import {PhotoCarousel,PostEngagementRow} from "./PostCard";
import {PostCaption} from "./PostCaption";
import {useUi} from "./ui";
import {PublicProfileAvatar} from "./PublicProfileAvatar";
import {addHomePostComment,loadHomePostComments,loadHomePosts,recordHomePostShare,setHomePostLike,type FeedPost,type HomePostComment} from "../lib/social-content";
import {captureMessageScope,assertMessageScope,type MessageScope} from "../lib/message-session";
import {getHiddenPostIds,getSavedPostIds,setSavedPost} from "../lib/feed-preferences";
import {requireSupabase} from "../lib/supabase";
import type {HomeFeedFilter} from "./HomeFeedFilters";
import type {HomePhotoWindow} from "../lib/home-photo-window";
import {HOME_FEED_INITIAL_ROWS,HOME_FEED_NEXT_ROWS,type HomeFeedWindow} from "../lib/home-feed-window";
import {FeedPostOptions} from "./FeedPostOptions";
import {JobeenShareSheet} from "./JCardShareSheet";
import {formatCount} from "../lib/feed";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {warmOwnBusinessCard} from "../lib/business-card-cache";
import {warmWallet} from "../lib/saved-jcards";
import {HOME_PUBLIC_CACHE_ROWS} from "../lib/home-public-photo-cache";
import {WALLET_PRELOAD_DELAY_MS} from "../lib/wallet-warm-policy";

export function HomePostCard({post,viewer,onHide,savedByViewer,originScope,deferWebPhotos,loadThumbnails=true,feedWidth,reusePublicPhoto=false,engagementLoading=false}:{post:FeedPost;viewer:string;onHide:(id:string)=>void;savedByViewer?:boolean;originScope?:MessageScope;deferWebPhotos?:boolean;loadThumbnails?:boolean;feedWidth?:number;reusePublicPhoto?:boolean;engagementLoading?:boolean}){
 const {theme}=useTheme();const t=jobeenTokens(theme);const {s,colors}=useUi();
 const [liked,setLiked]=useState(post.likedByViewer);
 const [likes,setLikes]=useState(post.likes);
 const [commentsCount,setCommentsCount]=useState(post.comments);
 const [shares,setShares]=useState(post.shares);
 const [saved,setSaved]=useState(savedByViewer??false);
 const [saving,setSaving]=useState(false);
 const [pending,setPending]=useState(false);
 const [error,setError]=useState("");
 const [commentsOpen,setCommentsOpen]=useState(false);
 const [commentsLoading,setCommentsLoading]=useState(false);
 const [comments,setComments]=useState<HomePostComment[]>([]);
 const [optionsOpen,setOptionsOpen]=useState(false);
 const [shareOpen,setShareOpen]=useState(false);
 const [draft,setDraft]=useState("");
 const [sending,setSending]=useState(false);
 useEffect(()=>{
  setLiked(post.likedByViewer);setLikes(post.likes);setCommentsCount(post.comments);setShares(post.shares);
 },[post.likedByViewer,post.likes,post.comments,post.shares]);
 const scopeRef=useRef<MessageScope|null>(null),targetRef=useRef(""),shareTimer=useRef<ReturnType<typeof setTimeout>|null>(null);
 const identity=viewer+"/"+post.id;
 const [ready,setReady]=useState(false);
 const live=(scope:MessageScope)=>scopeRef.current===scope&&targetRef.current===identity;
 useFocusEffect(useCallback(()=>{
  let active=true;scopeRef.current=null;targetRef.current=identity;setReady(false);setSaved(savedByViewer??false);
  setComments([]);setDraft("");setCommentsOpen(false);setOptionsOpen(false);setShareOpen(false);
  void(async()=>{try{
   const scope=originScope??await captureMessageScope();if(scope.owner!==viewer)return;
   const savedIds=savedByViewer===undefined?await getSavedPostIds(viewer,scope):null;
   await assertMessageScope(scope);
   if(active){scopeRef.current=scope;setReady(true);if(savedIds)setSaved(savedIds.includes(post.id));}
  }catch{if(active)setReady(false);}})();
  return()=>{active=false;scopeRef.current=null;targetRef.current="";setReady(false);setComments([]);setDraft("");setCommentsOpen(false);setOptionsOpen(false);setShareOpen(false);if(shareTimer.current)clearTimeout(shareTimer.current);};
 },[identity,originScope,post.id,savedByViewer,viewer]));
 async function toggleSaved(){
  const scope=scopeRef.current;if(!scope||saving||!live(scope))return;
  setSaving(true);setError("");
  try{await setSavedPost(viewer,post.id,!saved,scope);if(live(scope))setSaved(v=>!v);}
  catch(e){if(live(scope))setError(e instanceof Error?e.message:"No se pudo guardar la publicación.");}
  finally{if(live(scope))setSaving(false);}
 }
 async function toggleLike(){
  const scope=scopeRef.current;if(!scope||pending||!live(scope))return;setPending(true);setError("");
  try{await setHomePostLike(post.id,!liked,scope);if(live(scope)){setLiked(!liked);setLikes(count=>Math.max(0,count+(liked?-1:1)));}}
  catch(e){if(live(scope))setError(e instanceof Error?e.message:"No se pudo registrar Me gusta.");}
  finally{if(live(scope))setPending(false);}
 }
 function share(){if(!scopeRef.current)return;setError("");setShareOpen(true);}
 async function sharePostLink(){
  const scope=scopeRef.current;if(!scope||!live(scope))return;
  setOptionsOpen(false);
  if(shareTimer.current)clearTimeout(shareTimer.current);
  shareTimer.current=setTimeout(()=>{void captureMessageScope(scope).then(()=>{if(live(scope))setShareOpen(true);}).catch(()=>{});},350);
 }
 async function confirmNativeShare(){
  const scope=scopeRef.current;if(!scope||!live(scope))return;
  try{await recordHomePostShare(post.id,scope);if(live(scope))setShares(n=>n+1);}
  catch(e){if(live(scope))setError(e instanceof Error?e.message:"No se pudo registrar el compartido.");}
 }
 async function openComments(){
  const scope=scopeRef.current;if(!scope||!live(scope))return;
  setComments([]);setCommentsOpen(true);setCommentsLoading(true);setError("");
  try{const loaded=await loadHomePostComments(post.id,scope);if(live(scope))setComments(loaded);}
  catch(e){if(live(scope))setError(e instanceof Error?e.message:"No se pudieron cargar los comentarios.");}
  finally{if(live(scope))setCommentsLoading(false);}
 }
 async function sendComment(){
  const scope=scopeRef.current;if(!scope||!live(scope)||!draft.trim()||sending)return;
  setSending(true);setError("");
  try{
   const next=await addHomePostComment(post.id,draft,scope);
   if(live(scope)){setComments(items=>[...items,next]);setCommentsCount(n=>n+1);setDraft("");}
  }catch(e){if(live(scope))setError(e instanceof Error?e.message:"No se pudo enviar el comentario.");}
  finally{if(live(scope))setSending(false);}
 }
 const profile=()=>router.push({pathname:"/jcard",params:{user:post.authorId}});
 const authorRow=<View style={{flexDirection:"row",alignItems:"center",gap:10,paddingHorizontal:16}}>
  <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de "+post.authorName} onPress={profile}>
   <PublicProfileAvatar userId={post.authorId} name={post.authorName} size={34} avatarPath={post.authorAvatarPath}/>
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel={"Ver perfil de "+post.authorName} onPress={profile} style={{flex:1}}>
   <Text numberOfLines={1} style={s.h3}>{post.authorName}</Text>
   {!!post.authorHandle&&<Text numberOfLines={1} style={s.muted}>{"@"+post.authorHandle}</Text>}
  </Pressable>
  <Pressable accessibilityRole="button" accessibilityLabel="Opciones de publicación"
   accessibilityState={{expanded:optionsOpen}} onPress={()=>{if(ready&&!engagementLoading)setOptionsOpen(true);}}
   style={{width:44,height:44,alignItems:"center",justifyContent:"center"}}>
   <Ionicons name="ellipsis-horizontal" size={20} color={colors.ink}/>
  </Pressable>
 </View>;
 return <View style={{gap:10}}>
  {authorRow}
  <PostCaption text={post.body} mentions={post.mentions}/>
  {post.kind==="photos"&&<PhotoCarousel key={identity} active={ready} viewer={viewer} post={{author:post.authorName,photos:post.photoUrls,altTexts:post.photoAltTexts}} deferWebPhotos={deferWebPhotos&&post.publicPhotoBucket} loadThumbnails={loadThumbnails} feedWidth={feedWidth} publicPhotoCache={reusePublicPhoto&&post.publicPhotoBucket&&originScope&&originScope.owner===viewer?{author:post.authorId,viewer,session:originScope.session}:undefined}/>}
  {(post.kind==="video"||post.kind==="live")&&<Pressable accessibilityRole="button" accessibilityLabel="Ver contenido profesional"
   onPress={()=>post.mediaId&&router.push({pathname:"/work-media/[id]",params:{id:post.mediaId}})}
   style={{minHeight:210,backgroundColor:colors.accent,alignItems:"center",justifyContent:"center",gap:10}}>
   <Ionicons name={post.kind==="live"?"radio-outline":"play-circle-outline"} size={52} color={colors.ink}/>
   <Text style={[s.text,{fontWeight:"700"}]}>{post.kind==="live"?"Ver grabación de Live":"Ver video aprobado"}</Text>
  </Pressable>}
  <PostEngagementRow likes={likes} comments={commentsCount} shares={shares} liked={liked} statsLoading={engagementLoading}
   likeDisabled={pending||!ready} onLike={()=>void toggleLike()} onComments={()=>void openComments()} onShare={()=>void share()}
   saved={saved} onSave={()=>void toggleSaved()} saveDisabled={saving||!ready}/>
  {!!error&&!commentsOpen&&<Text accessibilityLiveRegion="polite" style={{paddingHorizontal:16,color:t.ink2,fontSize:12}}>{error}</Text>}
  <FeedPostOptions visible={optionsOpen} onClose={()=>setOptionsOpen(false)} viewerId={viewer} postId={post.id} originScope={scopeRef.current} onHidden={()=>onHide(post.id)} onShareLink={sharePostLink} onSaveChanged={setSaved}/>
  <JobeenShareSheet visible={shareOpen} onClose={()=>setShareOpen(false)} theme={theme} label={post.authorName}
   link={Linking.createURL("post/"+post.id)} contentTitle="Compartir publicación"
   contentMessage={Linking.createURL("post/"+post.id)}
   onShared={()=>void confirmNativeShare()} onError={setError}/>
  <BottomSheet visible={commentsOpen} onClose={()=>setCommentsOpen(false)} title={"Comentarios · "+formatCount(commentsCount)}>
   <View style={{gap:14,paddingVertical:10}}>
    {commentsLoading&&<ActivityIndicator color={t.yellow}/>}
    {!commentsLoading&&!comments.length&&<Text style={{color:t.ink2,textAlign:"center",paddingVertical:18}}>Todavía no hay comentarios. Sé el primero.</Text>}
    {comments.map(comment=><View key={comment.id} style={{flexDirection:"row",gap:10,alignItems:"flex-start"}}>
     <PublicProfileAvatar userId={comment.authorId} name={comment.authorName} size={34}/>
     <View style={{flex:1,backgroundColor:t.bg,borderRadius:14,padding:10,gap:4}}>
      <Text style={{color:t.ink,fontSize:13,fontWeight:"800"}}>{comment.authorName}</Text>
      <Text style={{color:t.ink,fontSize:13,lineHeight:19}}>{comment.body}</Text>
     </View>
    </View>)}
    {!!error&&<Text accessibilityLiveRegion="polite" style={{color:t.ink2,fontSize:12}}>{error}</Text>}
    <View style={{flexDirection:"row",alignItems:"center",gap:9,borderTopWidth:1,borderColor:t.line,paddingTop:12}}>
     <TextInput accessibilityLabel="Escribir comentario" placeholder="Escribe un comentario..." placeholderTextColor={t.ink2}
      value={draft} onChangeText={setDraft} maxLength={500} multiline
      style={{flex:1,minHeight:45,maxHeight:110,paddingHorizontal:13,paddingVertical:10,borderRadius:20,backgroundColor:t.bg,color:t.ink}}/>
     <Pressable accessibilityRole="button" accessibilityLabel="Enviar comentario" disabled={!draft.trim()||sending}
      onPress={()=>void sendComment()} style={{width:44,height:44,borderRadius:22,backgroundColor:t.ink,alignItems:"center",justifyContent:"center",opacity:!draft.trim()||sending?0.45:1}}>
      {sending?<ActivityIndicator color={t.bg}/>:<Ionicons name="arrow-up" color={t.bg} size={22}/>}
     </Pressable>
    </View>
   </View>
  </BottomSheet>
 </View>;
}

function AndroidPublicPhotoRow({window,children}:{window:HomePhotoWindow;children:(loadThumbnails:boolean)=>ReactNode}){
 const row=useRef<{live:boolean;started:boolean;layout:{y:number;height:number}|null}>({live:false,started:false,layout:null});
 const [load,setLoad]=useState(false);
 const register=useCallback(()=>{
  const current=row.current;
  if(!current.live||current.started||!current.layout)return;
  window.measure(current,current.layout.y,current.layout.height,()=>{
   if(!current.live||current.started)return;
   current.started=true;setLoad(true);
  });
 },[window]);
 useLayoutEffect(()=>{
  const current=row.current;
  current.live=true;register();
  return()=>{current.live=false;window.forget(current);};
 },[window,register]);
 return <View collapsable={false} onLayout={load?undefined:e=>{
  const {y,height}=e.nativeEvent.layout;
  row.current.layout={y,height};register();
 }}>{children(load)}</View>;
}

export function HomePublishedPosts({filter="all",featuredPostId="",androidPhotos,feedWindow,children}:{filter?:HomeFeedFilter;featuredPostId?:string;androidPhotos?:HomePhotoWindow;feedWindow?:HomeFeedWindow;children?:ReactNode}){
 const {theme}=useTheme();const t=jobeenTokens(theme);
 const [posts,setPosts]=useState<FeedPost[]>([]);
 const [scope,setScope]=useState<MessageScope|null>(null);
 const [savedIds,setSavedIds]=useState<string[]>([]);
 const [audience,setAudience]=useState<{scope:MessageScope;filter:HomeFeedFilter;authors:string[]}|null>(null);
 const [filterError,setFilterError]=useState("");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [request,setRequest]=useState(0);
 const revision=useRef(0);
 const refreshRevision=useRef(0);
 const activeFilter=useRef(filter);
 activeFilter.current=filter;
 // Layout only. Never retain a post, image URL, or authorization on blur.
 const [feedWidth,setFeedWidth]=useState(0);
 const [rendered,setRendered]=useState({session:"",filter:"",limit:HOME_FEED_INITIAL_ROWS});
 const onFeedLayout=useCallback((e:LayoutChangeEvent)=>{
  const {width,y}=e.nativeEvent.layout;
  androidPhotos?.setSectionTop(y);
  if(width>0)setFeedWidth(previous=>previous===width?previous:width);
 },[androidPhotos]);
 const reload=useCallback(()=>{
  const generation=++revision.current;
  let active=true;
  const live=()=>active&&revision.current===generation&&request===refreshRevision.current;
  feedWindow?.clear();
  setLoading(true);setError("");setPosts([]);setScope(null);setSavedIds([]);
  const timeout=setTimeout(()=>{
   if(!live())return;
   active=false;setPosts([]);setScope(null);setLoading(false);setError("No se pudieron cargar las publicaciones. Vuelve a intentarlo.");
  },20_000);
  void(async()=>{
   try{
    const origin=await captureMessageScope(),user=origin.owner;
    if(!live())return;
    // Fetch the current page on every focus. RLS may have revoked a previously
    // visible post or private image while the viewer was on another screen.
    const hiddenRequest=getHiddenPostIds(user,origin);
    const visiblePosts=(rows:FeedPost[],hidden:string[])=>{
     const ids=new Set(hidden);return rows.filter(post=>!ids.has(post.id));
    };
    const [loaded,hidden,savedPosts]=await Promise.all([loadHomePosts(user,undefined,undefined,undefined,0,origin,false,async preview=>{
     const hidden=await hiddenRequest;
     await assertMessageScope(origin);
     if(live()&&activeFilter.current==="all"){
      const visible=visiblePosts(preview,hidden);
      if(visible.length){setPosts(visible);setScope(origin);}
     }
    }),hiddenRequest,getSavedPostIds(user,origin)]);
    await assertMessageScope(origin);
    if(live()){
     setPosts(visiblePosts(loaded,hidden));
     setSavedIds(savedPosts);setScope(origin);
    }
   }catch(e){if(live()){setPosts([]);setScope(null);setError(e instanceof Error?e.message:"No se pudieron cargar las publicaciones.");}}
   finally{clearTimeout(timeout);if(live())setLoading(false);}
  })();
  let wasBackground=AppState.currentState==="background";
  const app=AppState.addEventListener("change",state=>{
   if(state==="background"){
    wasBackground=true;active=false;clearTimeout(timeout);feedWindow?.clear();
    setScope(null);setPosts([]);setSavedIds([]);
   }else if(state==="active"&&wasBackground){
    wasBackground=false;setRequest(++refreshRevision.current);
   }
  });
  return()=>{app.remove();active=false;clearTimeout(timeout);revision.current++;setScope(null);setPosts([]);setSavedIds([]);feedWindow?.clear();};
 },[request,feedWindow]);
 useFocusEffect(reload);
 // Foreground feed first; then one speculative operation at a time. Cancel the
 // remaining sequence when Home loses focus, and never run Wallet maintenance here.
 useFocusEffect(useCallback(()=>{
  if(loading||!scope)return;
  let live=true;
  // Read AppState anew after every await: the app can enter the background
  // while either session validation or the business request is in flight.
  const canPrefetch=()=>live&&AppState.currentState!=="background";
  const timer=setTimeout(()=>{void(async()=>{
   try{
    if(!canPrefetch())return;
    await assertMessageScope(scope);
    if(!canPrefetch())return;
    await warmOwnBusinessCard(scope).catch(()=>{});
    if(!canPrefetch())return;
    await assertMessageScope(scope);
    if(canPrefetch())await warmWallet(scope.owner,scope);
   }catch{/* Speculative prefetch must never block Home. */}
  })();},WALLET_PRELOAD_DELAY_MS);
  return()=>{live=false;clearTimeout(timer);};
 },[loading,scope]));

 useFocusEffect(useCallback(()=>{
  setAudience(null);setFilterError("");
  if(!scope||filter==="all")return;
  let active=true;
  const timeout=setTimeout(()=>{
   if(!active)return;
   active=false;setFilterError("No se pudieron cargar las publicaciones de esta sección.");
  },20_000);
  void(async()=>{
   try{
    const db=requireSupabase();
    await assertMessageScope(scope);
    let authors:string[];
    if(filter==="following"){
     const {data,error}=await db.from("profile_follows" as never).select("followed_id").eq("follower_id",scope.owner);
     if(error)throw error;
     authors=((data??[]) as {followed_id:string}[]).map(row=>row.followed_id);
    }else{
     const authorIds=[...new Set(posts.map(post=>post.authorId))];
     authors=[];
     if(authorIds.length){
      const [businesses,businessCards]=await Promise.all([
       db.from("profiles").select("id").in("id",authorIds).eq("account_type","company"),
       db.from("jobeen_public_business_cards" as never).select("owner_id").in("owner_id",authorIds)
      ]);
      if(businesses.error)throw businesses.error;
      authors=[
       ...((businesses.data??[]) as {id:string}[]).map(row=>row.id),
       ...((businessCards.data??[]) as {owner_id:string}[]).map(row=>row.owner_id)
      ];
     }
    }
    await assertMessageScope(scope);
    if(active)setAudience({scope,filter,authors});
   }catch{if(active)setFilterError("No se pudieron cargar las publicaciones de esta sección.");}
   finally{clearTimeout(timeout);}
  })();
  return()=>{active=false;clearTimeout(timeout);};
 },[scope,filter,posts]));

 const audienceReady=audience?.scope===scope&&audience?.filter===filter;
 const waitingAudience=!!scope&&filter!=="all"&&!audienceReady&&!filterError;
 const authors=new Set(audienceReady?audience.authors:[]);
 const visible=scope?posts.filter(post=>filter==="all"||authors.has(post.authorId))
  .sort((a,b)=>a.id===featuredPostId?-1:b.id===featuredPostId?1:0):[];
 // Filter and feature the full, freshly authorized result before deciding what to mount.
 const session=scope?.session;
 const limit=rendered.session===session&&rendered.filter===filter?rendered.limit:HOME_FEED_INITIAL_ROWS;
 const mounted=feedWindow?visible.slice(0,limit):visible;
 const more=!!feedWindow&&mounted.length<visible.length;
 const layoutRevision=revision.current;
 const onLayout=(event:LayoutChangeEvent)=>{
  onFeedLayout(event);
  if(!feedWindow)return;
  if(!session||loading||waitingAudience||error||filterError||layoutRevision!==revision.current){feedWindow.clear();return;}
  const {y,height}=event.nativeEvent.layout;
  if(height<=0)return;
  feedWindow.measure(JSON.stringify([session,filter]),y+height,more?()=>{
   if(layoutRevision!==revision.current)return;
   setRendered(old=>old.session===session&&old.filter===filter&&old.limit>limit?old:
    {session,filter,limit:Math.min(visible.length,limit+HOME_FEED_NEXT_ROWS)});
  }:undefined);
 };
 if(!posts.length&&!loading&&!error&&filter==="all")return children??null;
 return <><View style={{gap:14}} collapsable={androidPhotos||feedWindow?false:undefined} onLayout={onLayout}>
  <View style={{paddingHorizontal:16,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}>
   <Text style={{color:t.ink,fontSize:18,fontWeight:"800"}}>{filter==="following"?"De las cuentas que sigues":filter==="companies"?"Publicaciones de empresas":"Publicaciones recientes"}</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="Actualizar publicaciones" onPress={()=>setRequest(++refreshRevision.current)} style={{padding:8}}>
    <Ionicons name="refresh-outline" size={20} color={t.ink}/>
   </Pressable>
  </View>
  {((loading&&!posts.length)||waitingAudience)&&<JobinLoadingIndicator size={28} label="Cargando publicaciones"/>}
  {!!(error||filterError)&&<Text accessibilityLiveRegion="polite" style={{color:t.ink2,paddingHorizontal:16}}>{error||filterError}</Text>}
  {!loading&&!waitingAudience&&!error&&!filterError&&filter!=="all"&&!visible.length&&<Text style={{color:t.ink2,fontSize:13,paddingHorizontal:16}}>
   {filter==="following"?"Aún no hay publicaciones recientes de las cuentas que sigues.":"Aún no hay publicaciones recientes de empresas."}
  </Text>}
  {scope&&mounted.map((post,index)=>{
   const content=(loadThumbnails:boolean)=><>
    {post.id===featuredPostId&&<Text style={{color:t.ink2,fontSize:12,fontWeight:"700",paddingHorizontal:16,paddingBottom:8}}>Tu publicación reciente</Text>}
    <HomePostCard post={post} viewer={scope.owner} originScope={scope} deferWebPhotos loadThumbnails={loadThumbnails} feedWidth={feedWidth}
     reusePublicPhoto={index<HOME_PUBLIC_CACHE_ROWS} engagementLoading={loading} savedByViewer={savedIds.includes(post.id)} onHide={id=>setPosts(items=>items.filter(post=>post.id!==id))}/>
   </>;
   return androidPhotos&&post.kind==="photos"&&post.publicPhotoBucket&&post.photoUrls.length?
    <AndroidPublicPhotoRow key={post.id} window={androidPhotos}>{content}</AndroidPublicPhotoRow>:
    <View key={post.id}>{content(true)}</View>;
  })}
 </View>{(!feedWindow||!loading&&!waitingAudience&&!more)&&children}</>;
}

import {router,Stack,useFocusEffect,useLocalSearchParams} from "expo-router";
import {useCallback,useState} from "react";
import {ScrollView} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useAuthSessionKey} from "../../components/AuthGate";
import {HomePostCard} from "../../components/HomePublishedPosts";
import {readMessageScope,assertMessageScope} from "../../lib/message-session";
import {loadHomePosts,type FeedPost} from "../../lib/social-content";
import {PageState,usePageLayout,useUi} from "../../components/ui";
import {useTabClearance} from "../../theme/navigation";

const postIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PostDetail(){
 const {id:parameter}=useLocalSearchParams<{id:string}>();
 const session=useAuthSessionKey();
 const id=typeof parameter==="string"&&postIdPattern.test(parameter)?parameter.toLowerCase():"";
 return session?<PostDetailScreen key={session+":"+id} session={session} id={id}/>:null;
}

function PostDetailScreen({session,id}:{session:string;id:string}){
 const {s}=useUi();
 const layout=usePageLayout("list");
 const {contentBottom}=useTabClearance();
 const [post,setPost]=useState<FeedPost|null>(null);
 const [viewer,setViewer]=useState("");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 useFocusEffect(useCallback(()=>{
  let active=true;setLoading(true);setPost(null);setViewer("");setError("");
  void(async()=>{
   try{
    if(!id)return;
    // This hint binds navigation to its originating session. The loader still
    // verifies identity on the server and then reads the post under RLS.
    const scope=await readMessageScope(),user=scope.owner;
    if(!active||scope.session!==session)return;
    const loaded=await loadHomePosts(user,undefined,id,undefined,0,scope);
    await assertMessageScope(scope);
    if(active){setPost(loaded.find(row=>row.id===id)??null);setViewer(user);}
   }catch(e){if(active)setError(e instanceof Error?e.message:"No se pudo abrir esta publicación.");}
   finally{if(active)setLoading(false);}
  })();
  return()=>{active=false;setPost(null);setViewer("");};
 },[id,session]));
 return <>
  <Stack.Screen options={{title:"Publicación"}}/>
  <SafeAreaView edges={["bottom"]} style={s.screen}>
   <ScrollView contentContainerStyle={[layout,{paddingTop:12,paddingBottom:contentBottom+20}]} showsVerticalScrollIndicator={false}>
    {loading&&<PageState kind="loading" message="Cargando publicación…"/>}
    {!!error&&<PageState kind="error" message={error}/>}
    {!loading&&!error&&!post&&<PageState kind="empty" message="Esta publicación no está disponible."
     actionLabel="Volver" onAction={()=>router.canGoBack()?router.back():router.replace("/(tabs)")}/>}
    {post&&<HomePostCard post={post} viewer={viewer} onHide={()=>router.canGoBack()?router.back():router.replace("/(tabs)")}/>}
   </ScrollView>
  </SafeAreaView>
 </>;
}

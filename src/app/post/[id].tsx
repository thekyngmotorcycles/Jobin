import {router,Stack,useFocusEffect,useLocalSearchParams} from "expo-router";
import {useCallback,useState} from "react";
import {ActivityIndicator,Pressable,ScrollView,Text,View} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {useAuthSessionKey} from "../../components/AuthGate";
import {HomePostCard} from "../../components/HomePublishedPosts";
import {readMessageScope,assertMessageScope} from "../../lib/message-session";
import {loadHomePosts,type FeedPost} from "../../lib/social-content";
import {useUi} from "../../components/ui";
import {useTabClearance} from "../../theme/navigation";

const postIdPattern=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export default function PostDetail(){
 const {id:parameter}=useLocalSearchParams<{id:string}>();
 const session=useAuthSessionKey();
 const id=typeof parameter==="string"&&postIdPattern.test(parameter)?parameter.toLowerCase():"";
 return session?<PostDetailScreen key={session+":"+id} session={session} id={id}/>:null;
}

function PostDetailScreen({session,id}:{session:string;id:string}){
 const {s,colors}=useUi();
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
   <ScrollView contentContainerStyle={{paddingTop:12,paddingBottom:contentBottom+20,gap:16}} showsVerticalScrollIndicator={false}>
    {loading&&<ActivityIndicator color={colors.ink}/>}
    {!!error&&<Text style={[s.muted,{paddingHorizontal:16}]}>{error}</Text>}
    {!loading&&!error&&!post&&<View style={{gap:10,padding:16}}>
     <Text style={s.text}>Esta publicación no está disponible.</Text>
     <Pressable accessibilityRole="button" onPress={()=>router.canGoBack()?router.back():router.replace("/(tabs)")} style={{minHeight:44,justifyContent:"center"}}>
      <Text style={s.muted}>Volver</Text>
     </Pressable>
    </View>}
    {post&&<HomePostCard post={post} viewer={viewer} onHide={()=>router.canGoBack()?router.back():router.replace("/(tabs)")}/>}
   </ScrollView>
  </SafeAreaView>
 </>;
}

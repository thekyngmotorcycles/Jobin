import {JobinLoadingIndicator} from "../components/JobinLoadingGears";
import {royalHiveTypography} from "../theme/typography";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {useCallback,useEffect,useMemo,useRef,useState} from "react";
import {Pressable,ScrollView,Text,TextInput,View,useWindowDimensions} from "react-native";
import {SafeAreaView} from "react-native-safe-area-context";
import {router,useLocalSearchParams,useFocusEffect} from "expo-router";
import {Avatar,IconButton} from "../components/social-ui";
import {Ionicons} from "@expo/vector-icons";
import {readRecentSearches,rememberRecentSearch,clearRecentSearches} from "../lib/search-history";
import {suggestionsForQuery} from "../lib/search-history-core";
import {PublicProfileAvatar} from "../components/PublicProfileAvatar";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {Button,PageState,usePageLayout,useUi} from "../components/ui";
import {visiblePosts} from "../lib/feed";
import {videoDemoEnabled} from "../lib/video-demo-runtime";
import {browseStreams} from "../lib/streams";
import {interpretJobinSearch} from "../lib/jobin-search";
import {SEARCH_KINDS,searchKindForMode,isMediaSearchKind,searchKindLabel,searchPlaceholder,academySearchResults,emptyMediaSearchMessage,type SearchKind} from "../lib/video-search";
import {findAllAccounts,findProfessionals,findPeople,loadCatalog,loadSpecialtyCatalog,type ProfessionalSearchResult,type PersonSearchResult,type AllAccountSearchResult} from "../lib/professional-api";
import {useProfessionalData} from "../state/useProfessionalData";
import {ProfessionalMapExplorer} from "../components/ProfessionalMapExplorer";

export default function Search(){
 
 const {mode,view}=useLocalSearchParams<{mode?:string;view?:string}>();
 const [viewMode,setViewMode]=useState<"list"|"map">(view==="map"?"map":"list");
 useEffect(()=>{setViewMode(view==="map"?"map":"list");},[view]);
 const {s,colors}=useUi();
 const {width}=useWindowDimensions();const {type,lineHeight}=royalHiveTypography(width,true);
 const pageLayout=usePageLayout("list");
 const filterScrollRef=useRef<ScrollView>(null);
 const filterPositions=useRef<Partial<Record<SearchKind,{x:number;width:number}>>>({});
 const filterViewportWidth=useRef(0);
 const filterContentWidth=useRef(0);
 const [query,setQuery]=useState("");
 const [city,setCity]=useState("");
 const [specialty,setSpecialty]=useState("");
 const [kind,setKind]=useState<SearchKind>(()=>searchKindForMode(mode));
 const mediaKind=isMediaSearchKind(kind);
 const catalog=useProfessionalData(loadCatalog,false,false,!mediaKind);
 const specialtyCatalog=useProfessionalData(loadSpecialtyCatalog,false,false,!mediaKind);
 const scopeRef=useRef<MessageScope|null>(null),focusRevision=useRef(0),searchRevision=useRef(0),historyRevision=useRef(0);
 const [historyOwner,setHistoryOwner]=useState("");
 const [recent,setRecent]=useState<string[]>([]);
 const [showRecent,setShowRecent]=useState(false);
 useEffect(()=>{setKind(searchKindForMode(mode));},[mode]);
 const [results,setResults]=useState<ProfessionalSearchResult[]>([]);
 const [people,setPeople]=useState<PersonSearchResult[]>([]);
 const [allAccounts,setAllAccounts]=useState<AllAccountSearchResult[]>([]);
 const [loading,setLoading]=useState(false);
 const [error,setError]=useState("");
 const [searched,setSearched]=useState(false);
 function invalidateResults(){
  searchRevision.current++;setResults([]);setPeople([]);setAllAccounts([]);setSearched(false);setLoading(false);setError("");
 }
 useFocusEffect(useCallback(()=>{
  const generation=++focusRevision.current;
  scopeRef.current=null;historyRevision.current++;setHistoryOwner("");setRecent([]);setShowRecent(false);invalidateResults();
  void(async()=>{try{
   const scope=await captureMessageScope();
   const entries=await readRecentSearches(scope.owner,scope);
   await assertMessageScope(scope);
   if(focusRevision.current===generation){scopeRef.current=scope;setHistoryOwner(scope.owner);setRecent(entries);}
  }catch{if(focusRevision.current===generation)setRecent([]);}})();
  return()=>{focusRevision.current++;searchRevision.current++;historyRevision.current++;scopeRef.current=null;setRecent([]);setHistoryOwner("");setResults([]);setPeople([]);setAllAccounts([]);};
 },[]));
 useEffect(()=>{invalidateResults();},[mode,view]);
 async function clearHistory(){
  const scope=scopeRef.current,generation=++historyRevision.current;
  if(!scope||scope.owner!==historyOwner)return;
  try{await clearRecentSearches(scope.owner,scope);if(scopeRef.current===scope&&historyRevision.current===generation)setRecent([]);}catch{}
 }
 const intent=interpretJobinSearch(query,["Miami","Miami Beach","Orlando","Fort Lauderdale","New York","Los Angeles","Chicago","Houston","Dallas","Tampa","Buenos Aires","Ciudad de México","Lima","Bogotá","Medellín","Santiago","Madrid","Barcelona"],catalog.data,specialtyCatalog.data??undefined);
 const posts=useMemo(()=>videoDemoEnabled&&kind==="Flashes"?visiblePosts("Para ti",[],query):[],[kind,query]);
 const streams=useMemo(()=>videoDemoEnabled&&kind==="Streams"?browseStreams("Popular","Todas",query):[],[kind,query]);
 const courses=useMemo(()=>kind==="JAcademy"?academySearchResults(query):[],[kind,query]);
 const effectiveKind=kind;
 const displayedResults=results.filter(person=>effectiveKind==="Empresas"?person.account_type==="company":person.account_type==="personal");
 function centerFilter(option:SearchKind,animated:boolean){
  const position=filterPositions.current[option],viewport=filterViewportWidth.current;
  if(!position||!viewport)return;
  const maxScroll=Math.max(0,filterContentWidth.current-viewport);
  const centered=position.x+position.width/2-viewport/2;
  filterScrollRef.current?.scrollTo({x:Math.max(0,Math.min(centered,maxScroll)),animated});
 }
 useEffect(()=>{const frame=requestAnimationFrame(()=>centerFilter(kind,false));return()=>cancelAnimationFrame(frame);},[kind]);
 async function openProfile(id:string){
  const scope=scopeRef.current,generation=searchRevision.current;
  if(!scope)return;
  try{
   await captureMessageScope(scope);
   if(scopeRef.current!==scope||searchRevision.current!==generation)return;
   if(scope.owner===id){router.push("/(tabs)/profile");return;}
   router.push({pathname:"/jcard",params:{user:id}});
  }catch{if(scopeRef.current===scope)invalidateResults();}
 }
 async function runSearch(nextQuery=query){
  const term=nextQuery.trim();
  const mediaMode=isMediaSearchKind(effectiveKind);
  if(!term&&!city.trim()&&!specialty.trim()&&!mediaMode&&effectiveKind!=="Personas"&&effectiveKind!=="Todo"){setError("Escribe qué profesional buscas o indica una ciudad.");return;}
  const scope=scopeRef.current,generation=++searchRevision.current;
  const valid=()=>!!scope&&scopeRef.current===scope&&searchRevision.current===generation;
  setQuery(nextQuery);setShowRecent(false);setError("");setSearched(true);setResults([]);setPeople([]);setAllAccounts([]);
  if(!scope){setError("Vuelve a abrir la búsqueda para confirmar tu sesión.");return;}
  setLoading(!mediaMode);
  try{
   await captureMessageScope(scope);if(!valid())return;
   if(term&&historyOwner===scope.owner){
    const revision=++historyRevision.current;
    const entries=await rememberRecentSearch(scope.owner,term,scope);
    if(scopeRef.current===scope&&historyRevision.current===revision)setRecent(entries);
   }
   if(!valid()||mediaMode)return;
   const currentIntent=nextQuery===query?intent:interpretJobinSearch(nextQuery,["Miami","Miami Beach","Orlando","Fort Lauderdale","New York","Los Angeles","Chicago","Houston","Dallas","Tampa","Buenos Aires","Ciudad de México","Lima","Bogotá","Medellín","Santiago","Madrid","Barcelona"],catalog.data,specialtyCatalog.data??undefined);
   if(effectiveKind==="Todo"){const rows=await findAllAccounts(term,city||currentIntent.city,scope);if(valid())setAllAccounts(rows);}
   else if(effectiveKind==="Personas"){const rows=await findPeople(term,city||currentIntent.city,scope);if(valid())setPeople(rows);}
   else{const rows=await findProfessionals(term,city||currentIntent.city,currentIntent.professionCode,specialty||currentIntent.specialty,scope);if(valid())setResults(rows);}
  }catch(e){if(valid()){setResults([]);setPeople([]);setAllAccounts([]);setError(e instanceof Error?e.message:"No se pudo buscar profesionales.");}}
  finally{if(valid())setLoading(false);}
 }
 if(viewMode==="map"&&!mediaKind)return <SafeAreaView style={s.screen}>
   <ProfessionalMapExplorer initialQuery={query} onList={next=>{
    setViewMode("list");setQuery(next);
    if(next.trim())void runSearch(next);
   }}/>
  </SafeAreaView>;
  return <SafeAreaView style={s.screen}>
  <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:12,paddingVertical:8,gap:4}}>
   <IconButton icon="arrow-back" label="Volver" onPress={()=>router.canGoBack()?router.back():router.replace("/")}/>
   <TextInput accessibilityLabel="Buscar en Jobin" placeholder={searchPlaceholder(effectiveKind)} placeholderTextColor={colors.muted} value={query} onFocus={()=>setShowRecent(true)} onChangeText={value=>{setQuery(value);setShowRecent(true);invalidateResults();}} onSubmitEditing={()=>void runSearch()} returnKeyType="search" style={{flex:1,minWidth:0,minHeight:JOBEEN_CONTROL.inputHeight,borderRadius:JOBEEN_CONTROL.inputRadius,backgroundColor:colors.card,borderColor:colors.line,borderWidth:1,paddingHorizontal:12,color:colors.ink,fontSize:type.input}}/>
   {!!query&&<IconButton icon="close" label="Borrar búsqueda" onPress={()=>{setQuery("");setShowRecent(true);invalidateResults();}}/>}
  </View>
  {!mediaKind&&<View style={{flexDirection:"row",gap:8,paddingHorizontal:16,paddingBottom:4}}>
   <Pressable accessibilityRole="button" accessibilityLabel="Ver resultados en lista" accessibilityState={{selected:true}}
    onPress={()=>setViewMode("list")} style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,backgroundColor:colors.transparent,borderRadius:12,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:6}}>
    <Ionicons name="list-outline" size={18} color={colors.ink}/>
    <Text style={{fontWeight:"600",color:colors.ink,fontSize:type.secondary}}>Lista</Text>
   </Pressable>
   <Pressable accessibilityRole="button" accessibilityLabel="Ver empresas y profesionales en el mapa" onPress={()=>{invalidateResults();setViewMode("map");}}
    style={{flex:1,minHeight:JOBEEN_CONTROL.touchTarget,backgroundColor:colors.transparent,borderRadius:12,alignItems:"center",justifyContent:"center",flexDirection:"row",gap:6}}>
    <Ionicons name="map-outline" size={19} color={colors.ink}/>
    <Text style={{fontWeight:"500",color:colors.muted,fontSize:type.secondary}}>Mapa</Text>
   </Pressable>
  </View>}
  {showRecent&&recent.length>0&&<View style={{marginHorizontal:16,marginBottom:8,padding:8,borderWidth:1,borderColor:colors.line,borderRadius:17,backgroundColor:colors.paper,gap:1}}>
   <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",paddingHorizontal:10,paddingVertical:4}}>
    <Text style={{fontSize:12,fontWeight:"700",color:colors.muted}}>Búsquedas recientes</Text>
    <Pressable accessibilityRole="button" accessibilityLabel="Borrar búsquedas recientes" onPress={()=>void clearHistory()} style={{minHeight:JOBEEN_CONTROL.touchTarget,justifyContent:"center",paddingHorizontal:8}}>
     <Text style={{fontSize:12,color:colors.muted}}>Borrar historial</Text>
    </Pressable>
   </View>
   {suggestionsForQuery(recent,query).map(term=><Pressable key={term} accessibilityRole="button" accessibilityLabel={"Buscar de nuevo "+term} onPress={()=>void runSearch(term)}
    style={({pressed})=>({minHeight:JOBEEN_CONTROL.touchTarget,borderRadius:JOBEEN_CONTROL.buttonRadius,flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:11,backgroundColor:pressed?colors.accent:colors.transparent})}>
    <Ionicons name="time-outline" size={18} color={colors.muted}/>
    <Text numberOfLines={1} style={{color:colors.ink,fontSize:14,flex:1}}>{term}</Text>
    <Ionicons name="arrow-up-outline" size={17} color={colors.muted}/>
   </Pressable>)}
  </View>}
  <ScrollView ref={filterScrollRef} horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always"
   removeClippedSubviews={false} style={{flexGrow:0,height:52,minHeight:52}}
   onLayout={event=>{filterViewportWidth.current=event.nativeEvent.layout.width;requestAnimationFrame(()=>centerFilter(kind,false));}}
   onContentSizeChange={width=>{filterContentWidth.current=width;requestAnimationFrame(()=>centerFilter(kind,false));}}
   contentContainerStyle={{paddingHorizontal:12,paddingVertical:2,alignItems:"center",gap:6}}>
   {SEARCH_KINDS.map(option=><Pressable key={option}
    accessibilityRole="button" accessibilityState={{selected:kind===option}}
    onLayout={event=>{filterPositions.current[option]={x:event.nativeEvent.layout.x,width:event.nativeEvent.layout.width};}}
    onPress={()=>{
     setKind(option);setViewMode("list");setShowRecent(false);invalidateResults();
     centerFilter(option,true);
    }}
    style={{height:48,minHeight:48,flexShrink:0,minWidth:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
    <View pointerEvents="none" style={{minHeight:34,justifyContent:"center",paddingHorizontal:12,borderRadius:17,backgroundColor:kind===option?colors.ink:colors.paper,borderWidth:1,borderColor:kind===option?colors.ink:colors.line}}>
     <Text numberOfLines={1} style={{fontSize:type.segmented,lineHeight:lineHeight.segmented,includeFontPadding:true,textAlignVertical:"center",color:kind===option?colors.paper:colors.ink,fontWeight:kind===option?"600":"500"}}>{searchKindLabel(option)}</Text>
    </View>
   </Pressable>)}
  </ScrollView>
  <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={[pageLayout,{paddingBottom:100}]}>
   {!mediaKind?<>
    <Text style={s.h3}>{effectiveKind==="Todo"?"Busca en todas las cuentas de Jobin":effectiveKind==="Personas"?"Encuentra personas por nombre, usuario o ciudad":effectiveKind==="Empresas"?"Encuentra empresas por sector, servicio y ciudad":"Encuentra profesionales por profesión, especialidad y ciudad"}</Text>
    <Text style={s.muted}>{effectiveKind==="Todo"?"Busca personas, profesionales y negocios por nombre, usuario, profesión o ciudad.":effectiveKind==="Personas"?"Usuarios que no han agregado ninguna profesión a su JCard. Pueden ver videos, streams y buscar profesionales.":"Describe lo que necesitas: «Técnico de aire acondicionado especializado en VRF en Miami»."}</Text>
    <TextInput accessibilityLabel="Ciudad" value={city} onChangeText={value=>{setCity(value);invalidateResults();}} placeholder="Ciudad (opcional si la escribiste arriba)" placeholderTextColor={colors.muted} style={s.formInput}/>
    {effectiveKind!=="Personas"&&effectiveKind!=="Todo"&&<TextInput accessibilityLabel="Especialidad" value={specialty} onChangeText={value=>{setSpecialty(value);invalidateResults();}} placeholder="Especialidad (opcional, ej. VRF)" placeholderTextColor={colors.muted} style={s.formInput}/>}
    <Button title={effectiveKind==="Todo"?"Buscar en todo":effectiveKind==="Personas"?"Buscar personas":effectiveKind==="Empresas"?"Buscar empresas":"Buscar profesionales"} busy={loading} busyLabel="Buscando…" onPress={()=>void runSearch()}/>
    {effectiveKind!=="Personas"&&effectiveKind!=="Todo"&&<Text style={s.muted}>Primero coincidencia con tu búsqueda; después credenciales y reconocimientos verificados. Las cuentas personales no tienen puntuación por estrellas.</Text>}
    {loading&&<JobinLoadingIndicator size={24} label="Buscando resultados"/>}
    {!!error&&<PageState kind="error" message={error}/>}
    {searched&&!loading&&!error&&<Text style={s.muted}>{effectiveKind==="Todo"?allAccounts.length:effectiveKind==="Personas"?people.length:displayedResults.length} resultados encontrados</Text>}
    {effectiveKind==="Todo"&&allAccounts.map(account=><Pressable key={account.id} accessibilityRole="button" accessibilityLabel={"Ver perfil de "+account.name} onPress={()=>void openProfile(account.id)} style={{flexDirection:"row",alignItems:"center",paddingVertical:12,gap:12,borderBottomWidth:1,borderBottomColor:colors.line}}>
      <PublicProfileAvatar userId={account.id} name={account.name} size={44} framed={false} respectJCardVisibility/>
      <View style={{flex:1,gap:3}}><Text style={{color:colors.ink,fontSize:type.body,fontWeight:"600"}} numberOfLines={1}>{account.name}</Text><Text style={s.muted} numberOfLines={1}>@{account.handle||"usuario"} · {account.account_type==="company"?"Empresa":account.account_type==="professional"?"Profesional":"Persona"}</Text>{!!account.profession&&<Text style={s.muted} numberOfLines={1}>{account.profession}</Text>}</View>
      <Text style={{fontSize:22,color:colors.muted}}>›</Text>
    </Pressable>)}
    {effectiveKind==="Personas"&&people.map(person=><Pressable key={person.id} accessibilityRole="button" accessibilityLabel={"Ver perfil de "+person.name} onPress={()=>void openProfile(person.id)} style={{flexDirection:"row",alignItems:"center",paddingVertical:12,gap:12,borderBottomWidth:1,borderBottomColor:colors.line}}>
      <PublicProfileAvatar userId={person.id} name={person.name} size={44} framed={false} respectJCardVisibility/><View style={{flex:1,gap:3}}><Text style={{color:colors.ink,fontSize:type.body,fontWeight:"600"}} numberOfLines={1}>{person.name}</Text><Text style={s.muted} numberOfLines={1}>@{person.handle||"usuario"} · Persona</Text></View><Text style={{fontSize:22,color:colors.muted}}>›</Text>
    </Pressable>)}
    {effectiveKind!=="Personas"&&effectiveKind!=="Todo"&&displayedResults.map(person=><Pressable key={person.id+":"+person.profession_code} accessibilityRole="button" accessibilityLabel={"Ver perfil de "+person.name} onPress={()=>void openProfile(person.id)} style={{flexDirection:"row",alignItems:"center",paddingVertical:12,gap:12,borderBottomWidth:1,borderBottomColor:colors.line}}>
      <PublicProfileAvatar userId={person.id} name={person.name} size={44} framed={false} respectJCardVisibility/><View style={{flex:1,gap:3}}><Text style={{color:colors.ink,fontSize:type.body,fontWeight:"600"}} numberOfLines={1}>{person.name}</Text><Text style={s.muted} numberOfLines={1}>@{person.handle||"usuario"}</Text><Text style={s.muted} numberOfLines={1}>{person.profession}</Text></View><Text style={{fontSize:22,color:colors.muted}}>›</Text>
    </Pressable>)}
    {searched&&!loading&&!error&&(effectiveKind==="Todo"?allAccounts.length===0:effectiveKind==="Personas"?people.length===0:displayedResults.length===0)&&<PageState kind="empty" message="No encontramos perfiles que coincidan. Prueba otra ciudad o una especialidad más amplia."/>}
   </>:<>
    {!!error&&<PageState kind="error" message={error}/>}
    {effectiveKind==="JAcademy"?<>
     <Text style={s.muted}>JAcademy · Cursos</Text>
     {courses.length===0&&<PageState kind="empty" message={emptyMediaSearchMessage(effectiveKind)}/>}
    </>:effectiveKind==="Flashes"?<>
    <Text style={s.muted}>{videoDemoEnabled?(query?"Resultados de Flashes de ejemplo":"Explorar Flashes de ejemplo"):"Flashes"}</Text>
    {posts.length===0&&<PageState kind="empty" message={emptyMediaSearchMessage(effectiveKind)}/>}
    {posts.map(post=><Pressable key={post.postId} accessibilityRole="button" onPress={()=>router.replace({pathname:"/videos",params:{post:post.postId}})} style={{flexDirection:"row",gap:14,alignItems:"center",paddingVertical:12,borderBottomWidth:1,borderBottomColor:colors.line}}>
     <Avatar uri={post.avatar} name={post.author} size={44} framed={false}/><View style={{flex:1,gap:5}}><Text style={s.h3}>@{post.handle}</Text><Text style={s.muted} numberOfLines={2}>{post.caption}</Text></View>
    </Pressable>)}
   </>:<>
    <Text style={s.muted}>{videoDemoEnabled?(query?"Resultados de transmisiones de ejemplo":"Explorar transmisiones de ejemplo"):"Transmisiones"}</Text>
    {streams.length===0&&<PageState kind="empty" message={emptyMediaSearchMessage(effectiveKind)}/>}
    {streams.map(room=><Pressable key={room.id} accessibilityRole="button" onPress={()=>router.replace({pathname:"/stream/[id]",params:{id:room.id}})} style={{flexDirection:"row",gap:14,alignItems:"center",paddingVertical:12,borderBottomWidth:1,borderBottomColor:colors.line}}>
     <Avatar uri={room.avatar} name={room.host} size={44} framed={false}/><View style={{flex:1,gap:5}}><Text style={s.h3}>{room.title}</Text><Text style={s.muted}>{room.host} · {room.city} · DEMO</Text></View>
    </Pressable>)}
   </>}
   </>}
  </ScrollView>
 </SafeAreaView>;
}

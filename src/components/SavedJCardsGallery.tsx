import {Ionicons} from "@expo/vector-icons";
import {router,useFocusEffect} from "expo-router";
import {useCallback,useMemo,useRef,useState} from "react";
import {assertMessageScope,captureMessageScope,type MessageScope} from "../lib/message-session";
import {ActivityIndicator,Alert,Modal,Pressable,ScrollView,Text,TextInput,View} from "react-native";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {businessCategoryArt} from "../lib/business-category-art";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {JOBEEN_CONTROL,PROFILE_CONTROL_RHYTHM,profileActionSurface} from "../theme/control-metrics";
import {walletCategory,walletGroups,walletResults,walletHighlights,walletPrivateGroups,walletLabels,type WalletOrder} from "../lib/jcard-wallet";
import {listSavedJCards,removeSavedJCard,setSavedJCardFavorite,updateWalletDetails,recordWalletOpen,moveWalletCard,type SavedJCard} from "../lib/saved-jcards";

/** Saved JCards point to visible public profiles, never to stale contact snapshots. */
export function SavedJCardsGallery({owner}:{owner:string}){
 const {theme}=useTheme();const colors=jobeenTokens(theme);
 const {type:ty,lineHeight:lh}=useRoyalHiveTypography();
 const [category,setCategory]=useState("");const [order,setOrder]=useState<WalletOrder>("recent");
 const [privateGroup,setPrivateGroup]=useState("");
 const [edit,setEdit]=useState<{item:SavedJCard;scope:MessageScope;generation:number}|null>(null);
 const [note,setNote]=useState("");const [groupText,setGroupText]=useState("");const [tagText,setTagText]=useState("");const [editError,setEditError]=useState("");
 const [sortOpen,setSortOpen]=useState(false);
 const [viewport,setViewport]=useState(0);const [browse,setBrowse]=useState(false);
 const cardWidth=Math.max(0,Math.min(340,viewport-26));
 const [items,setItems]=useState<SavedJCard[]>([]);
 const [query,setQuery]=useState("");
 const [filter,setFilter]=useState<"all"|"favorites">("all");
 const [loading,setLoading]=useState(true);
 const [error,setError]=useState("");
 const [busy,setBusy]=useState("");
 const scopeRef=useRef<MessageScope|null>(null),revision=useRef(0),activeRef=useRef(false),busyRef=useRef(false);
 const [ready,setReady]=useState(false);
 const refresh=useCallback(async(expected?:MessageScope)=>{
  const generation=++revision.current;
  const valid=()=>activeRef.current&&revision.current===generation;
  setItems([]);setReady(false);setLoading(true);setError("");
  try{
   const scope=await captureMessageScope(expected??scopeRef.current??undefined);
   if(scope.owner!==owner||!valid())return;
   scopeRef.current=scope;
   const next=await listSavedJCards(owner,scope);
   await assertMessageScope(scope);
   if(valid()){setItems(next);setReady(true);}
  }catch(e){if(valid()){setItems([]);setError("No pudimos cargar tus JCards. Vuelve a intentarlo.");}}
  finally{if(valid())setLoading(false);}
 },[owner]);
 useFocusEffect(useCallback(()=>{
  activeRef.current=true;scopeRef.current=null;setQuery("");setFilter("all");setCategory("");setPrivateGroup("");setOrder("recent");setBrowse(false);setEdit(null);setSortOpen(false);void refresh();
  return()=>{activeRef.current=false;revision.current++;scopeRef.current=null;setReady(false);setItems([]);setEdit(null);setNote("");setGroupText("");setTagText("");setEditError("");setSortOpen(false);};
 },[refresh]));
 const groups=useMemo(()=>ready?walletGroups(items):[],[items,ready]);
 const privateGroups=useMemo(()=>ready?walletPrivateGroups(items):[],[items,ready]);
 const visible=useMemo(()=>ready?walletResults(items,{query,category,filter,order,privateGroup}):[],[items,query,category,filter,order,privateGroup,ready]);
 const highlights=useMemo(()=>ready?walletHighlights(items):[],[items,ready]);
 const overview=!browse&&!query.trim()&&!category&&!privateGroup&&filter==="all"&&order==="recent";
 const validAction=(item:SavedJCard,scope:MessageScope)=>activeRef.current&&scopeRef.current===scope&&scope.owner===owner&&ready&&items.some(row=>row.targetId===item.targetId&&row.side===item.side);
 const mutate=async(item:SavedJCard,scope:MessageScope,operation:"favorite"|"remove")=>{
  if(busyRef.current||!validAction(item,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{
   await captureMessageScope(scope);
   if(!validAction(item,scope))return;
   if(operation==="favorite")await setSavedJCardFavorite(item.targetId,item.side,!item.favorite,owner,scope);
   else await removeSavedJCard(item.targetId,item.side,owner,scope);
   if(activeRef.current&&scopeRef.current===scope)await refresh(scope);
  }catch(e){if(activeRef.current&&scopeRef.current===scope){setItems([]);setReady(false);setError(e instanceof Error?e.message:"No se pudo actualizar la tarjeta.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const changeFavorite=(item:SavedJCard)=>{const scope=scopeRef.current;if(scope)void mutate(item,scope,"favorite");};
 const confirmRemove=(item:SavedJCard)=>{
  const scope=scopeRef.current;if(!scope||!validAction(item,scope))return;
  const generation=revision.current;
  Alert.alert("Quitar JCard","¿Quitar esta tarjeta de tu colección?",[{text:"Cancelar",style:"cancel"},{text:"Quitar",style:"destructive",onPress:()=>{if(revision.current===generation)void mutate(item,scope,"remove");}}]);
 };
 const openCard=async(item:SavedJCard)=>{
  const scope=scopeRef.current,generation=revision.current;
  if(!scope||!item.available||!validAction(item,scope))return;
  if(busyRef.current)return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;const allowed=await recordWalletOpen(item,owner,scope);if(revision.current===generation&&validAction(item,scope)){if(allowed)router.push({pathname:"/jcard",params:{user:item.targetId,card:item.side}});else await refresh(scope);}}
  catch{if(activeRef.current&&scopeRef.current===scope){setItems([]);setReady(false);setError("No pudimos abrir la JCard. Vuelve a intentarlo.");}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const startEdit=(item:SavedJCard)=>{
  const scope=scopeRef.current;if(!scope||!validAction(item,scope)||busyRef.current)return;
  setNote(item.note??"");setGroupText((item.groups??[]).join(", "));setTagText((item.tags??[]).join(", "));setEditError("");setEdit({item,scope,generation:revision.current});
 };
 const saveEdit=async()=>{
  if(!edit||busyRef.current||revision.current!==edit.generation||!validAction(edit.item,edit.scope))return;
  const {item,scope,generation}=edit;
  let details:{note:string;groups:string[];tags:string[]};
  try{details={note:note.trim(),groups:walletLabels(groupText),tags:walletLabels(tagText)};if(details.note.length>500)throw Error("La nota admite hasta 500 caracteres.");}
  catch(e){setEditError(e instanceof Error?e.message:"Revisa los campos.");return;}
  busyRef.current=true;setBusy(item.targetId+item.side);setEditError("");
  try{
   await captureMessageScope(scope);
   if(revision.current!==generation||!validAction(item,scope))return;
   await updateWalletDetails(item,details,owner,scope);
   if(revision.current===generation&&validAction(item,scope)){setEdit(null);setNote("");setGroupText("");setTagText("");await refresh(scope);}
  }catch{if(revision.current===generation&&activeRef.current&&scopeRef.current===scope)setEditError("No se guardaron los cambios. Vuelve a intentarlo.");}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const move=async(item:SavedJCard,direction:-1|1)=>{
  const scope=scopeRef.current,generation=revision.current;
  if(!scope||busyRef.current||!validAction(item,scope))return;
  busyRef.current=true;setBusy(item.targetId+item.side);
  try{await captureMessageScope(scope);if(revision.current!==generation||!validAction(item,scope))return;await moveWalletCard(item,direction,owner,scope);if(revision.current===generation&&validAction(item,scope))await refresh(scope);}
  catch{if(activeRef.current&&scopeRef.current===scope){setError("No se pudo cambiar el orden. Vuelve a intentarlo.");setReady(false);setItems([]);}}
  finally{busyRef.current=false;if(activeRef.current)setBusy("");}
 };
 const manual=order==="manual"&&!query.trim()&&!category&&!privateGroup&&filter==="all";
 const orders:readonly {id:WalletOrder;label:string}[]=[{id:"recent",label:"Guardadas recientemente"},{id:"used",label:"Más utilizadas"},{id:"favorite",label:"Favoritas primero"},{id:"name",label:"Nombre A–Z"},{id:"manual",label:"Mi orden"}];
 const chip=(label:string,selected:boolean,onPress:()=>void)=><Pressable key={label} accessibilityRole="button" accessibilityState={{selected}} onPress={onPress}
  style={{position:"relative",minHeight:JOBEEN_CONTROL.touchTarget,minWidth:JOBEEN_CONTROL.touchTarget,paddingHorizontal:12,paddingVertical:9,alignItems:"center",justifyContent:"center",borderRadius:PROFILE_CONTROL_RHYTHM.actionRadius}}>
  <View pointerEvents="none" accessible={false} style={profileActionSurface(selected?colors.ink:colors.surface,selected?undefined:colors.line)}/>
  <Text style={{fontSize:ty.segmented,lineHeight:lh.segmented,fontWeight:selected?"600":"500",color:selected?colors.surface:colors.ink,textAlign:"center"}}>{label}</Text>
 </Pressable>;
 const tile=(item:SavedJCard,width:number|string)=>{
  const category=walletCategory(item),available=item.available;
  const dark=theme==="light",baseColor=available?(dark?colors.ink:colors.surface):colors.surface;
  const foreground=available&&dark?colors.surface:colors.ink,secondary=available&&dark?colors.silver:colors.ink2;
  const size=typeof width==="number"?{width}: {width:"100%" as const};
  return <View key={item.targetId+item.side} style={{...size,borderRadius:16,backgroundColor:baseColor,borderWidth:1,borderColor:available?colors.outline:colors.line,overflow:"hidden"}}>
   <Pressable accessibilityRole="button" disabled={!item.available} accessibilityLabel={"Abrir "+item.title} onPress={()=>void openCard(item)}
    style={{minHeight:typeof width==="number"?Math.round(width/1.586)-48:118,padding:12,gap:8,justifyContent:"center"}}>
    <View style={{flexDirection:"row",alignItems:"center",gap:8}}>
     <Ionicons name={!available?"eye-off-outline":item.side==="business"?businessCategoryArt(item.subtitle).icon:"person-circle-outline"} size={22} color={foreground}/>
     <Text style={{flex:1,color:secondary,fontSize:ty.micro,lineHeight:lh.micro,fontWeight:"600"}}>{available?category.label+" · "+(item.side==="business"?"Negocio":"Personal"):"No disponible"}</Text>
     {item.favorite&&<Ionicons name="star" size={16} color={colors.yellow}/>}
    </View>
    <Text style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",color:foreground}}>{item.title}</Text>
    <Text style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:secondary}}>{item.subtitle}</Text>
    {!!item.note&&<View style={{flexDirection:"row",gap:6,alignItems:"center"}}><Ionicons name="lock-closed-outline" size={14} color={secondary}/><Text numberOfLines={2} style={{flex:1,fontSize:ty.secondary,lineHeight:lh.secondary,color:secondary}}>{item.note}</Text></View>}
    {!!item.groups?.length&&<Text numberOfLines={2} style={{fontSize:ty.micro,lineHeight:lh.micro,color:secondary}}>{item.groups.join(" · ")}</Text>}
   </Pressable>
   <View style={{borderTopWidth:1,borderTopColor:available&&dark?secondary:colors.line,flexDirection:"row",justifyContent:"flex-end",alignItems:"center",minHeight:48,flexWrap:"wrap"}}>
    {manual&&([-1,1] as const).map(direction=><Pressable key={direction} accessibilityRole="button" accessibilityLabel={direction===-1?"Mover tarjeta arriba":"Mover tarjeta abajo"} disabled={!!busy||(direction===-1?visible[0]===item:visible[visible.length-1]===item)} onPress={()=>void move(item,direction)} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name={direction===-1?"chevron-up":"chevron-down"} color={foreground} size={20}/></Pressable>)}
    <Pressable accessibilityRole="button" accessibilityLabel={"Editar nota y grupos de "+item.title} disabled={!!busy} onPress={()=>startEdit(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="create-outline" size={20} color={foreground}/></Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={item.favorite?"Quitar de favoritas":"Marcar como favorita"} disabled={!!busy} onPress={()=>void changeFavorite(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}>
     <Ionicons name={item.favorite?"star":"star-outline"} size={20} color={item.favorite?colors.yellow:foreground}/>
    </Pressable>
    <Pressable accessibilityRole="button" accessibilityLabel={"Quitar de mis JCards: "+item.title} disabled={!!busy} onPress={()=>confirmRemove(item)} style={{width:48,height:48,justifyContent:"center",alignItems:"center"}}>
     <Ionicons name="trash-outline" size={20} color={foreground}/>
    </Pressable>
   </View>
  </View>;
 };
 return <View style={{gap:PROFILE_CONTROL_RHYTHM.gap}} onLayout={event=>setViewport(event.nativeEvent.layout.width)}>
  <View style={{flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}>
   <Text accessibilityRole="header" style={{flex:1,color:colors.ink,fontSize:ty.pageTitle,lineHeight:lh.pageTitle,fontWeight:"600"}}>Mis JCards</Text>
   <Pressable accessibilityRole="button" accessibilityLabel="Actualizar mis JCards" disabled={loading||!!busy} onPress={()=>void refresh()} style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="refresh-outline" size={20} color={colors.ink}/></Pressable>
  </View>
  <View style={{minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:24,backgroundColor:colors.surface,flexDirection:"row",alignItems:"center",paddingHorizontal:12,gap:8}}>
   <Ionicons name="search-outline" size={18} color={colors.ink2}/>
   <TextInput accessibilityLabel="Buscar en mis JCards" placeholder="Buscar nombre, nota o grupo" placeholderTextColor={colors.ink2}
    value={query} onChangeText={setQuery} style={{flex:1,minWidth:0,minHeight:48,color:colors.ink,fontSize:ty.input,lineHeight:lh.input,paddingVertical:8}}/>
   {!!query&&<Pressable accessibilityRole="button" accessibilityLabel="Limpiar búsqueda" onPress={()=>setQuery("")} style={{minHeight:48,minWidth:48,justifyContent:"center",alignItems:"center"}}><Ionicons name="close" size={18} color={colors.ink}/></Pressable>}
  </View>
  <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8}}>
   {([{key:"all",label:"Todas"},{key:"favorites",label:"Favoritas"}] as const).map(option=>chip(option.label,filter===option.key,()=>{setFilter(option.key);setBrowse(option.key!=="all");setCategory("");setPrivateGroup("");setOrder("recent");}))}
   {chip("Categorías",!!category,()=>{setCategory("");setPrivateGroup("");setFilter("all");setBrowse(true);setOrder("recent");})}
   {chip("Ordenar",order!=="recent",()=>setSortOpen(true))}
  </ScrollView>
  {loading&&<ActivityIndicator color={colors.ink}/>}
  {!!error&&<View style={{gap:8}}><Text accessibilityLiveRegion="polite" style={{color:colors.ink,fontSize:ty.body,lineHeight:lh.body}}>{error}</Text>
   <Pressable accessibilityRole="button" onPress={()=>void refresh()} style={{minHeight:48,justifyContent:"center"}}><Text style={{color:colors.ink,fontWeight:"600"}}>Volver a intentar</Text></Pressable>
  </View>}
  {!loading&&!error&&ready&&items.length===0&&<View style={{borderRadius:16,borderWidth:1,borderColor:colors.line,backgroundColor:colors.surface,padding:20,alignItems:"center",gap:8}}>
   <Ionicons name="wallet-outline" size={30} color={colors.ink}/>
   <Text style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",textAlign:"center",color:colors.ink}}>Todavía no guardaste ninguna JCard</Text>
   <Text style={{fontSize:ty.body,lineHeight:lh.body,textAlign:"center",color:colors.ink2}}>Guarda una JCard desde las opciones de un perfil público.</Text>
  </View>}
  {!loading&&!error&&ready&&items.length>0&&overview&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,fontWeight:"600",color:colors.ink}}>{items.some(i=>i.available&&(i.openCount??0)>0)?"Favoritas y más utilizadas":items.some(i=>i.favorite&&i.available)?"Favoritas y recientes":"Guardadas recientemente"}</Text>
   {cardWidth>0&&<ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={cardWidth+8} decelerationRate="fast" keyboardShouldPersistTaps="handled" contentContainerStyle={{gap:8,alignItems:"stretch",paddingRight:8}}>
    {highlights.map(item=>tile(item,cardWidth))}
   </ScrollView>}
   <Pressable accessibilityRole="button" onPress={()=>setBrowse(true)} style={{minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"space-between"}}><Text style={{fontSize:ty.action,lineHeight:lh.action,color:colors.ink,fontWeight:"500"}}>Ver todas ({items.length})</Text><Ionicons name="chevron-forward" size={18} color={colors.ink}/></Pressable>
  </View>}
  {!loading&&!error&&ready&&groups.length>0&&!query.trim()&&filter==="all"&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,color:colors.ink,fontWeight:"600"}}>Mis categorías</Text>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>
    {groups.map(group=><Pressable key={group.key} accessibilityRole="button" accessibilityState={{selected:category===group.key}} accessibilityLabel={group.label+", "+group.count+" JCards"} onPress={()=>{setCategory(c=>c===group.key?"":group.key);setPrivateGroup("");setBrowse(true);}}
     style={{width:viewport>8?(viewport-8)/2:"100%",minHeight:48,padding:10,borderRadius:12,borderWidth:1,borderColor:category===group.key?colors.outline:colors.line,backgroundColor:category===group.key?colors.cream:colors.surface,flexDirection:"row",alignItems:"center",gap:8}}>
     <Ionicons name={group.icon} size={18} color={colors.ink}/>
     <View style={{flex:1,minWidth:0}}><Text style={{fontSize:ty.action,lineHeight:lh.action,color:colors.ink,fontWeight:"600"}}>{group.label}</Text><Text style={{fontSize:ty.micro,lineHeight:lh.micro,color:colors.ink2}}>{group.count} {group.count===1?"JCard":"JCards"}</Text></View>
     <Ionicons name="chevron-forward" size={14} color={colors.ink2}/>
    </Pressable>)}
   </View>
  </View>}
  {!loading&&!error&&ready&&privateGroups.length>0&&!query.trim()&&filter==="all"&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,color:colors.ink,fontWeight:"600"}}>Mis grupos privados</Text>
   <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{privateGroups.map(group=>chip(group.label+" ("+group.count+")",privateGroup===group.key,()=>{setPrivateGroup(p=>p===group.key?"":group.key);setCategory("");setBrowse(true);}))}</View>
  </View>}
  {!loading&&!error&&ready&&items.length>0&&!overview&&<View style={{gap:8}}>
   <Text accessibilityRole="header" style={{fontSize:ty.sectionTitle,lineHeight:lh.sectionTitle,color:colors.ink,fontWeight:"600"}}>{privateGroup?privateGroups.find(g=>g.key===privateGroup)?.label??"Grupo":category?groups.find(g=>g.key===category)?.label??"Categoría":filter==="favorites"?"Favoritas":orders.find(o=>o.id===order)?.label??"JCards"} ({visible.length})</Text>
   {manual&&<Text style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:colors.ink2}}>Usa las flechas para mover las tarjetas. El orden se guarda en tu cuenta.</Text>}
   {visible.length===0?<Text style={{color:colors.ink2,fontSize:ty.body,lineHeight:lh.body}}>No hay JCards con estos filtros.</Text>:visible.map(item=>tile(item,"100%"))}
  </View>}
  <Modal visible={!!edit&&ready} transparent animationType="none" onRequestClose={()=>{if(!busyRef.current)setEdit(null);}}>
   <View style={{flex:1,backgroundColor:colors.uploadScrim,justifyContent:"center",padding:16}}>
    <ScrollView keyboardShouldPersistTaps="handled" style={{maxHeight:"90%",backgroundColor:colors.surface,borderRadius:20}} contentContainerStyle={{padding:16,gap:12}}>
     <Text accessibilityRole="header" style={{fontSize:ty.modalTitle,lineHeight:lh.modalTitle,fontWeight:"600",color:colors.ink}}>Organizar JCard</Text>
     <Text style={{fontSize:ty.secondary,lineHeight:lh.secondary,color:colors.ink2}}>Solo tú puedes ver estas notas y grupos.</Text>
     <Text style={{fontSize:ty.action,color:colors.ink,fontWeight:"600"}}>Nota privada</Text>
     <TextInput accessibilityLabel="Nota privada" value={note} onChangeText={setNote} multiline maxLength={500} placeholder="Ej. Recomendado por mi hermana" placeholderTextColor={colors.ink2} style={{minHeight:96,textAlignVertical:"top",borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,fontSize:ty.input,color:colors.ink}}/>
     <Text style={{fontSize:ty.action,color:colors.ink,fontWeight:"600"}}>Grupos</Text>
     <TextInput accessibilityLabel="Grupos privados separados por comas" value={groupText} onChangeText={setGroupText} maxLength={400} placeholder="Mi casa, Trabajo" placeholderTextColor={colors.ink2} style={{minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,fontSize:ty.input,color:colors.ink}}/>
     {privateGroups.length>0&&<View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{privateGroups.map(g=>chip(g.label,groupText.split(",").some(x=>x.trim().toLocaleLowerCase("es")===g.label.toLocaleLowerCase("es")),()=>setGroupText(value=>value.split(",").some(x=>x.trim().toLocaleLowerCase("es")===g.label.toLocaleLowerCase("es"))?value.split(",").filter(x=>x.trim().toLocaleLowerCase("es")!==g.label.toLocaleLowerCase("es")).join(", "):[value.trim(),g.label].filter(Boolean).join(", "))))}</View>}
     <Text style={{fontSize:ty.action,color:colors.ink,fontWeight:"600"}}>Etiquetas</Text>
     <TextInput accessibilityLabel="Etiquetas privadas separadas por comas" value={tagText} onChangeText={setTagText} maxLength={400} placeholder="Confianza, Urgencias" placeholderTextColor={colors.ink2} style={{minHeight:48,borderWidth:1,borderColor:colors.line,borderRadius:12,padding:12,fontSize:ty.input,color:colors.ink}}/>
     <Text style={{fontSize:ty.micro,color:colors.ink2}}>Separa nombres con comas. Hasta 8 grupos y 8 etiquetas.</Text>
     {!!editError&&<Text accessibilityLiveRegion="polite" style={{fontSize:ty.body,color:colors.ink}}>{editError}</Text>}
     <View style={{flexDirection:"row",gap:8,justifyContent:"flex-end"}}><Pressable accessibilityRole="button" disabled={!!busy} onPress={()=>setEdit(null)} style={{minHeight:48,padding:12,justifyContent:"center"}}><Text style={{fontSize:ty.action,color:colors.ink}}>Cancelar</Text></Pressable><Pressable accessibilityRole="button" disabled={!!busy} onPress={()=>void saveEdit()} style={{minHeight:48,padding:12,borderRadius:12,justifyContent:"center",backgroundColor:colors.ink}}><Text style={{fontSize:ty.action,fontWeight:"600",color:colors.surface}}>Guardar</Text></Pressable></View>
    </ScrollView>
   </View>
  </Modal>
  <Modal visible={sortOpen&&ready} transparent animationType="none" onRequestClose={()=>setSortOpen(false)}>
   <View style={{flex:1,justifyContent:"flex-end",backgroundColor:colors.uploadScrim,padding:16}}>
    <View style={{borderRadius:20,padding:16,gap:8,backgroundColor:colors.surface}}>
     <Text accessibilityRole="header" style={{fontSize:ty.modalTitle,lineHeight:lh.modalTitle,color:colors.ink,fontWeight:"600"}}>Ordenar JCards</Text>
     {orders.map(option=><Pressable key={option.id} accessibilityRole="button" accessibilityState={{selected:order===option.id}} onPress={()=>{setOrder(option.id);setBrowse(true);setSortOpen(false);if(option.id==="manual"){setQuery("");setFilter("all");setPrivateGroup("");setCategory("");}}} style={{minHeight:48,flexDirection:"row",alignItems:"center",justifyContent:"space-between",gap:8}}><Text style={{fontSize:ty.action,color:colors.ink,flex:1}}>{option.label}</Text>{order===option.id&&<Ionicons name="checkmark" size={20} color={colors.ink}/>}</Pressable>)}
     <Pressable accessibilityRole="button" onPress={()=>setSortOpen(false)} style={{minHeight:48,justifyContent:"center"}}><Text style={{fontSize:ty.action,color:colors.ink}}>Cancelar</Text></Pressable>
    </View>
   </View>
  </Modal>
 </View>;
}

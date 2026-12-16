import { useTheme } from "../../state/ThemeProvider";
import { useEffect,useRef,useState } from "react";
import { Animated,AppState,KeyboardAvoidingView,Platform,ScrollView,Share,Text,TextInput,View } from "react-native";
import { router,useLocalSearchParams } from "expo-router";
import { useIsFocused } from "@react-navigation/native";
import { useVideoPlayer,VideoView } from "expo-video";
import { StatusBar } from "expo-status-bar";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Avatar,BottomSheet,IconButton } from "../../components/social-ui";
import {LiveViewerFrame} from "../../components/LiveViewerFrame";
import {QuoteRequestSheet} from "../../components/QuoteRequestsWorkspace";
import { Button,useUi } from "../../components/ui";
import { LIVE_STREAMS } from "../../lib/streams";
import {videoDemoAsset,videoDemoEnabled} from "../../lib/video-demo-runtime";
import { bindPlaybackLifecycle } from "../../lib/playback-lifecycle";
import { formatCount } from "../../lib/feed";
import { useSocial } from "../../state/SocialProvider";
import { useApp } from "../../state/AppProvider";
function FloatingHeart({done,color}:{done:()=>void;color:string}){
 const p=useRef(new Animated.Value(0)).current;const end=useRef(done).current;
 useEffect(()=>{const animation=Animated.timing(p,{toValue:1,duration:1400,useNativeDriver:true,isInteraction:false});animation.start(({finished})=>{if(finished)end();});return()=>animation.stop();},[p,end]);
 return <Animated.View pointerEvents="none" style={{position:"absolute",right:25,bottom:90,opacity:p.interpolate({inputRange:[0,.75,1],outputRange:[1,1,0]}),transform:[{translateY:p.interpolate({inputRange:[0,1],outputRange:[0,-230]})},{translateX:p.interpolate({inputRange:[0,.5,1],outputRange:[0,-25,10]})},{scale:p.interpolate({inputRange:[0,1],outputRange:[.7,1.3]})}]}}><Ionicons name="heart" size={32} color={color}/></Animated.View>;
}
function Room({room}:{room:typeof LIVE_STREAMS[number]}){
 const {s,colors}=useUi();const {theme}=useTheme();const inset=useSafeAreaInsets();const focused=useIsFocused();const {name}=useApp();const social=useSocial();
 const [draft,setDraft]=useState("");const [gift,setGift]=useState(false);const [quoteOpen,setQuoteOpen]=useState(false);const [notice,setNotice]=useState("");const [muted,setMuted]=useState(true);
 const [hearts,setHearts]=useState<number[]>([]);const nextHeart=useRef(0);const chat=useRef<ScrollView>(null);
 const player=useVideoPlayer(videoDemoAsset,p=>{p.loop=true;p.muted=true;});const [error,setError]=useState("");
 const following=social.following.includes(room.hostId);const messages=social.roomMessages[room.id]||[];
 useEffect(()=>bindPlaybackLifecycle(player,focused&&!quoteOpen,AppState.currentState,listener=>{
 const subscription=AppState.addEventListener("change",listener);
 return()=>subscription.remove();
 }),[focused,player,quoteOpen]);
 useEffect(()=>{if(!focused)setQuoteOpen(false);},[focused]);
 useEffect(()=>{player.muted=muted;},[muted,player]);
 useEffect(()=>{const sub=player.addListener("statusChange",event=>{if(event.status==="error")setError("No se pudo cargar el video de demostración.");});return()=>sub.remove();},[player]);
 function send(){if(!draft.trim())return;social.sendRoomMessage(room.id,name||"Tú",draft);setDraft("");setNotice("Tu mensaje solo se ve en esta sesión de demostración.");}
 function heart(){social.sendRoomHeart(room.id);const id=++nextHeart.current;setHearts(items=>[...items.slice(-7),id]);}
 async function share(){try{await Share.share({message:"Vista previa de demostración de Jobin (solo desarrollo)."});}catch{setNotice("No se puede compartir desde este dispositivo.");}}
 return <KeyboardAvoidingView style={{flex:1,backgroundColor:colors.paper}} behavior={Platform.OS==="ios"?"padding":undefined}>
 {focused&&<StatusBar style={theme==="dark"?"light":"dark"}/>}
 <LiveViewerFrame video={<VideoView player={player} style={{position:"absolute",inset:0}} contentFit="cover" nativeControls={false} surfaceType="textureView" pointerEvents="none"/>}>
 <View style={{position:"absolute",top:inset.top+8,left:14,right:10,flexDirection:"row",alignItems:"center",gap:8}}>
 <View style={{flexDirection:"row",alignItems:"center",gap:8,backgroundColor:colors.mediaChip,borderRadius:28,padding:5,paddingRight:10,flex:1}}>
 <Avatar uri={room.avatar} name={room.host} size={36}/><View style={{flex:1}}><Text numberOfLines={1} style={{color:colors.mediaText,fontSize:12,fontWeight:"700"}}>{room.host}</Text><Text style={{color:colors.mediaSubtle,fontSize:10}}>{formatCount(room.viewers)} espectadores de ejemplo</Text></View>
 <IconButton icon={following?"checkmark":"add"} label={following?"Dejar de seguir al anfitrión":"Seguir al anfitrión"} onPress={()=>social.toggleFollow(room.hostId)} size={20} color={colors.mediaText} background={colors.mediaFollow}/>
 </View>
 <IconButton icon={muted?"volume-mute-outline":"volume-high-outline"} label={muted?"Activar sonido":"Silenciar"} onPress={()=>setMuted(!muted)} color={colors.mediaText}/>
 <IconButton icon="close" label="Salir de la sala" onPress={()=>router.canGoBack()?router.back():router.replace("/streams")} color={colors.mediaText}/>
 </View>
 <View style={{position:"absolute",top:inset.top+79,left:18,right:18,gap:6}}><Text style={{fontSize:10,color:colors.mediaText,letterSpacing:1,fontWeight:"800"}}>DEMONSTRACIÓN · VIDEO GRABADO</Text><Text numberOfLines={2} style={{fontSize:19,color:colors.mediaText,fontWeight:"700"}}>{room.title}</Text>{!!error&&<Text style={{color:colors.mediaText,backgroundColor:colors.mediaCaption,padding:10}}>{error}</Text>}</View>
 <View style={{position:"absolute",bottom:inset.bottom+88,left:16,right:68,gap:9}}>
 {!!notice&&<Text accessibilityLiveRegion="polite" style={{color:colors.mediaText,fontSize:11,lineHeight:16,backgroundColor:colors.mediaCaption,padding:9,borderRadius:10}}>{notice}</Text>}
 <ScrollView ref={chat} style={{maxHeight:180}} onContentSizeChange={()=>chat.current?.scrollToEnd({animated:true})} contentContainerStyle={{gap:9}}>
 <Text style={{alignSelf:"flex-start",color:colors.mediaHint,fontSize:11,padding:9,backgroundColor:colors.mediaWelcome,borderRadius:15}}>Estás en la sala de demostración de {room.host.split(" ")[0]}.</Text>
 {[{id:"demo-1",author:"Jobin",text:"Así se ve el proceso. Esta conversación es de ejemplo."},{id:"demo-2",author:"Comunidad de ejemplo",text:"¿Qué te gustaría aprender sobre este trabajo?"},...messages].map(message=><View key={message.id} style={{paddingVertical:7,paddingHorizontal:10,backgroundColor:colors.mediaChat,borderRadius:12}}><Text style={{fontSize:12,lineHeight:18,color:colors.mediaText}}><Text style={{fontWeight:"800"}}>{message.author} </Text>{message.text}</Text></View>)}
 </ScrollView>
 <Button title="Ver ejemplo de solicitud" secondary onPress={()=>setQuoteOpen(true)}/>
 </View>
 <View style={{position:"absolute",bottom:Math.max(inset.bottom,12),left:12,right:8,flexDirection:"row",alignItems:"center",gap:4}}>
 <TextInput accessibilityLabel="Comentar en la sala de demostración" placeholder="Escribe un comentario…" placeholderTextColor={colors.mediaSubtle} value={draft} onChangeText={setDraft} maxLength={500} onSubmitEditing={send} returnKeyType="send" style={{flex:1,minWidth:60,minHeight:46,borderRadius:25,paddingHorizontal:15,backgroundColor:colors.mediaInput,color:colors.mediaText,borderWidth:1,borderColor:colors.mediaInputLine}}/>
 {!!draft.trim()&&<IconButton icon="send" label="Enviar comentario" color={colors.mediaText} onPress={send}/>}
 <IconButton icon="gift-outline" label="Ver reacción de ejemplo" color={colors.reaction} onPress={()=>setGift(true)}/>
 <IconButton icon="arrow-redo-outline" label="Compartir aviso de demostración" color={colors.mediaText} onPress={()=>void share()}/>
 <View style={{alignItems:"center"}}><IconButton icon="heart" label="Enviar un corazón" color={colors.reaction} onPress={heart}/><Text style={{color:colors.mediaText,fontSize:9,position:"absolute",bottom:-4}}>{social.roomHearts[room.id]||0}</Text></View>
 </View>
 {hearts.map(id=><FloatingHeart key={id} color={colors.reaction} done={()=>setHearts(items=>items.filter(item=>item!==id))}/>)}
 {focused&&quoteOpen&&<QuoteRequestSheet source="live" recipient={room.host} onClose={()=>setQuoteOpen(false)}/>}
 <BottomSheet visible={gift} onClose={()=>setGift(false)} title="Reacción de ejemplo"><View style={{paddingVertical:28,gap:20,alignItems:"center"}}><Ionicons name="gift-outline" size={54} color={colors.ink}/><Text style={[s.h3,{textAlign:"center"}]}>Envía una muestra de apoyo.</Text><Text style={s.muted}>Es solo una reacción. No se usa dinero ni créditos.</Text><Button title="Enviar reacción de ejemplo" onPress={()=>{setGift(false);heart();setNotice("Enviaste una reacción de ejemplo. No se hizo ningún pago.");}}/></View></BottomSheet>
 </LiveViewerFrame></KeyboardAvoidingView>;
}
export default function StreamRoom(){
 const {id}=useLocalSearchParams<{id:string}>();const room=LIVE_STREAMS.find(item=>item.id===id);const {s}=useUi();
 if(!videoDemoEnabled||!room)return <View style={[s.screen,{justifyContent:"center",padding:16}]}><View style={{width:"100%",maxWidth:480,alignSelf:"center"}}><Text accessibilityRole="header" style={[s.h3,{textAlign:"center",marginBottom:12}]}>Esta sala no está disponible.</Text><Button secondary title="Volver a Transmisiones" onPress={()=>router.replace("/streams")}/></View></View>;
 return <Room room={room}/>;
}

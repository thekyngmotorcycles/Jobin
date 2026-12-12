import { useLocalSearchParams } from "expo-router";
import {useEffect,useState} from "react";
import {useIsFocused} from "@react-navigation/native";
import {QuoteRequestSheet} from "../../components/QuoteRequestsWorkspace";
import { Pressable, Text, View } from "react-native";
import { Avatar } from "../../components/social-ui";
import { Button, Screen, useUi } from "../../components/ui";
import { FEED_POSTS } from "../../lib/feed";
import {videoDemoEnabled} from "../../lib/video-demo-runtime";
import { professionals } from "../../lib/data";
import { useSocial } from "../../state/SocialProvider";

export default function CreatorProfile(){
 const {id}=useLocalSearchParams<{id:string}>();
 const {s,colors}=useUi();const social=useSocial();
 const [quoteOpen,setQuoteOpen]=useState(false);
 const focused=useIsFocused();
 useEffect(()=>{setQuoteOpen(false);},[id,focused]);
 const clip=FEED_POSTS.find(p=>p.creatorId===id);
 if(!videoDemoEnabled||!clip)return <Screen title="Perfil" subtitle="Creador"><Text style={s.muted}>Perfil no disponible.</Text></Screen>;
 const following=social.following.includes(clip.creatorId);
 const rating=professionals.find(p=>p.id===clip.creatorId)?.rating;
 return <Screen title="Perfil del creador" subtitle="Información del creador">
  <View style={{alignItems:"center",gap:12,padding:20}}>
   <Avatar uri={clip.avatar} name={clip.author} size={96}/>
   <Text style={s.h2}>{clip.author}</Text>
   <Text style={s.muted}>@{clip.handle}</Text>
   <Text style={s.text}>{clip.role}</Text>
   {rating!==undefined&&<Text style={s.text}>★ {rating.toFixed(1)}</Text>}
   <Pressable accessibilityRole="button" accessibilityLabel={following?"Dejar de seguir":"Seguir"} onPress={()=>social.toggleFollow(clip.creatorId)} style={{backgroundColor:colors.ink,paddingHorizontal:26,paddingVertical:14,borderRadius:28}}>
    <Text style={{color:colors.inverse,fontWeight:"700"}}>{following?"Following":"Follow"}</Text>
   </Pressable>
   <Button title="Solicitar presupuesto" secondary onPress={()=>setQuoteOpen(true)}/>
   {focused&&quoteOpen&&<QuoteRequestSheet key={clip.creatorId} source="profile" recipient={clip.author} onClose={()=>setQuoteOpen(false)}/>}
   <Text style={s.muted}>Perfil de ejemplo · Datos de demostración.</Text>
  </View>
 </Screen>;
}

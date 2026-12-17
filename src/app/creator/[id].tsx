import { Stack, useLocalSearchParams } from "expo-router";
import { Text, View } from "react-native";
import { Avatar } from "../../components/social-ui";
import { Button, PageFrame, PageState, useUi } from "../../components/ui";
import { FEED_POSTS } from "../../lib/feed";
import {videoDemoEnabled} from "../../lib/video-demo-runtime";
import { professionals } from "../../lib/data";
import { useSocial } from "../../state/SocialProvider";

export default function CreatorProfile(){
 const {id}=useLocalSearchParams<{id:string}>();
 const {s}=useUi();const social=useSocial();
 const clip=FEED_POSTS.find(p=>p.creatorId===id);
 if(!videoDemoEnabled||!clip)return <>
  <Stack.Screen options={{title:"Perfil"}}/>
  <PageFrame><PageState kind="info" message="Perfil no disponible."/></PageFrame>
 </>;
 const following=social.following.includes(clip.creatorId);
 const rating=professionals.find(p=>p.id===clip.creatorId)?.rating;
 return <>
  <Stack.Screen options={{title:"Perfil del creador"}}/>
  <PageFrame>
   <View style={[s.panel,{alignItems:"center"}]}>
    <Avatar uri={clip.avatar} name={clip.author} size={96}/>
    <Text accessibilityRole="header" style={s.h3}>{clip.author}</Text>
    <Text style={s.muted}>@{clip.handle}</Text>
    <Text style={s.text}>{clip.role}</Text>
    {rating!==undefined&&<Text style={s.text}>★ {rating.toFixed(1)}</Text>}
    <Button title={following?"Siguiendo":"Seguir"} label={following?"Dejar de seguir":"Seguir"}
     selected={following} secondary={following} onPress={()=>social.toggleFollow(clip.creatorId)}/>
    <Text style={s.muted}>Perfil de ejemplo · Datos de demostración.</Text>
   </View>
  </PageFrame>
 </>;
}

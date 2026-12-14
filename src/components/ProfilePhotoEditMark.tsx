import {Ionicons} from "@expo/vector-icons";
import {View} from "react-native";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
export function ProfilePhotoEditMark({cover=false}:{cover?:boolean}={}){
 const {theme}=useTheme(),t=jobeenTokens(theme);
 return <View pointerEvents="none" accessible={false} style={{position:"absolute",...(cover?{top:4,left:4}:{bottom:4,right:4}),width:18,height:18,borderRadius:9,backgroundColor:t.surface,borderWidth:1,borderColor:t.line,alignItems:"center",justifyContent:"center"}}><Ionicons name="pencil-outline" size={11} color={t.ink2}/></View>;
}

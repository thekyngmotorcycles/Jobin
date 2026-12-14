import {Pressable} from "react-native";
import {Ionicons} from "@expo/vector-icons";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {useUi} from "./ui";
/** Only controls presentation; never changes the internal amount. */
export function QuotePriceEye({visible,mixed=false,label,onPress}:{visible:boolean;mixed?:boolean;label:string;onPress:()=>void}){
 const {colors}=useUi();
 return <Pressable accessibilityRole="checkbox" accessibilityLabel={(visible?"Ocultar ":"Mostrar ")+label} accessibilityState={{checked:mixed?"mixed":visible}} onPress={onPress} style={{width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget,alignItems:"center",justifyContent:"center"}}>
  <Ionicons name={visible||mixed?"eye-outline":"eye-off-outline"} size={JOBEEN_CONTROL.icon} color={visible?colors.primary:mixed?colors.ink:colors.muted}/>
 </Pressable>;
}

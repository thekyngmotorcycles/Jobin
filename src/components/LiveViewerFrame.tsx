import type {ReactNode} from "react";
import {View} from "react-native";
import {useTheme} from "../state/ThemeProvider";

/** Shared video-first canvas used by the established sample room and authorized Live. */
export function LiveViewerFrame({video,children}:{video:ReactNode;children:ReactNode}){
 const {colors}=useTheme();
 return <View style={{flex:1,backgroundColor:colors.mediaDisc}}>
  {video}
  <View pointerEvents="none" style={{position:"absolute",inset:0,backgroundColor:colors.mediaTint}}/>
  {children}
 </View>;
}

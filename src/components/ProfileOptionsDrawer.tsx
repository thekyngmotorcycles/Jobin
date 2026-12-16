import type {ReactNode} from "react";
import {Modal,Pressable,View,useWindowDimensions} from "react-native";
import {useTheme} from "../state/ThemeProvider";
import {jobeenModalTokens} from "../theme/modals";
import {SettingsDrawerHeader} from "./SettingsDrawerHeader";
import {SettingsDrawerSurface,SettingsDrawerViewport} from "./SettingsDrawerSurface";

/** The Profile three-dot menu shell. Contents vary; surface, dismissals and placement do not. */
export function ProfileOptionsDrawer({visible,title,dismissLabel,onClose,children}:{
 visible:boolean;title:string;dismissLabel:string;onClose:()=>void;children:ReactNode;
}){
 const {theme}=useTheme();
 const {width}=useWindowDimensions();
 const modal=jobeenModalTokens(theme);
 return <Modal visible={visible} transparent animationType="none" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
  <SettingsDrawerViewport>
   <View style={{flex:1,flexDirection:"row"}}>
    <View pointerEvents="none" style={{position:"absolute",top:0,bottom:0,left:0,right:0,backgroundColor:modal.scrim}}/>
    <Pressable accessibilityRole="button" accessibilityLabel={dismissLabel} onPress={onClose} style={{flex:1}}/>
    <View style={{width:Math.min(width*0.88,410)}}>
     <SettingsDrawerSurface side="right">
      <SettingsDrawerHeader title={title} onClose={onClose}/>
      <View style={{gap:16}}>{children}</View>
     </SettingsDrawerSurface>
    </View>
   </View>
  </SettingsDrawerViewport>
 </Modal>;
}

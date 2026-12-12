import type {ReactNode} from "react";
import {ScrollView,Text,View} from "react-native";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {menuChrome} from "../theme/menu-chrome";
import {JOBEEN_TYPE,JOBEEN_LINE_HEIGHT} from "../theme/typography";
import {jobeenModalTokens} from "../theme/modals";

/** The modal covers the window. Its transparent safe-area frame bounds the drawer and scrim. */
export function SettingsDrawerViewport({children}:{children:ReactNode}){
 return <SafeAreaProvider>
  <SafeAreaView edges={["top","right","bottom","left"]} style={{flex:1}}>{children}</SafeAreaView>
 </SafeAreaProvider>;
}

export function SettingsDrawerSurface({side,children}:{side:"left"|"right";children:ReactNode}){
 const {theme}=useTheme(),{surface,radius}=jobeenModalTokens(theme);
 const corners=side==="left"
  ?{borderTopRightRadius:radius.dialog,borderBottomRightRadius:radius.dialog}
  :{borderTopLeftRadius:radius.dialog,borderBottomLeftRadius:radius.dialog};
 return <ScrollView testID="settings-drawer-scroll" style={{flex:1}} contentContainerStyle={{flexGrow:1}}
  contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" bounces={false} overScrollMode="never">
  <View testID="settings-drawer-surface" style={{flexGrow:1,backgroundColor:surface,...corners,
   paddingHorizontal:JOBEEN_CONTROL.modalHorizontalPadding,paddingTop:16,paddingBottom:24,gap:8}}>
   {children}
  </View>
 </ScrollView>;
}

/** Shared drawer group: intrinsic rows, never distribute surplus viewport height. */
export function SettingsDrawerSection({title,children}:{title?:string;children:ReactNode}){
 const {theme,colors}=useTheme();const chrome=menuChrome(theme,colors);
 return <View style={{gap:2}}>
  {!!title&&<Text accessibilityRole="header" style={{color:chrome.text,fontWeight:"700",fontSize:JOBEEN_TYPE.sectionTitle,lineHeight:JOBEEN_LINE_HEIGHT.sectionTitle}}>{title}</Text>}
  {children}
 </View>;
}

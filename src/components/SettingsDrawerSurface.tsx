import type {ReactNode} from "react";
import {ScrollView,View} from "react-native";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import {useTheme} from "../state/ThemeProvider";
import {JOBEEN_CONTROL} from "../theme/control-metrics";
import {jobeenModalTokens} from "../theme/modals";

/** The modal covers the window. Its transparent safe-area frame bounds the drawer and scrim. */
export function SettingsDrawerViewport({children}:{children:ReactNode}){
 return <SafeAreaProvider>
  <SafeAreaView edges={["top","right","bottom","left"]} style={{flex:1}}>{children}</SafeAreaView>
 </SafeAreaProvider>;
}

export function SettingsDrawerSurface({side,children,verticalPadding}:{side:"left"|"right";children:ReactNode;verticalPadding?:number}){
 const {theme}=useTheme(),{surface,radius}=jobeenModalTokens(theme);
 const corners=side==="left"
  ?{borderTopRightRadius:radius.dialog,borderBottomRightRadius:radius.dialog}
  :{borderTopLeftRadius:radius.dialog,borderBottomLeftRadius:radius.dialog};
 return <ScrollView testID="settings-drawer-scroll" style={{flex:1}} contentContainerStyle={{flexGrow:1}}
  contentInsetAdjustmentBehavior="never" keyboardShouldPersistTaps="handled" bounces={false} overScrollMode="never">
  <View testID="settings-drawer-surface" style={{flexGrow:1,backgroundColor:surface,...corners,
   paddingHorizontal:JOBEEN_CONTROL.modalHorizontalPadding,paddingTop:verticalPadding??16,paddingBottom:verticalPadding??24,gap:8}}>
   {children}
  </View>
 </ScrollView>;
}

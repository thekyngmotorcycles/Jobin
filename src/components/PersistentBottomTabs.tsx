import {View,Platform,useWindowDimensions} from "react-native";
import {router,usePathname} from "expo-router";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {bottomNavigationGeometry} from "../theme/navigation-fade";
import {useVideoSectionNavigation} from "../state/VideoSectionNavigation";
import {SharedBottomNavigation} from "./SharedBottomNavigation";
export function PersistentBottomTabs(){
 const inset=useSafeAreaInsets(),{width}=useWindowDimensions(),pathname=usePathname(),{openVideos}=useVideoSectionNavigation();
 const geometry=bottomNavigationGeometry(inset.bottom);
 if(Platform.OS==="web"&&width>=1100)return null;
 const active=pathname.includes("/jshop/")?"shop":pathname==="/jcard"?"profile":pathname.includes("/post/")?"index":null;
 return <View pointerEvents="auto" style={{position:"absolute",left:0,right:0,bottom:0,zIndex:50,height:geometry.height}}>
  <SharedBottomNavigation active={active} onSelect={item=>item.id==="videos"?openVideos():router.navigate(item.path)}/>
 </View>;
}

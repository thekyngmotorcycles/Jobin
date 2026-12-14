import {View,Platform,useWindowDimensions} from "react-native";
import {router,usePathname,useGlobalSearchParams} from "expo-router";
import {desktopMode} from "../lib/desktop-layout";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {bottomNavigationGeometry} from "../theme/navigation-fade";
import {useVideoSectionNavigation} from "../state/VideoSectionNavigation";
import {SharedBottomNavigation} from "./SharedBottomNavigation";
import {isMediaSearchKind,searchKindForMode} from "../lib/video-search";
export function PersistentBottomTabs(){
 const inset=useSafeAreaInsets(),{width}=useWindowDimensions(),pathname=usePathname(),{openVideos}=useVideoSectionNavigation();
 const {mode}=useGlobalSearchParams<{mode?:string}>();
 const geometry=bottomNavigationGeometry(inset.bottom);
 if(desktopMode(Platform.OS,width)!=="mobile")return null;
 const active=pathname==="/search"&&isMediaSearchKind(searchKindForMode(mode))?"videos":pathname.includes("/jshop/")?"shop":pathname==="/jcard"?"profile":pathname.includes("/post/")?"index":null;
 return <View pointerEvents="auto" style={{position:"absolute",left:0,right:0,bottom:0,zIndex:50,height:geometry.height}}>
  <SharedBottomNavigation active={active} onSelect={item=>item.id==="videos"?openVideos():router.navigate(item.path)}/>
 </View>;
}

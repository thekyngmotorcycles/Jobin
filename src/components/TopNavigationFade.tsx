import {SatinNavigationSurface} from "./NavigationFade";
import {NAVIGATION_SATIN} from "../theme/navigation-fade";
export function TopNavigationFade(){
 return <SatinNavigationSurface top={NAVIGATION_SATIN.topInset} bottom={NAVIGATION_SATIN.topInset} testID="top-navigation-fade"/>;
}

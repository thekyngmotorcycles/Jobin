import {SatinNavigationSurface} from "./NavigationFade";
/** A 34 dp painted strip within the existing 56 dp media header. */
export function TopNavigationFade(){
 return <SatinNavigationSurface top={11} bottom={11} radius={17} testID="top-navigation-fade"/>;
}

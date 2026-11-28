import Svg,{Path} from "react-native-svg";
import {jcardCommon} from "../theme/jcard";
/** Same identity mark for a person or an enterprise; authority stays with the supplied server status. */
export function IdentityBadge({verified,ink,contrast,size=18}:{verified:boolean;ink:string;contrast:string;size?:number}){
 return <Svg width={size} height={size} viewBox="0 0 26 26" accessible={false}>
  <Path d="M11.7 2 Q13 1.3 14.3 2 L22.7 6.9 Q24 7.6 24 9.1 V16.9 Q24 18.4 22.7 19.1 L14.3 24 Q13 24.7 11.7 24 L3.3 19.1 Q2 18.4 2 16.9 V9.1 Q2 7.6 3.3 6.9 Z" fill={verified?ink:"none"} stroke={verified?ink:jcardCommon.unverifiedBubble} strokeWidth={verified?1:1.6} strokeDasharray={verified?undefined:"0.8 3"} strokeLinecap="round"/>
  {verified&&<Path d="M7.5 13 L11.5 17 L18.5 9" stroke={contrast} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" fill="none"/>}
 </Svg>;
}

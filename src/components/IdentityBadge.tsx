import {useId} from "react";
import Svg,{Defs,LinearGradient,Stop,Path,G} from "react-native-svg";
import {jcardCommon,jcardIdentityBadge as tone} from "../theme/jcard";
const HEX="M11.7 2 Q13 1.3 14.3 2 L22.7 6.9 Q24 7.6 24 9.1 V16.9 Q24 18.4 22.7 19.1 L14.3 24 Q13 24.7 11.7 24 L3.3 19.1 Q2 18.4 2 16.9 V9.1 Q2 7.6 3.3 6.9 Z";
const CHECK="M7.5 13 L11.5 17 L18.5 9";
/** Identity only: same geometry and turquoise depth across personal and business faces. */
export function IdentityBadge({verified,size=18}:{verified:boolean;size?:number}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const face=id+"face",bevel=id+"bevel";
 return <Svg width={size} height={size} viewBox="0 0 26 26" accessible={false}>
  {!verified?<Path d={HEX} fill="none" stroke={jcardCommon.unverifiedBubble} strokeWidth="1.6" strokeDasharray="0.8 3" strokeLinecap="round"/>:<>
   <Defs>
    <LinearGradient id={face} x1="0%" y1="0%" x2="90%" y2="100%"><Stop offset="0%" stopColor={tone.bright}/><Stop offset="43%" stopColor={tone.mid}/><Stop offset="100%" stopColor={tone.deep}/></LinearGradient>
    <LinearGradient id={bevel} x1="0%" y1="0%" x2="80%" y2="100%"><Stop offset="0%" stopColor={tone.highlight}/><Stop offset="48%" stopColor={tone.mid}/><Stop offset="100%" stopColor={tone.edge}/></LinearGradient>
   </Defs>
   <Path d={HEX} transform="translate(0 1.2)" fill={tone.shadow} opacity={0.32}/>
   <Path d={HEX} fill={tone.edge} stroke={tone.edge} strokeWidth="0.5"/>
   <G transform="translate(0 -0.45)">
    <Path d={HEX} fill={"url(#"+face+")"} stroke={"url(#"+bevel+")"} strokeWidth="1.1"/>
    <Path d="M4.3 10 V9.4 Q4.3 8.6 5.2 8.1 L12 4.1 Q13 3.5 14 4.1" fill="none" stroke={tone.highlight} strokeWidth="1.05" strokeOpacity={0.72} strokeLinecap="round"/>
    <Path d={CHECK} transform="translate(0 0.65)" stroke={tone.checkShade} strokeOpacity={0.55} strokeWidth="2.65" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <Path d={CHECK} stroke={tone.check} strokeWidth="2.55" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
   </G>
  </>}
 </Svg>;
}

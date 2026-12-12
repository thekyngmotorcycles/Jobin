import {useContext,useId} from "react";
import Svg,{Defs,LinearGradient,Stop,Path,G} from "react-native-svg";
import {JCardTextFinish} from "./JCardMaterialDetails";
import {materialInk} from "../theme/jcard-material-finish";
import {jcardCommon,jcardIdentityBadge as tone} from "../theme/jcard";
// Six symmetric, visibly rounded vertices, including the top and bottom. All layers share this contour.
const HEX="M10.65 2.76 Q13 1.4 15.35 2.76 L21.65 6.39 Q24 7.75 24 10.45 V15.55 Q24 18.25 21.65 19.61 L15.35 23.24 Q13 24.6 10.65 23.24 L4.35 19.61 Q2 18.25 2 15.55 V10.45 Q2 7.75 4.35 6.39 Z";
const CHECK="M7.5 13 L11.5 17 L18.5 9";
/** Identity only: same geometry and turquoise depth across personal and business faces. */
export function IdentityBadge({verified,size=18,ink=jcardCommon.unverifiedBubble}:{verified:boolean;size?:number;ink?:string}){
 const id=useId().replace(/[^a-zA-Z0-9_-]/g,"");
 const face=id+"face",bevel=id+"bevel";
 const material=useContext(JCardTextFinish);
 const relief=material?materialInk(material,"mark"):undefined;
 const dotted={d:HEX,fill:"none",strokeWidth:1.6,strokeDasharray:"0.8 3",strokeLinecap:"round" as const};
 return <Svg width={size} height={size} viewBox="0 0 26 26" accessible={false}>
  {!verified?<>
   {relief&&<><Path {...dotted} stroke={relief.top} transform={`translate(0 -${relief.depth*13/size})`}/>
    <Path {...dotted} stroke={relief.bottom} transform={`translate(0 ${relief.depth*20/size})`}/></>}
   <Path {...dotted} stroke={ink}/>
  </>:<>
   <Defs>
    <LinearGradient id={face} x1="0%" y1="0%" x2="90%" y2="100%"><Stop offset="0%" stopColor={tone.bright}/><Stop offset="43%" stopColor={tone.mid}/><Stop offset="100%" stopColor={tone.deep}/></LinearGradient>
    <LinearGradient id={bevel} x1="0%" y1="0%" x2="80%" y2="100%"><Stop offset="0%" stopColor={tone.highlight}/><Stop offset="48%" stopColor={tone.mid}/><Stop offset="100%" stopColor={tone.edge}/></LinearGradient>
   </Defs>
   <Path d={HEX} transform="translate(0 1.2)" fill={tone.shadow} opacity={0.32}/>
   <Path d={HEX} fill={tone.edge} stroke={tone.edge} strokeWidth="0.5"/>
   <G transform="translate(0 -0.45)">
    <Path d={HEX} fill={"url(#"+face+")"} stroke={"url(#"+bevel+")"} strokeWidth="1.1" strokeLinejoin="round"/>
    <Path d="M4.3 11 V10.45 Q4.3 9.1 5.65 8.32 L11.5 4.95 Q13 4.08 14.5 4.95" fill="none" stroke={tone.highlight} strokeWidth="1.05" strokeOpacity={0.72} strokeLinecap="round"/>
    <Path d={CHECK} transform="translate(0 0.65)" stroke={tone.checkShade} strokeOpacity={0.55} strokeWidth="2.65" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
    <Path d={CHECK} stroke={tone.check} strokeWidth="2.55" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
   </G>
  </>}
 </Svg>;
}

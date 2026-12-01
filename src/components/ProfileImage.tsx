import {Image as ExpoImage} from "expo-image";
import {Image as NativeImage,Platform,type DimensionValue} from "react-native";
import {useReducedMotion} from "react-native-reanimated";
import {userImageSource} from "../lib/media-urls";
import {isPublicWalletImage} from "../lib/wallet-warm-policy";

type Props={uri:string;style:{width:DimensionValue;height:DimensionValue;borderRadius?:number};fit?:"cover"|"contain";label?:string;onError?:()=>void;onDimensions?:(width:number,height:number)=>void;animate?:boolean;memoryScope?:string};
/** Preserve original sizing and fresh-source policy; only the native decoder changes. */
export function ProfileImage({uri,style,fit="cover",label,onError,onDimensions,animate=true,memoryScope}:Props){
 const reduceMotion=useReducedMotion();
 const source=userImageSource(uri);
 const publicMemory=!!memoryScope&&isPublicWalletImage(uri);
 if(Platform.OS==="web")return <NativeImage key={uri} source={source} style={style} resizeMode={fit} accessibilityLabel={label} onError={onError} onLoad={({nativeEvent})=>{
  const browserImage=(nativeEvent as unknown as {target?:{naturalWidth:number;naturalHeight:number}}).target;
  const width=nativeEvent.source?.width??browserImage?.naturalWidth,height=nativeEvent.source?.height??browserImage?.naturalHeight;
  if(width&&height)onDimensions?.(width,height);
 }}/>;
 return <ExpoImage key={uri} recyclingKey={uri} source={publicMemory?{uri,cacheKey:memoryScope+":"+uri}:{uri,headers:source.headers}} style={style} contentFit={fit} cachePolicy={publicMemory?"memory":"none"} transition={animate&&!reduceMotion?100:0} accessibilityLabel={label} onError={onError} onLoad={({source:loaded})=>{if(loaded.width&&loaded.height)onDimensions?.(loaded.width,loaded.height);}}/>;
}

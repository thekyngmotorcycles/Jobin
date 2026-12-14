import {Ionicons} from "@expo/vector-icons";
import {useMemo,useRef,useState} from "react";
import {Modal,PanResponder,Pressable,ScrollView,Text,View,useWindowDimensions} from "react-native";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {useRoyalHiveTypography} from "../theme/ProfileTypographyScope";
import {walletCardKey,walletDragDestination} from "../lib/jcard-wallet";
import type {SavedJCard} from "../lib/saved-jcards";
type RowProps={item:SavedJCard;index:number;count:number;rowHeight:number;disabled:boolean;target:boolean;onDrag:(index:number|null)=>void;onMove:(index:number)=>void};
function OrderRow({item,index,count,rowHeight,disabled,target,onDrag,onMove}:RowProps){
 const {theme}=useTheme(),c=jobeenTokens(theme),{type}=useRoyalHiveTypography();
 const [dy,setDy]=useState(0);
 const latest=useRef({disabled,index,count,rowHeight,onDrag,onMove});latest.current={disabled,index,count,rowHeight,onDrag,onMove};
 const pan=useMemo(()=>PanResponder.create({
  onStartShouldSetPanResponder:()=>!latest.current.disabled,
  onMoveShouldSetPanResponder:()=>!latest.current.disabled,
  onPanResponderGrant:()=>latest.current.onDrag(latest.current.index),
  onPanResponderMove:(_,g)=>{const p=latest.current;setDy(Math.max(-p.index*p.rowHeight,Math.min((p.count-1-p.index)*p.rowHeight,g.dy)));p.onDrag(walletDragDestination(p.index,g.dy,p.rowHeight,p.count));},
  onPanResponderRelease:(_,g)=>{const p=latest.current;setDy(0);p.onDrag(null);const destination=walletDragDestination(p.index,g.dy,p.rowHeight,p.count);if(destination!==p.index)p.onMove(destination);},
  onPanResponderTerminate:()=>{setDy(0);latest.current.onDrag(null);},
  onPanResponderTerminationRequest:()=>false,
  onShouldBlockNativeResponder:()=>true
 }),[]);
 return <View style={{height:rowHeight,flexDirection:"row",alignItems:"center",borderBottomWidth:1,borderBottomColor:c.line,backgroundColor:target?c.cream:c.surface,transform:[{translateY:dy}],zIndex:dy!==0?10:0}}>
  <View {...pan.panHandlers} accessible accessibilityLabel={"Arrastrar "+item.title} accessibilityRole="adjustable" accessibilityActions={[{name:"increment",label:"Mover abajo"},{name:"decrement",label:"Mover arriba"}]} onAccessibilityAction={e=>{if(disabled)return;const n=index+(e.nativeEvent.actionName==="increment"?1:-1);if(n>=0&&n<count)onMove(n);}} style={{width:48,height:rowHeight,alignItems:"center",justifyContent:"center"}}>
   <Ionicons name="reorder-three-outline" size={24} color={c.ink}/>
  </View>
  <View style={{flex:1,minWidth:0}}><Text numberOfLines={1} style={{fontSize:type.action,color:c.ink,fontWeight:"600"}}>{item.title}</Text><Text numberOfLines={1} style={{fontSize:type.secondary,color:c.ink2}}>{item.available?(item.side==="business"?"Negocio":"Personal"):"No disponible"}</Text></View>
  {([-1,1] as const).map(d=><Pressable key={d} accessibilityRole="button" accessibilityLabel={d<0?"Mover arriba":"Mover abajo"} disabled={disabled||index+d<0||index+d>=count} onPress={()=>onMove(index+d)} style={{width:48,height:48,alignItems:"center",justifyContent:"center",opacity:disabled||index+d<0||index+d>=count?0.4:1}}><Ionicons name={d<0?"chevron-up":"chevron-down"} color={c.ink} size={20}/></Pressable>)}
 </View>;
}
export function WalletOrderDialog({items,visible,busy,onClose,onMove}:{items:SavedJCard[];visible:boolean;busy:boolean;onClose:()=>void;onMove:(item:SavedJCard,anchor:SavedJCard,after:boolean)=>void}){
 const {theme}=useTheme(),c=jobeenTokens(theme),{type,lineHeight}=useRoyalHiveTypography(),{height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets();
 const [target,setTarget]=useState<number|null>(null);
 const rowHeight=Math.max(64,Math.ceil((lineHeight.action+lineHeight.secondary)*Math.max(1,fontScale)+16));
 return <Modal visible={visible} transparent animationType="none" onRequestClose={()=>{if(!busy){setTarget(null);onClose();}}}>
  <View style={{flex:1,backgroundColor:c.uploadScrim,justifyContent:"center",paddingHorizontal:16,paddingTop:insets.top+8,paddingBottom:insets.bottom+8}}>
   <View style={{backgroundColor:c.surface,borderRadius:20,maxHeight:Math.max(160,height-insets.top-insets.bottom-32),overflow:"hidden"}}>
    <View style={{flexDirection:"row",alignItems:"center",paddingHorizontal:16,minHeight:48}}><Text style={{flex:1,fontSize:type.modalTitle,color:c.ink,fontWeight:"600"}}>Mi orden</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar orden" disabled={busy} onPress={()=>{setTarget(null);onClose();}} style={{width:48,height:48,alignItems:"center",justifyContent:"center"}}><Ionicons name="close" size={20} color={c.ink}/></Pressable></View>
    <Text style={{fontSize:type.secondary,lineHeight:lineHeight.secondary,color:c.ink2,paddingHorizontal:16,paddingBottom:8}}>Arrastra desde el asa o usa las flechas. Desplaza la lista desde el nombre de la tarjeta.</Text>
    <ScrollView scrollEnabled={target===null&&!busy} keyboardShouldPersistTaps="handled" style={{flexShrink:1}}>
     {items.map((item,index)=><OrderRow key={walletCardKey(item)} item={item} index={index} count={items.length} rowHeight={rowHeight} disabled={busy} target={target===index} onDrag={setTarget} onMove={destination=>{setTarget(null);if(items[destination]&&destination!==index)onMove(item,items[destination],destination>index);}}/>)}
    </ScrollView>
    <Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setTarget(null);onClose();}} style={{minHeight:48,alignItems:"center",justifyContent:"center"}}><Text style={{color:c.ink,fontSize:type.action,fontWeight:"600"}}>{busy?"Guardando…":"Listo"}</Text></Pressable>
   </View>
  </View>
 </Modal>;
}

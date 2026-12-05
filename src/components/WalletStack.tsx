import {JCARD_MATERIAL_METRICS} from "../theme/jcard-material-finish";
import {memo,useCallback,useEffect,useMemo,useRef,useState,type ReactNode} from "react";
import {Animated,Pressable,View,useWindowDimensions} from "react-native";
import {Gesture,GestureDetector} from "react-native-gesture-handler";
import {useSafeAreaInsets} from "react-native-safe-area-context";
import Reanimated,{useReducedMotion,useSharedValue,useAnimatedStyle,withTiming,runOnJS,type SharedValue} from "react-native-reanimated";
import {useTheme} from "../state/ThemeProvider";
import {jobeenTokens} from "../theme/jobeen";
import {walletCardKey,walletStackMetrics,walletStackRange,walletStackTarget,walletStackPresentation,walletStackWidth,walletStackWidthDp,type WalletOrder} from "../lib/jcard-wallet";
import type {SavedJCard} from "../lib/saved-jcards";
type Layout={y:number;height:number};
type Drag={key:string;index:number;target:number;originScroll:number;translation:number;fingerY:number;span:number};
type Props={items:SavedJCard[];limit:number;selected:string|null;order:WalletOrder;canDrag:boolean;disabled:boolean;scrollY?:Animated.Value;scrollTo?:(y:number)=>void;onDragging?:(active:boolean)=>void;onSelect:(item:SavedJCard)=>void;onMove:(item:SavedJCard,anchor:SavedJCard,after:boolean)=>void;renderHeader:(item:SavedJCard,expanded:boolean)=>ReactNode;renderDetails:(item:SavedJCard)=>ReactNode};
type RowProps={item:SavedJCard;index:number;expanded:boolean;previousExpanded:boolean;widthPercent:number;widthDp:number;exposed:number;overlap:number;enabled:boolean;disabled:boolean;dragged:boolean;dragValue:SharedValue<number>;shift:number;reduced:boolean;onLayout:(key:string,layout:Layout)=>void;onPress:()=>void;onStart:(key:string,y:number)=>void;onUpdate:(key:string,translation:number,y:number)=>void;onFinish:(key:string,commit:boolean)=>void;onAccessibleMove:(direction:-1|1)=>void;header:ReactNode;details:ReactNode};
const StackRow=memo(function StackRow(p:RowProps){
 const {theme}=useTheme(),c=jobeenTokens(theme),key=walletCardKey(p.item);
 const latest=useRef(p);latest.current=p;
 const offset=useSharedValue(0),live=useSharedValue(0),active=useSharedValue(false),lastStep=useSharedValue(0);
 const dragged=p.dragged,dragScroll=p.dragValue;
 useEffect(()=>{offset.value=withTiming(p.shift,{duration:p.reduced?0:120});},[offset,p.shift,p.reduced]);
 const movement=useAnimatedStyle(()=>({transform:[{translateY:active.value?live.value+(dragged?dragScroll.value:0):offset.value}]}),[dragged,dragScroll]);
 const jsStart=useCallback((y:number)=>latest.current.onStart(key,y),[key]);
 const jsMove=useCallback((translation:number,y:number)=>latest.current.onUpdate(key,translation,y),[key]);
 const jsEnd=useCallback((commit:boolean)=>latest.current.onFinish(key,commit),[key]);
 const gesture=useMemo(()=>Gesture.Pan().enabled(p.enabled&&!p.disabled).activateAfterLongPress(260)
  .onStart(e=>{active.value=true;live.value=0;lastStep.value=0;runOnJS(jsStart)(e.absoluteY);})
  .onUpdate(e=>{live.value=e.translationY;const step=Math.round(e.translationY/8);if(step!==lastStep.value){lastStep.value=step;runOnJS(jsMove)(e.translationY,e.absoluteY);}})
  .onEnd((e,success)=>{runOnJS(jsMove)(e.translationY,e.absoluteY);runOnJS(jsEnd)(success);})
  .onFinalize(()=>{active.value=false;live.value=0;runOnJS(jsEnd)(false);}),[p.enabled,p.disabled,active,live,lastStep,jsStart,jsMove,jsEnd]);
 return <View onLayout={e=>p.onLayout(key,{y:e.nativeEvent.layout.y,height:e.nativeEvent.layout.height})}
  style={{alignSelf:"center",width:p.widthDp>0?p.widthDp:`${p.widthPercent}%`,marginTop:p.index>0&&!p.previousExpanded?-p.overlap:0,zIndex:p.dragged?1000:p.index+1}}>
  <Reanimated.View style={[{borderTopLeftRadius:JCARD_MATERIAL_METRICS.radius,borderTopRightRadius:JCARD_MATERIAL_METRICS.radius,borderBottomLeftRadius:p.expanded?JCARD_MATERIAL_METRICS.radius:0,borderBottomRightRadius:p.expanded?JCARD_MATERIAL_METRICS.radius:0,backgroundColor:c.surface,borderWidth:1,borderBottomWidth:p.expanded?1:0,borderColor:p.dragged?c.yellow:c.line,overflow:"hidden"},movement]}>
   <GestureDetector gesture={gesture}><View collapsable={false}>
    <Pressable accessibilityRole="button" accessibilityState={{expanded:p.expanded,disabled:p.disabled}}
     accessibilityLabel={(p.expanded&&p.item.available?"Abrir perfil de ":"Seleccionar JCard de ")+p.item.title}
     accessibilityActions={p.enabled?[{name:"increment",label:"Mover abajo"},{name:"decrement",label:"Mover arriba"}]:[]}
     onAccessibilityAction={e=>{if(!p.disabled){if(e.nativeEvent.actionName==="increment")p.onAccessibleMove(1);else if(e.nativeEvent.actionName==="decrement")p.onAccessibleMove(-1);}}}
     disabled={p.disabled} onPress={p.onPress}
     style={{minHeight:p.expanded?76:p.exposed+p.overlap}}>
      {p.header}
    </Pressable>
   </View></GestureDetector>
   {p.expanded&&p.details}
  </Reanimated.View>
 </View>;
});
/** Reuse profile scroll; mount a bounded initial window, never nest a vertical scroll. */
export function WalletStack(p:Props){
 const {height,fontScale}=useWindowDimensions(),insets=useSafeAreaInsets(),reduced=useReducedMotion();
 const metrics=walletStackMetrics(fontScale,height),layouts=useRef(new Map<string,Layout>());
 const [stackWidth,setStackWidth]=useState(0);
 const root=useRef<View|null>(null),[windowRange,setWindowRange]=useState<{start:number;end:number}|null>(null),lastWindow=useRef(0),measuring=useRef(false);
 const shown=useMemo(()=>walletStackPresentation(p.items.slice(0,p.limit),p.selected),[p.items,p.limit,p.selected]);
 const latest=useRef({...p,items:shown});latest.current={...p,items:shown};
 const viewport=useRef({height,top:insets.top+64,bottom:insets.bottom+72});viewport.current={height,top:insets.top+64,bottom:insets.bottom+72};
 const scrollOffset=useRef(0),drag=useRef<Drag|null>(null),timer=useRef<ReturnType<typeof setInterval>|null>(null),suppressPress=useRef(0);
 const dragValue=useSharedValue(0);
 const [state,setState]=useState<{key:string;index:number;target:number;span:number}|null>(null);
 const stop=useCallback(()=>{if(timer.current!==null){clearInterval(timer.current);timer.current=null;}if(drag.current){drag.current=null;latest.current.onDragging?.(false);}dragValue.value=0;setState(null);},[dragValue]);
 const update=useCallback(()=>{
  const d=drag.current;if(!d)return;
  const props=latest.current,delta=d.translation+scrollOffset.current-d.originScroll;
  dragValue.value=scrollOffset.current-d.originScroll;
  const centers=props.items.slice(0,props.limit).map(item=>{const layout=layouts.current.get(walletCardKey(item));return layout?layout.y+metrics.exposed/2:undefined;});
  const target=walletStackTarget(d.index,delta,centers,walletStackRange(props.items,d.index,props.order));
  if(target!==d.target){d.target=target;setState({key:d.key,index:d.index,target,span:d.span});}
 },[dragValue,metrics.exposed]);
 useEffect(()=>{if(!p.scrollY)return;const id=p.scrollY.addListener(({value})=>{scrollOffset.current=value;update();});return()=>p.scrollY?.removeListener(id);},[p.scrollY,update]);
 useEffect(()=>{if(!p.canDrag||p.disabled)stop();},[p.canDrag,p.disabled,stop]);
 const measureWindow=useCallback(()=>{if(!root.current||measuring.current||Date.now()-lastWindow.current<120)return;lastWindow.current=Date.now();measuring.current=true;root.current.measureInWindow((_x,y,_w,h)=>{measuring.current=false;if(h>0&&Number.isFinite(y)){const start=Math.floor((-y-height*.75)/metrics.exposed)*metrics.exposed,end=start+height*2.5;setWindowRange(old=>old?.start===start&&old.end===end?old:{start,end});}});},[height,metrics.exposed]);
 useEffect(()=>{if(!p.scrollY)return;const id=p.scrollY.addListener(()=>measureWindow());return()=>p.scrollY?.removeListener(id);},[p.scrollY,measureWindow]);
 const signature=shown.map(walletCardKey).join("|")+":"+p.order;
 useEffect(()=>{stop();},[signature,stop]);
 useEffect(()=>()=>{if(timer.current!==null)clearInterval(timer.current);if(drag.current)latest.current.onDragging?.(false);drag.current=null;},[]);
 const start=useCallback((key:string,y:number)=>{
  const props=latest.current;if(!props.canDrag||props.disabled||drag.current)return;
  const index=props.items.findIndex(i=>walletCardKey(i)===key),layout=layouts.current.get(key);
  if(index<0||!layout)return;
  const range=walletStackRange(props.items,index,props.order);if(range[0]===range[1])return;
  const next=props.items[index+1],nextLayout=next&&layouts.current.get(walletCardKey(next));
  const span=nextLayout&&nextLayout.y>layout.y?nextLayout.y-layout.y:Math.max(metrics.exposed,layout.height-metrics.overlap);
  drag.current={key,index,target:index,originScroll:scrollOffset.current,translation:0,fingerY:y,span};
  suppressPress.current=Date.now()+500;
  props.onDragging?.(true);setState({key,index,target:index,span});
  timer.current=setInterval(()=>{
   const d=drag.current,props=latest.current;if(!d||!props.scrollTo)return;
   const v=viewport.current,edge=44,top=v.top+edge,bottom=v.height-v.bottom-edge;
   const speed=d.fingerY<top?-Math.min(18,Math.ceil((top-d.fingerY)/3)):d.fingerY>bottom?Math.min(18,Math.ceil((d.fingerY-bottom)/3)):0;
   if(speed)props.scrollTo(Math.max(0,scrollOffset.current+speed));
  },32);
 },[metrics.exposed,metrics.overlap]);
 const move=useCallback((key:string,translation:number,y:number)=>{const d=drag.current;if(!d||d.key!==key)return;d.translation=translation;d.fingerY=y;update();},[update]);
 const finish=useCallback((key:string,commit:boolean)=>{
  const d=drag.current;if(!d||d.key!==key)return;
  const props=latest.current,source=props.items[d.index],anchor=props.items[d.target];
  suppressPress.current=Date.now()+300;stop();
  if(commit&&props.canDrag&&!props.disabled&&source&&anchor&&walletCardKey(source)===key&&d.target!==d.index)props.onMove(source,anchor,d.target>d.index);
 },[stop]);
 return <View ref={root} collapsable={false} style={{width:"100%"}} onLayout={e=>{const next=e.nativeEvent.layout.width;setStackWidth(previous=>previous===next?previous:next);measureWindow();}}>{shown.map((item,index)=>{
  const key=walletCardKey(item),expanded=(p.selected===key||(!p.selected&&index===p.items.length-1)),dragged=state?.key===key;
  const shift=state&&!dragged?(state.target>state.index&&index>state.index&&index<=state.target?-state.span:state.target<state.index&&index>=state.target&&index<state.index?state.span:0):0;
  const range=walletStackRange(shown,index,p.order),layout=layouts.current.get(key);
  const near=!windowRange||!layout||expanded||dragged||!!state||layout.y+layout.height>=windowRange.start&&layout.y<=windowRange.end;
  return <StackRow key={key} item={item} index={index} expanded={expanded} previousExpanded={false} widthPercent={walletStackWidth(index,shown.length)} widthDp={walletStackWidthDp(stackWidth,index,shown.length)} exposed={metrics.exposed} overlap={metrics.overlap} enabled={p.canDrag&&range[0]!==range[1]} disabled={p.disabled} dragged={dragged} dragValue={dragValue} shift={shift} reduced={reduced}
   onLayout={(k,l)=>{layouts.current.set(k,l);}} onPress={()=>{if(!drag.current&&Date.now()>=suppressPress.current)p.onSelect(item);}} onStart={start} onUpdate={move} onFinish={finish}
   onAccessibleMove={direction=>{const dest=index+direction;if(p.canDrag&&dest>=range[0]&&dest<=range[1])p.onMove(item,shown[dest],direction>0);}} header={near?p.renderHeader(item,expanded):<View style={{height:Math.max(metrics.exposed+metrics.overlap,(layout?.height??0)-1)}}/>} details={expanded?p.renderDetails(item):null}/>;
 })}</View>;
}

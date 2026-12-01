import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import ts from "typescript";
import type {ProfileSection} from "../src/components/ProfileSharedSections.tsx";
import {scrollProfileWeb} from "../src/lib/profile-section-scroll.ts";
import {JOBEEN_CONTROL,PROFILE_SEGMENTED,PROFILE_CONTROL_RHYTHM} from "../src/theme/control-metrics.ts";
import {royalHiveTypography} from "../src/theme/typography.ts";

type Node = {type:string;props:Record<string,any>};
type Geometry = {x:number;width:number};
type Timing = {to:Geometry;duration:number};
type Modules = Record<string,unknown>;
const ink="#101e2d",surface="#ffffff";
const labels=["Acerca de","Todo","En vivo","Videos","JCards"];
const sections:ProfileSection[]=["cv","grid","live","videos","jcards"];

function load<T>(path:string,modules:Modules):T{
 const {outputText}=ts.transpileModule(readFileSync(path,"utf8"),{fileName:path,compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,esModuleInterop:true}});
 const module={exports:{}};
 const unused=new Proxy({},{get:(_,key)=>key==="__esModule"?false:String(key)});
 new Function("require","module","exports",outputText)((name:string)=>modules[name]??unused,module,module.exports);
 return module.exports as T;
}

function hooks(){
 const slots:unknown[]=[];
 const effects:(()=>void)[]=[];
 let cursor=0;
 const slot=<T>(initial:T)=>{
  const index=cursor++;
  if(!(index in slots))slots[index]=initial;
  return index;
 };
 const useRef=<T>(current:T)=>{
  const index=slot({current});
  return slots[index] as {current:T};
 };
 const useState=<T>(initial:T)=>{
  const index=slot(initial);
  return [slots[index],(next:T|((before:T)=>T))=>{slots[index]=typeof next==="function"?(next as (before:T)=>T)(slots[index] as T):next;}];
 };
 const useEffect=(effect:()=>void,deps:unknown[])=>{
  const index=slot<unknown[]|null>(null),prior=slots[index] as unknown[]|null;
  if(prior&&prior.length===deps.length&&deps.every((value,i)=>Object.is(value,prior[i])))return;
  slots[index]=deps;
  effects.push(effect);
 };
 return {
  react:{useRef,useState,useEffect,useLayoutEffect:useEffect,useMemo:(factory:()=>unknown)=>factory(),useCallback:(callback:unknown)=>callback},
  render<T>(component:()=>T){cursor=0;const result=component();for(const effect of effects.splice(0))effect();return result;},
 };
}
const jsx=(type:string,props:Node["props"]):Node=>({type,props});
function nodes(root:unknown,predicate:(node:Node)=>boolean):Node[]{
 if(Array.isArray(root))return root.flatMap(item=>nodes(item,predicate));
 if(!root||typeof root!=="object"||!("props" in root))return [];
 const node=root as Node;
 return [...(predicate(node)?[node]:[]),...nodes(node.props.children,predicate)];
}
function style(value:unknown):Record<string,any>{
 if(Array.isArray(value))return Object.assign({},...value.map(style));
 if(typeof value==="function")return value();
 return value&&typeof value==="object"?value:{};
}

function mount(width:number,owner:boolean,reducedMotion=false,platform="android"){
 const navHooks=hooks(),tabHooks=hooks();
 const commands:{y:number;animated:boolean}[]=[];
 const horizontal:{x:number;animated:boolean}[]=[];
 const timing:Timing[]=[];
 let clock=0;
 const scroller={scrollTo:(command:{y:number;animated:boolean})=>commands.push(command),
  getScrollableNode:()=>platform==="web"?{scrollTo:({top,behavior}:{top:number;behavior:string})=>commands.push({y:top,animated:behavior==="smooth"})}:undefined};
 const reanimated={
  __esModule:true,default:{View:"AnimatedView"},useReducedMotion:()=>reducedMotion,
  useAnimatedStyle:(worklet:()=>unknown)=>worklet,
  withTiming:(to:Geometry,{duration}:Timing)=>{
   const request={to,duration};timing.push(request);return request;
  },
  useSharedValue:(initial:Geometry)=>tabHooks.react.useRef((()=>{
   let from=initial,to=initial,started=0,duration=0;
   return {
    get value():Geometry{
     const p=duration?Math.min(1,(clock-started)/duration):1;
     return {x:from.x+(to.x-from.x)*p,width:from.width+(to.width-from.width)*p};
    },
    set value(next:Geometry|Timing){
     from=this.value;started=clock;to="to" in next?next.to:next;
     duration="to" in next?next.duration:0;
    },
   };
  })()).current,
 };
 const reanimatedHooks={"react-native-reanimated":reanimated};
 const {useProfileSectionNavigation}=load<typeof import("../src/state/useProfileSectionNavigation.ts")>("src/state/useProfileSectionNavigation.ts",{
  ...reanimatedHooks,react:navHooks.react,"../lib/profile-section-scroll":{scrollProfileWeb},
  "react-native":{
   Platform:{OS:platform},Animated:{Value:class{},event:(_:unknown,{listener}:{listener:unknown})=>listener},
  },
 });
 const {ProfileSectionTabs}=load<typeof import("../src/components/ProfileSharedSections.tsx")>("src/components/ProfileSharedSections.tsx",{
  ...reanimatedHooks,react:tabHooks.react,"react/jsx-runtime":{jsx,jsxs:jsx},
  "react-native":{View:"View",Text:"Text",Pressable:"Pressable",ScrollView:"ScrollView",useWindowDimensions:()=>({width,fontScale:1})},
  "../state/ThemeProvider":{useTheme:()=>({theme:"light"})},
  "../theme/jobeen":{jobeenTokens:()=>({ink,surface})},
  "../theme/control-metrics":{JOBEEN_CONTROL,PROFILE_SEGMENTED,PROFILE_CONTROL_RHYTHM},
  "../theme/ProfileTypographyScope":{useRoyalHiveTypography:()=>royalHiveTypography(width,true)},
  "../theme/navigation-fade":{sectionSatinGeometry:()=>({}),sectionSatinPath:()=>""},
 });
 let navigation=navHooks.render(useProfileSectionNavigation);
 type ScrollRef=NonNullable<typeof navigation.profileScroll.current>;
 navigation.profileScroll.current=scroller as unknown as ScrollRef;
 navigation.setTabOffset(360);
 let tree!:Node;
 const buttons=()=>nodes(tree,node=>node.props.accessibilityRole==="tab");
 const parts=(id:string)=>nodes(tree,node=>node.props.testID===id);
 function render(){
  navigation=navHooks.render(useProfileSectionNavigation);
  tree=tabHooks.render(()=>ProfileSectionTabs({
   section:navigation.section,onSelect:navigation.selectSection,pinned:navigation.tabsPinned,showPrivateJCards:owner,
  })) as unknown as Node;
 }
 render();
 const scroll=nodes(tree,node=>node.type==="ScrollView")[0];
 scroll.props.ref.current={scrollTo:(command:{x:number;animated:boolean})=>horizontal.push(command)};
 const viewport=width-(width<380?10:20);
 scroll.props.onLayout({nativeEvent:{layout:{width:viewport}}});
 const minimums=owner?[76,50,61,58,57]:[83,58,68,65];
 const remaining=viewport-minimums.reduce((sum,n)=>sum+n,0)-2*PROFILE_SEGMENTED.horizontalInset;
 const widths=minimums.map(size=>size+Math.max(0,Math.floor(remaining/minimums.length)));
 let x=PROFILE_SEGMENTED.horizontalInset;
 const layouts=widths.map(width=>{const layout={x,width};x+=width;return layout;});
 buttons().forEach((node,index)=>node.props.onLayout({nativeEvent:{layout:layouts[index]}}));
 render();
 function geometry(){
  const [pill]=parts("profile-section-capsule");
  assert.equal(parts("profile-section-capsule").length,1);
  const frame=style(pill.props.style);
  return {x:frame.transform[0].translateX,width:frame.width};
 }
 function scrollTo(y:number){(navigation.onProfileScroll as unknown as (event:unknown)=>void)({nativeEvent:{contentOffset:{y}}});render();}
 return {
  buttons,parts,render,geometry,layouts,commands,horizontal,timing,scrollTo,
  navigation:()=>navigation,press:(index:number)=>buttons()[index].props.onPress(),
  advance:(ms:number)=>{clock+=ms;},
 };
}

test("Measured owner and visitor labels stay in place and follow the capsule's contrast at compact widths",()=>{
 for(const width of [320,360,390,440])for(const owner of [true,false]){
  const f=mount(width,owner),count=owner?5:4;
  assert.deepEqual(f.buttons().map(button=>button.props.accessibilityLabel),labels.slice(0,count));
  assert.deepEqual(f.geometry(),f.layouts[1]);
  assert.ok(f.buttons().every(button=>style(button.props.style).minWidth===48));
  f.press(count-1);
  // A tap only requests selection. No independent capsule target is written.
  assert.equal(f.timing.length,0);
  f.render();
  assert.equal(f.navigation().section,sections[count-1]);
  assert.equal(f.timing.length,1);
  f.advance(100);
  const frame=f.geometry(),[active]=f.parts("profile-section-active-labels");
  assert.ok(frame.x>f.layouts[1].x&&frame.x<f.layouts[count-1].x);
  assert.equal(style(active.props.style).transform[0].translateX,-frame.x);
  assert.deepEqual((active.props.children as Node[]).map(label=>({x:style(label.props.style).left,width:style(label.props.style).width})),f.layouts);
  assert.deepEqual(nodes(active,node=>node.type==="Text").map(label=>[label.props.children,style(label.props.style).color]),labels.slice(0,count).map(label=>[label,surface]));
  for(const button of f.buttons()){
   const visible=nodes(button,node=>node.type==="Text"&&style(node.props.style).opacity!==0);
   assert.deepEqual(visible.map(label=>[label.props.children,style(label.props.style).color]),[[button.props.accessibilityLabel,ink]]);
  }
  assert.equal(style(f.parts("profile-section-capsule")[0].props.style).overflow,"hidden");
  f.advance(200);
  assert.deepEqual(f.geometry(),f.layouts[count-1]);
  if(width>=360)assert.deepEqual(f.horizontal,[]);
 }
});

test("Rapid presses can reverse a single capsule from its current frame, and the last content wins",()=>{
 const f=mount(320,true);
 f.press(4);f.render();
 f.advance(85);
 const crossing=f.geometry();
 f.press(3);f.press(2);f.press(0);f.press(1);f.render();
 assert.equal(f.navigation().section,"grid");
 assert.equal(f.buttons().filter(button=>button.props.accessibilityState.selected)[0].props.accessibilityLabel,"Todo");
 assert.deepEqual(f.geometry(),crossing);
 assert.equal(f.timing.length,2);
 f.advance(100);
 assert.ok(f.geometry().x<crossing.x);
 assert.equal(f.geometry().width,crossing.width+(f.layouts[1].width-crossing.width)*100/230);
 f.advance(200);
 assert.deepEqual(f.geometry(),f.layouts[1]);
 const still=f.geometry();
 f.press(0);f.press(1);f.render();
 assert.equal(f.timing.length,2);
 assert.deepEqual(f.geometry(),still);
 assert.deepEqual(f.commands,[{y:360,animated:true}]);
});

test("The vertical accordion honors reversals and real scroll position on Android and web",()=>{
 for(const platform of ["android","web"]){
  const f=mount(360,true,false,platform);
  f.scrollTo(200);f.press(3);f.render();
  f.scrollTo(270);f.press(2);f.render();
  assert.deepEqual(f.commands,[{y:360,animated:true}]);
  f.scrollTo(110);
  assert.equal(f.navigation().tabsPinned,false);
  assert.equal(f.commands.length,1,"A direction reversal must not trigger another scroll");
  f.navigation().onScrollBeginDrag();
  f.press(0);f.render();
  assert.deepEqual(f.commands.at(-1),{y:360,animated:true});
  f.scrollTo(361);f.press(4);f.render();
  assert.equal(f.navigation().tabsPinned,true);
  assert.equal(f.commands.length,2,"At the pin point a tap does not move the vertical scroll");
  f.scrollTo(840);f.press(1);f.render();
  assert.deepEqual(f.commands.at(-1),{y:360,animated:false});
  f.scrollTo(360);f.scrollTo(349);f.scrollTo(120);f.scrollTo(0);
  assert.equal(f.navigation().tabsPinned,false);
  assert.equal(f.commands.length,3);
 }
});
test("Reduced motion snaps on the same committed section, and route selection leaves vertical position alone",()=>{
 const f=mount(320,true,true);
 f.navigation().setSection("videos");f.render();
 assert.deepEqual(f.geometry(),f.layouts[3]);
 assert.deepEqual(f.commands,[]);
 f.press(4);f.render();
 assert.deepEqual(f.geometry(),f.layouts[4]);
 assert.deepEqual(f.timing,[]);
 assert.deepEqual(f.commands,[{y:360,animated:false}]);
});

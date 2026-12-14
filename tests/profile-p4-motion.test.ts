import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import ts from "typescript";
import type {ProfileSection} from "../src/components/ProfileSharedSections.tsx";
import * as scroll from "../src/lib/profile-section-scroll.ts";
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
 let cursor=0,stateWrites=0;
 const slot=<T>(initial:T)=>{
  const index=cursor++;
  if(!(index in slots))slots[index]=initial;
  return index;
 };
 const useRef=<T>(current:T)=>{
  const index=slot({current});
  return slots[index] as {current:T};
 };
 const useState=<T>(initial:T|(()=>T))=>{
  const index=cursor++;
  if(!(index in slots))slots[index]=typeof initial==="function"?(initial as ()=>T)():initial;
  return [slots[index],(next:T|((before:T)=>T))=>{
   const before=slots[index] as T;
   const value=typeof next==="function"?(next as (before:T)=>T)(before):next;
   if(!Object.is(value,before))stateWrites++;
   slots[index]=value;
  }];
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
  stateWrites:()=>stateWrites,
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

function mount(width:number,owner:boolean,reducedMotion=false,platform="android",topInset=0){
 const navHooks=hooks(),tabHooks=hooks(),wrapperHooks=hooks();
 const commands:{y:number;animated:boolean}[]=[];
 const horizontal:{x:number;animated:boolean}[]=[];
 const timing:Timing[]=[];
 const pendingScroll:(()=>void)[]=[];
 let clock=0;
 const scroller={scrollTo:(command:{y:number;animated:boolean})=>commands.push(command),
  getScrollableNode:()=>platform==="web"?{scrollTo:()=>assert.fail("RN Web overwrites the DOM scrollTo method"),scroll:({top,behavior}:{top:number;behavior:string})=>commands.push({y:top,animated:behavior==="smooth"})}:undefined};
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
  "react-native-reanimated":{...reanimated,
   useSharedValue:(value:number)=>navHooks.react.useRef({value}).current,
   useAnimatedScrollHandler:(handler:unknown)=>handler,
   runOnJS:(callback:(y:number)=>void)=>(y:number)=>pendingScroll.push(()=>callback(y)),
  },
  react:navHooks.react,"../lib/profile-section-scroll":scroll,
  "react-native":{
   Platform:{OS:platform},Animated:{Value:class{setValue(){}}},
  },
 });
 const tabModules={
  ...reanimatedHooks,"react/jsx-runtime":{jsx,jsxs:jsx},
  "react-native":{View:"View",Text:"Text",Pressable:"Pressable",ScrollView:"ScrollView",useWindowDimensions:()=>({width,fontScale:1})},
  "../state/ThemeProvider":{useTheme:()=>({theme:"light"})},
  "../theme/jobeen":{jobeenTokens:()=>({ink,surface})},
  "../theme/control-metrics":{JOBEEN_CONTROL,PROFILE_SEGMENTED,PROFILE_CONTROL_RHYTHM},
  "../theme/typography":{royalHiveTypography},
  "../theme/navigation-fade":{sectionSatinGeometry:()=>({top:0}),sectionSatinPath:()=>""},
 };
 const {ProfileSectionTabs}=load<typeof import("../src/components/ProfileSharedSections.tsx")>("src/components/ProfileSharedSections.tsx",{
  ...tabModules,react:wrapperHooks.react,"./ProfileSegmentedSelector":{ProfileSegmentedSelector:"ProfileSegmentedSelector"},
 });
 const {ProfileSegmentedSelector}=load<typeof import("../src/components/ProfileSegmentedSelector.tsx")>("src/components/ProfileSegmentedSelector.tsx",{
  ...tabModules,react:tabHooks.react,
 });
 const renderNavigation=()=>navHooks.render(()=>useProfileSectionNavigation(owner,topInset));
 let navigation=renderNavigation();
 type ScrollRef=NonNullable<typeof navigation.profileScroll.current>;
 navigation.profileScroll.current=scroller as unknown as ScrollRef;
 navigation.setTabOffset(360);
 let tree!:Node;
 const buttons=()=>nodes(tree,node=>node.props.accessibilityRole==="tab");
 const parts=(id:string)=>nodes(tree,node=>node.props.testID===id);
 function render(){
  navigation=renderNavigation();
  const wrapper=wrapperHooks.render(()=>ProfileSectionTabs({
   section:navigation.section,onSelect:navigation.selectSection,showPrivateJCards:owner,
  }));
  const [selector]=nodes(wrapper,node=>node.type==="ProfileSegmentedSelector");
  tree=tabHooks.render(()=>ProfileSegmentedSelector(selector.props as Parameters<typeof ProfileSegmentedSelector<ProfileSection>>[0])) as unknown as Node;
 }
 render();
 const tabScroll=nodes(tree,node=>node.type==="ScrollView")[0];
 tabScroll.props.ref.current={scrollTo:(command:{x:number;animated:boolean})=>horizontal.push(command)};
 const viewport=width-(width<380?10:20);
 tabScroll.props.onLayout({nativeEvent:{layout:{width:viewport}}});
 const minimums=owner?[76,50,61,58,57]:[83,58,68,65];
 const remaining=viewport-minimums.reduce((sum,n)=>sum+n,0)-2*PROFILE_SEGMENTED.innerGap;
 const widths=minimums.map(size=>size+Math.max(0,Math.floor(remaining/minimums.length)));
 let x=PROFILE_SEGMENTED.innerGap;
 const layouts=widths.map(width=>{const layout={x,width};x+=width;return layout;});
 buttons().forEach((node,index)=>node.props.onLayout({nativeEvent:{layout:layouts[index]}}));
 render();
 function geometry(){
  const [pill]=parts("profile-section-capsule");
  assert.equal(parts("profile-section-capsule").length,1);
  const frame=style(pill.props.style);
  return {x:frame.transform[0].translateX,width:frame.width};
 }
 function scrollFrame(y:number){(navigation.onProfileScroll as unknown as (event:unknown)=>void)({contentOffset:{y}});}
 function flushScroll(){for(const callback of pendingScroll.splice(0))callback();}
 function scrollTo(y:number){scrollFrame(y);flushScroll();render();}
 return {
  buttons,parts,render,geometry,layouts,commands,horizontal,timing,scrollTo,scrollFrame,flushScroll,
  navigationWrites:navHooks.stateWrites,
  navigation:()=>navigation,press:(index:number)=>buttons()[index].props.onPress(),
  advance:(ms:number)=>{clock+=ms;},
 };
}

test("An edge-to-edge hero pins and aligns the tabs below the status inset",()=>{
 for(const [width,inset] of [[320,24],[360,24],[402,62]]){
  for(const [owner,platform] of [[true,"android"],[false,"ios"],[true,"web"]] as const){
   const f=mount(width,owner,false,platform,inset);
   const anchor=360-inset;
   f.scrollTo(anchor-3);
   assert.equal(f.navigation().pin.getSnapshot(),false);
   f.press(0);f.render();
   assert.deepEqual(f.commands,[{y:anchor,animated:true}]);
   f.scrollTo(anchor+30);
   assert.equal(f.navigation().pin.getSnapshot(),true);
   if(platform==="android"){
    const styleForTabs=f.navigation().tabsStyle as unknown as ()=>{transform:{translateY:number}[]};
    assert.equal(styleForTabs().transform[0].translateY,30);
   }
  }
 }
});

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
  assert.equal(f.timing[0].duration,180);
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
 assert.equal(f.geometry().width,crossing.width+(f.layouts[1].width-crossing.width)*100/PROFILE_SEGMENTED.duration);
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
  assert.equal(f.navigation().pin.getSnapshot(),false);
  assert.equal(f.commands.length,1,"A direction reversal must not trigger another scroll");
  f.navigation().onScrollBeginDrag();
  f.press(0);f.render();
  assert.deepEqual(f.commands.at(-1),{y:360,animated:true});
  f.scrollTo(361);f.press(4);f.render();
  assert.equal(f.navigation().pin.getSnapshot(),true);
  assert.equal(f.commands.length,2,"At the pin point a tap does not move the vertical scroll");
  f.scrollTo(840);f.press(1);f.render();
  assert.deepEqual(f.commands.at(-1),{y:360,animated:false});
  f.scrollTo(360);f.scrollTo(349);f.scrollTo(120);f.scrollTo(0);
  assert.equal(f.navigation().pin.getSnapshot(),false);
  assert.equal(f.commands.length,3);
 }
});

test("Android pins its in-flow menu from the same UI sample as the hero, even with React behind",()=>{
 const f=mount(320,true);
 const {pin,heroStyle,tabsStyle,androidSticky}=f.navigation();
 const pinStates:boolean[]=[];
 const unsubscribe=pin.subscribe(()=>pinStates.push(pin.getSnapshot()));
 const capsule=f.geometry();
 const writes=f.navigationWrites();
 assert.equal(androidSticky,true);
 for(const y of [-8,0,307,353,358,359,360,361,394,800,415,360,358,340,120,0]){
  f.scrollFrame(y);
  const tabsY=360-y+style(tabsStyle).transform[0].translateY;
  assert.equal(tabsY,Math.max(0,360-y),"The menu stays at its measured anchor or the viewport top");
  assert.equal(style(heroStyle).transform[0].translateY,Math.max(0,Math.min(320,y/2)));
  assert.deepEqual(f.geometry(),capsule,"Vertical scrolling must not touch the selection capsule");
 }
 assert.deepEqual(pinStates,[],"The UI position does not require a React commit");
 f.flushScroll();
 assert.deepEqual(pinStates,[true,false],"Only the pin crossings notify the shadow and controls");
 assert.equal(f.navigationWrites(),writes,"The profile screen receives no React state writes from a scroll frame");
 assert.deepEqual(f.commands,[],"User scrolling never issues a second scroll command");
 unsubscribe();
});

test("Visitor chrome keeps its approved position and opacity through the same retreat interval",()=>{
 assert.deepEqual([0,300,308,334,360,500,350,308].map(y=>scroll.profileChromeRetreat(y,360,52)),
  [0,0,0,0.5,1,1,42/52,0]);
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

import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const read=(path:string)=>readFileSync(path,"utf8");
const tabs=read("src/app/(tabs)/_layout.tsx");
const shared=read("src/components/SharedBottomNavigation.tsx");
const icons=read("src/components/JobinTabIcon.tsx");
const messages=read("src/components/JobeenMessageIcon.tsx");

test("Five tabs switch from an outline to a fill without changing routes",()=>{
 for(const route of ['name:"index"','name:"shop"','name:"videos"','name:"inbox"','name:"profile"'])
  assert.ok(tabs.includes(route),"Missing tab "+route);
 for(const id of ["index","profile"])
  assert.ok(icons.includes('name==="'+id+'"&&(focused'),"Missing both icon states "+id);
 assert.ok(icons.includes('name==="videos"&&<>'),"Missing Videos states");
 assert.ok(icons.includes('{focused\n    ?<Path d={HEXA_PLAY+'),"Missing filled Videos state");
 assert.ok(icons.includes('d={HEXA_PLAY} {...stroke}'),"Missing outlined Videos state");
 assert.ok(icons.includes('if(name==="inbox")return <JobeenMessageIcon size={size} color={color} filled={focused}/>;'));
 assert.ok(icons.includes('if(name==="shop")return <Ionicons name={focused?"bag-handle":"bag-handle-outline"}'));
 assert.ok(messages.includes("if(!filled)return"));
 assert.ok(messages.includes('fillRule="evenodd"'));
 assert.ok(icons.includes('fillRule="evenodd"'));
 const desktop=read("src/components/DesktopShell.tsx");
 assert.ok(desktop.includes("bottomItems.map"));
 assert.ok(desktop.includes('item.id==="videos"?openVideos():router.navigate(item.path)'));
 assert.ok(tabs.includes('tabBarButtonTestID:"tab-"+route.name'));
});
test("Selected tab uses icon fill, never a large colored circle",()=>{
 assert.ok(!tabs.includes('LIGHT_JOBEEN.yellow'));
 assert.ok(!tabs.includes("backgroundColor:selected?"));
 assert.ok(!tabs.includes("borderRadius:999"));
 assert.ok(tabs.includes('tabBarActiveTintColor:colors.ink,tabBarInactiveTintColor:colors.ink'));
});
test("Keep Videos bigger, keyboard behavior, notification badge and inset",()=>{
 assert.ok(shared.includes('size={item.id==="videos"?(width<375?28:30)*1.15:(width<375?23:25)}'));
 assert.ok(shared.includes('item.id==="inbox"&&unreadInbox>0'));
 assert.ok(tabs.includes("tabBarHideOnKeyboard:true"));
 assert.ok(tabs.includes("height:NAVIGATION_BOTTOM_HEIGHT+inset.bottom"));
 assert.ok(shared.includes("paddingBottom:geometry.paddingBottom"));
 assert.ok(shared.includes("paddingTop:geometry.paddingTop"));
 assert.ok(shared.includes("paddingHorizontal:geometry.sideMargin"));
 assert.ok(shared.includes('<NavigationFade/>'));
 assert.ok(tabs.includes('pathname==="/streams"||pathname.endsWith("/streams")'));
 assert.ok(tabs.includes('const {colors}=useTheme()'));
});
test("Message bubbles have both hollow and solid modes with transparent holes",()=>{
 assert.ok(messages.includes('filled=true'));
 assert.ok(messages.includes('<Circle cx={23.5}'));
 assert.ok(messages.includes('fillRule="evenodd"'));
 assert.ok(!messages.includes('fill="#FFFFFF"'));
});

test("Optical sizing balances Casa, JShop and Perfil against Mensajes",()=>{
 assert.ok(icons.includes('viewBox=isVideo?"0 0 52 52":name==="streams"?"0 0 28 28":"2 2 24 24"'));
 assert.ok(icons.includes('strokeWidth:coordinateSize*1.55/size'));
 assert.ok(icons.includes('const HOME_SILHOUETTE='));
 assert.ok(icons.includes('const HOME_FILLED='));
 assert.ok(icons.includes('const PROFILE_SHOULDERS='));
 assert.ok(icons.includes('if(name==="shop")return <Ionicons name={focused?"bag-handle":"bag-handle-outline"}'));
});
test("Video triangle uses the same centered geometry in both tab states",()=>{
 assert.ok(icons.includes('const HEXA_PLAY='));
 assert.ok(icons.includes('const HEXA_TRIANGLE='));
 assert.ok(icons.includes('d={HEXA_PLAY+" "+HEXA_TRIANGLE}'));
 assert.ok(icons.includes('d={HEXA_TRIANGLE} {...stroke}'));
 assert.ok(!icons.includes('<Rect '));
 assert.ok(shared.includes('(width<375?28:30)*1.15'));
 assert.ok(shared.includes('width:48,height:48,alignItems:"center",justifyContent:"center"'));
});

test("Inbox uses the approved text-only Royal Hive Personal and Commercial selector without changing global icons",()=>{
 const inbox=read("src/app/(tabs)/inbox.tsx");
 const selector=read("src/components/ProfileSegmentedSelector.tsx");
 assert.ok(inbox.includes('import {ProfileSegmentedSelector} from "../../components/ProfileSegmentedSelector"'));
 assert.ok(inbox.includes('id:"personal",label:"Personal"'));
 assert.ok(inbox.includes('id:"commercial",label:"Comercial"'));
 assert.ok(inbox.includes('id:"jshop",label:"JShop"'));
 assert.ok(inbox.includes('options={inboxTabs} value={tab} onSelect={selectTab}'));
 assert.ok(inbox.includes('onPress={()=>selectCommercial(option.id)}'));
 assert.ok(inbox.includes('accessibilityState={{selected}}'));
 assert.ok(selector.includes('accessibilityState={{selected}}'));
 assert.ok(selector.includes('onPress={()=>onSelect(option.id)}'));
 assert.ok(icons.includes('if(name==="inbox")return <JobeenMessageIcon size={size} color={color} filled={focused}/>;'));
 assert.ok(icons.includes('if(name==="shop")return <Ionicons name={focused?"bag-handle":"bag-handle-outline"}'));
});
test("Approved rounded honeycomb icon rule is preserved for future work",()=>{
 const rules=read("AGENTS.md");
 assert.ok(rules.includes("Norma visual de iconografía Jobeen"));
 assert.ok(rules.includes("Hexa Play A"));
 assert.ok(rules.includes("No compilar ni generar un APK sin autorización explícita"));
 assert.ok(icons.includes('strokeLinecap:"round"'));
 assert.ok(icons.includes('strokeLinejoin:"round"'));
});

test("Home doorway has rounded shoulders and an open outline at the base",()=>{
 assert.ok(icons.includes("const HOME_OUTLINE="));
 assert.ok(icons.includes('H17.1";'));
 assert.ok(icons.includes("const HOME_DOOR_OUTLINE="));
 assert.ok(icons.includes("Q10.9 15.6 12.6 15.6 H15.4 Q17.1 15.6 17.1 17.3"));
 assert.ok(icons.includes("<Path d={HOME_OUTLINE} {...stroke}/>"));
 assert.ok(!icons.includes("<Path d={HOME_SILHOUETTE} {...stroke}/>"));
 assert.ok(icons.includes('<Path d={HOME_FILLED} fill={color}/>'));
 assert.ok(!icons.includes('HOME_SILHOUETTE+" "+HOME_DOOR'));
 assert.ok(icons.includes('H17.1 V17.3 Q17.1 15.6 15.4 15.6 H12.6 Q10.9 15.6 10.9 17.3 V24 Z'));
});
test("Message bubble outline has identical round weights without cropped edges",()=>{
 assert.equal(messages.split("strokeWidth={7.2}").length-1,2);
 assert.equal(messages.split('viewBox="-4 -4 108 108"').length-1,2);
 assert.ok(messages.includes('strokeLinecap="round" strokeLinejoin="round"'));
 assert.ok(messages.includes('fillRule="evenodd"'));
});
test("Floating tab bar adds approved bottom gap while preserving 48 dp icon targets and safe-area clearance",()=>{
 assert.ok(tabs.includes("height:NAVIGATION_BOTTOM_HEIGHT+inset.bottom"));
 assert.ok(shared.includes("paddingHorizontal:geometry.sideMargin,paddingTop:geometry.paddingTop,paddingBottom:geometry.paddingBottom"));
 assert.ok(shared.includes('minHeight:48'));
 assert.ok(shared.includes('width:48,height:48,alignItems:"center",justifyContent:"center"'));
});

test("Only Videos has a gentle shadow behind its honeycomb outline",()=>{
 assert.ok(icons.includes('name==="videos"&&<>'));
 assert.equal(icons.split('transform="translate(0 1.4)"').length-1,1);
 assert.equal(icons.split('transform="translate(0 0.8)"').length-1,1);
 assert.ok(icons.includes('opacity={0.075}'));
 assert.ok(icons.includes('opacity={0.07}'));
 assert.ok(!tabs.includes('shadowOpacity:0.16'));
});
test("Shared create hexagon softens every corner and preserves the action",()=>{
 const create=read("src/components/JobeenCreateIcon.tsx");
 const menu=read("src/components/JobeenCreateMenu.tsx");
 assert.ok(create.includes('M14.8 4.25 Q16 3.55 17.2 4.25'));
 assert.ok(create.includes('strokeLinecap="round" strokeLinejoin="round"'));
 assert.ok(create.includes('M16 10.7V21.3M10.7 16H21.3'));
 assert.ok(menu.includes('<JobeenCreateIcon size={compact?HOME_NAVIGATION_SATIN.createIcon:30}/>'));
 assert.ok(menu.includes('onPress={()=>visible?setVisible(false):open()}'));
});

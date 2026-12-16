import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {CommonActions,TabRouter} from "@react-navigation/routers";

const source=readFileSync("src/app/(tabs)/_layout.tsx","utf8");
const options={routeNames:["create","streams","academy","index","shop","videos","inbox","profile"],routeParamList:{},routeGetIdList:{}};
test("Android Back follows real tab history instead of the unvisited hidden creator",()=>{
 assert.match(source,/<Tabs initialRouteName="streams" backBehavior="fullHistory"/);
 const router=TabRouter({initialRouteName:"streams",backBehavior:"fullHistory"});
 let state=router.getInitialState(options);
 const navigate=(name:string)=>{
  const next=router.getStateForAction(state,CommonActions.navigate(name),options);
  assert.ok(next&&next.stale===false);
  state=next;
 };
 const back=()=>{
  const next=router.getStateForAction(state,CommonActions.goBack(),options);
  assert.ok(next&&next.stale===false);
  state=next;
  return state.routes[state.index].name;
 };
 for(const name of ["index","profile","shop","profile","inbox","videos","academy"])navigate(name);
 for(const expected of ["videos","inbox","profile","shop","profile","index","streams"])assert.equal(back(),expected);
 assert.equal(router.getStateForAction(state,CommonActions.goBack(),options),null);
});
test("Explicit Flash creation remains a supported route, never a synthetic Back target",()=>{
 assert.match(source,/<Tabs.Screen name="create" options=\{\{href:null\}\}/);
 const router=TabRouter({initialRouteName:"streams",backBehavior:"fullHistory"});
 const initial=router.getInitialState(options);
 const home=router.getStateForAction(initial,CommonActions.navigate("index"),options);
 assert.ok(home&&home.stale===false);
 const create=router.getStateForAction(home,CommonActions.navigate("create",{mode:"flash"}),options);
 assert.ok(create&&create.stale===false);
 assert.equal(create.routes[create.index].name,"create");
 assert.deepEqual(create.routes[create.index].params,{mode:"flash"});
 const previous=router.getStateForAction(create,CommonActions.goBack(),options);
 assert.ok(previous&&previous.stale===false);
 assert.equal(previous.routes[previous.index].name,"index");
});

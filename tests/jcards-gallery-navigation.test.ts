import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const source=(path:string)=>readFileSync(path,"utf8");
const tabs=source("src/components/ProfileSharedSections.tsx");
const owner=source("src/app/(tabs)/profile.tsx");
const visitor=source("src/app/jcard.tsx");
const gallery=source("src/components/SavedJCardsGallery.tsx");
test("Owner tabs are Acerca de, Todo, En vivo, Videos, JCards in that order",()=>{
 const values=['id:"cv"','id:"grid"','id:"live"','id:"videos"','id:"jcards"'].map(id=>tabs.indexOf(id));
 assert.ok(values.every((x,i)=>x>0&&(i===0||x>values[i-1])));
 assert.ok(!tabs.includes('label:"Inicio"'));
 assert.ok(tabs.includes('label:"JCards"'));
 assert.ok(owner.includes("showPrivateJCards/>"));
 assert.ok(owner.includes('mode==="jcards"&&ownerId&&workspaceSession&&<SavedJCardsGallery key={ownerId+":"+workspaceSession} owner={ownerId} expectedSession={workspaceSession} scrollY={profileScrollY} scrollTo={walletScrollTo} onDragging={setWalletDragging}/>'));
});
test("Saved JCards are private; visitor tabs do not expose owner gallery",()=>{
 assert.ok(tabs.includes('const visitorTabs=tabs.filter(tab=>tab.id!=="jcards")'));
 assert.ok(tabs.includes("showPrivateJCards=false"));
 assert.ok(!visitor.includes("showPrivateJCards"));
 assert.ok(!visitor.includes("SavedJCardsGallery"));
 assert.ok(owner.includes('useProfileSectionNavigation('));
 assert.ok(visitor.includes('useProfileSectionNavigation('));
});
test("Saved JCards are live references; only a genuinely empty collection shows an empty state",()=>{
 assert.ok(gallery.includes("Todavía no guardaste ninguna JCard"));
 assert.ok(gallery.includes("listSavedJCards"));
 assert.ok(gallery.includes("useFocusEffect"));
 assert.ok(gallery.includes("item.available"));
 assert.ok(!gallery.includes("AsyncStorage"));
 assert.ok(!gallery.includes("DEMO_SAVED_JCARDS"));
});
test("Preserve both already-approved parallax accordion interactions verbatim",()=>{
 for(const page of [owner,visitor]){
  assert.ok(page.includes("zIndex:0},heroStyle]"));
  assert.ok(page.includes("stickyHeaderIndices"));
  assert.equal(page.includes("function VisitorProfileChrome("),page===visitor,"Only visitor retains top navigation retreat");
  assert.ok(page.includes("pin={pin}"));
 }
});

test("Visitor JCard and JShop screens have a safe exit when opened without app history",()=>{
 const jcardExit='onPress={()=>router.canGoBack()?router.back():router.replace("/")}';
 const jshopExit='()=>router.canGoBack()?router.back():router.replace("/(tabs)/shop")';
 assert.ok(visitor.includes('accessibilityLabel="Volver" '+jcardExit),"JCard direct link can return to Casa");
 const map=source("src/app/jshop/map.tsx");
 const recent=source("src/app/jshop/recent.tsx");
 assert.ok(map.includes('label="Cerrar mapa" onPress={'+jshopExit+'}'),"map close can return to JShop");
 assert.ok(map.includes('action={{title:"Volver",onPress:'+jshopExit+'}}'),"map error can return to JShop");
 assert.ok(recent.includes('label="Cerrar historial" onPress={'+jshopExit+'}'),"history close can return to JShop");
});

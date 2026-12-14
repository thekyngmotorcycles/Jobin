import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import {walletCategory,walletGroups,walletResults,walletHighlights,walletPrivateGroups,walletLabels,walletUnifiedGroups,walletGroupStorage,walletDragItems,walletDragDestination,walletContactUri,walletStackMetrics,walletStackRange,walletStackTarget,mergeWalletProjection,walletMoveKeys,walletRanks,walletStackPresentation,walletStackWidth,walletStackWidthDp,walletCategoryTileWidth} from "../src/lib/jcard-wallet.ts";
import type {SavedJCard} from "../src/lib/saved-jcards";
const make=(id:string,values:Partial<SavedJCard>={}):SavedJCard=>({targetId:id,side:"business",title:"Empresa "+id,subtitle:"Climatización HVAC",favorite:false,savedAt:"2026-11-20",available:true,...values});
const a=make("a",{favorite:true}),b=make("b",{subtitle:"Electricidad",savedAt:"2026-11-25"}),c=make("c",{side:"personal",title:"Profesional",subtitle:"JCard personal"}),hidden=make("d",{available:false,title:"JCard no disponible",subtitle:"El propietario ocultó la tarjeta"});
const items=[a,b,c,hidden];
test("Wallet search is accent insensitive, matches multiple words and retains distinct faces",()=>{
 assert.deepEqual(walletResults(items,{query:"climatizacion empresa",category:"",filter:"all",order:"recent"}),[a]);
 const same=make("a",{side:"personal",subtitle:"JCard personal"});
 assert.equal(walletResults([a,same],{query:"",category:"",filter:"all",order:"recent"}).length,2);
});
test("Groups reflect real public categories only; hidden and personal cards remain distinguishable",()=>{
 assert.equal(walletCategory(c).key,"uncategorized");assert.equal(walletCategory(hidden).key,"unavailable");
 assert.equal(walletGroups(items).reduce((n,g)=>n+g.count,0),4);
 assert.deepEqual(walletResults(items,{query:"",category:"category:maintenance",filter:"all",order:"recent",catalog:[{code:"maintenance",label:"Electricidad"}]}),[b]);
 assert.deepEqual(walletResults(items,{query:"",category:"",filter:"favorites",order:"recent"}),[a]);
 assert.deepEqual(walletHighlights(items).map(x=>x.targetId),["a","b","c"]);
});
test("Wallet uses shared typography, horizontal real cards and scoped fresh reads without false usage labels",()=>{
 const s=readFileSync("src/components/SavedJCardsGallery.tsx","utf8");
 assert.ok(s.includes("useRoyalHiveTypography()"));assert.ok(s.includes("<WalletStack"));
 assert.ok(s.includes("await warmWallet(owner,scope)"));assert.ok(s.includes("await assertMessageScope(scope)"));
 assert.ok(s.includes("!item.available||!validAction"));assert.ok(s.includes('useState<WalletOrder>("favorite")'));
 assert.ok(s.includes("setSelected(key)"));assert.ok(s.includes("recordWalletOpen(item,owner,scope)"));assert.ok(!s.includes("DEMO_SAVED_JCARDS"));
});

test("Private notes, labels and groups are searchable and group filtering preserves separate faces",()=>{
 const x=make("x",{note:"Recomendado por mi hermana",tags:["Confianza"],groups:["Mi casa"]}),y=make("y",{groups:["Trabajo"]});
 assert.deepEqual(walletResults([x,y],{query:"hermana confianza",category:"",filter:"all",order:"recent"}),[x]);
 assert.deepEqual(walletResults([x,y],{query:"",category:"",filter:"all",order:"recent",privateGroup:"mi casa"}),[x]);
 assert.deepEqual(walletPrivateGroups([x,y]).map(g=>g.label),["Confianza","Mi casa","Trabajo"]);
 assert.deepEqual(walletLabels(" Casa, casa, Trabajo "),["casa","Trabajo"]);
 assert.throws(()=>walletLabels("x".repeat(41)));
});
test("Usage ranking uses actual opens, manual ranks are deterministic and favorite highlights remain pinned",()=>{
 const x=make("x",{openCount:2,manualRank:2}),y=make("y",{openCount:5,manualRank:0}),z=make("z",{favorite:true,openCount:0,manualRank:1});
 const opts={query:"",category:"",filter:"all" as const};
 assert.deepEqual(walletResults([x,y,z],{...opts,order:"used"}),[y,x,z]);
 assert.deepEqual(walletResults([x,y,z],{...opts,order:"manual"}),[y,z,x]);
 assert.deepEqual(walletHighlights([x,y,z]),[z,y,x]);
});
test("Wallet private mutations are scope checked; SQL restricts raw rank and use updates",()=>{
 const api=readFileSync("src/lib/saved-jcards.ts","utf8"),sql=readFileSync("supabase/security-review/jcard-wallet-private-organization.sql","utf8");
 assert.ok(api.includes('.eq("saver_id",scope.owner)'));
 assert.ok(api.includes("row.saver_id===uid"));
 assert.ok(sql.includes("where saver_id=viewer and target_id=p_target and card_side=p_side"));
 assert.ok(sql.includes("can_bookmark_jcard(p_target,p_side)"));
 assert.ok(sql.includes("grant update(wallet_note,wallet_groups,wallet_tags)"));
 assert.ok(!sql.includes("grant update(wallet_open_count"));
 assert.ok(sql.includes("security invoker"));
});

test("Wallet categories use exact official codes and short display labels without changing full names",()=>{
 const moto=make("m",{subtitle:"Motocicletas y vehículos recreativos"});
 const actual=walletCategory(moto,[{code:"motorcycles",label:moto.subtitle}]);
 assert.equal(actual.key,"category:motorcycles");assert.equal(actual.shortLabel,"Motocicletas");assert.equal(actual.label,moto.subtitle);assert.equal(actual.motorcycle,true);
 assert.equal(walletCategory(a,[{code:"climate",label:"Climatización HVAC"}]).shortLabel,"Climatización");assert.equal(walletCategory(a,[{code:"climate",label:"Climatización HVAC"}]).icon,"snow-outline");
 assert.equal(walletCategory(make("u",{subtitle:"Unknown sector"})).icon,"grid-outline");
 assert.equal(walletCategory(make("en",{subtitle:"Motorcycles and recreational vehicles"}),[{code:"motorcycles",label:"Motorcycles and recreational vehicles"}]).key,"category:motorcycles");
});
test("Legacy tags become selectable groups without silent loss or duplicate counts",()=>{
 const x=make("x",{groups:["Miami","Casa"],tags:["Best Shoes","casa"]});
 assert.deepEqual(walletUnifiedGroups(x),["Miami","Casa","Best Shoes"]);
 assert.equal(walletPrivateGroups([x]).find(g=>g.key==="casa")?.count,1);
 assert.deepEqual(walletResults([x],{query:"",category:"",filter:"all",order:"recent",privateGroup:"best shoes"}),[x]);
 const all=Array.from({length:16},(_,i)=>"Grupo "+i);
 const storage=walletGroupStorage(all);assert.equal(storage.groups.length,8);assert.equal(storage.tags.length,8);assert.deepEqual(walletUnifiedGroups(storage),all);
 assert.throws(()=>walletGroupStorage([...all,"Extra"]));
});
test("Wallet compact categories and note reader keep accessible safe-area editor",()=>{
 const ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8");
 assert.ok(ui.includes("walletShortCategory(group)"));assert.ok(ui.includes('numberOfLines={2} ellipsizeMode="tail"'));
 assert.ok(ui.includes("useSafeAreaInsets()"));assert.ok(ui.includes('underlineColorAndroid={themeColors.transparent}'));
 assert.ok(ui.includes('accessibilityLabel="Leer nota completa"'));assert.ok(ui.includes("walletGroupStorage(selectedGroups)"));
 assert.ok(!ui.includes("Etiquetas privadas separadas por comas"));assert.ok(!ui.includes("Grupos privados separados por comas"));
 assert.ok(ui.includes("CategoryGlyph"));assert.ok(readFileSync("src/components/CategoryGlyph.tsx","utf8").includes('name="motorbike"'));assert.ok(ui.includes("loadWalletCatalog(owner,scope)"));
});

test("Group input is immediately editable and adds with one action without a reveal control",()=>{
 const ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8");
 assert.ok(ui.includes('accessibilityLabel="Nombre del nuevo grupo"'));
 assert.ok(ui.includes('accessibilityLabel="Agregar grupo"'));
 assert.ok(ui.includes("onSubmitEditing={addGroup}"));
 assert.ok(!ui.includes("creatingGroup")&&!ui.includes("+ Crear grupo"));
 assert.ok(ui.includes("walletGroupStorage(selectedGroups)"));
});

test("W3 personal categories require actual public official codes and do not classify hidden cards",()=>{
 const catalog=[{code:"climate",label:"Climatización HVAC"}];
 const x=make("p",{side:"personal",professionCode:"tecnico_hvac_aire_acondicionado",professionLabel:"Técnico HVAC",categoryCode:"climate"});
 assert.equal(walletCategory(x,catalog).key,"category:climate");
 assert.equal(walletCategory({...x,available:false},catalog).key,"unavailable");
 assert.equal(walletCategory({...x,categoryCode:"invented"},catalog).key,"uncategorized");
 assert.deepEqual(walletResults([x],{query:"técnico hvac",category:"",filter:"all",order:"recent",catalog}),[x]);
 assert.deepEqual(walletResults([{...x,available:false,title:"JCard no disponible",subtitle:"No disponible"}],{query:"técnico hvac",category:"",filter:"all",order:"recent",catalog}),[]);
});

test("W3 availability and contact stay purpose-specific and scoped",()=>{
 const sql=readFileSync("supabase/security-review/jcard-wallet-w3.sql","utf8");
 const api=readFileSync("src/lib/saved-jcards.ts","utf8");
 assert.ok(sql.includes("shared boolean not null default false"));
 assert.ok(sql.includes("alter table jobeen_private.wallet_availability_consent enable row level security"));
 assert.ok(sql.includes("public.jcard_public_contact_details(p_target)"));
 assert.ok(!sql.includes("public.jcard_public_contact(p_target)"));
 assert.ok(sql.indexOf("not coalesce(jobeen_private.can_bookmark_jcard(p_target,p_side),false)")<sql.indexOf("details:=public.jcard_public_contact_details(p_target)"));
 assert.ok(sql.includes("jobeen_private.public_business_card_rows()"));
 assert.ok(sql.includes("where saver_id=viewer and target_id=p_target and card_side=p_side"));
 assert.ok(!sql.includes("auth.users"));
 assert.ok(api.includes('rpc("jobeen_wallet_contact_action"'));
 assert.ok(api.includes('rpc("jobeen_wallet_set_availability_preference"'));
});

test("W3 drag uses complete exact server order",()=>{
 assert.deepEqual(walletDragItems([a,b],{total:2,keys:["b:business","a:business"]}),[b,a]);
 assert.equal(walletDragItems([a,b],{total:251,keys:["b:business","a:business"]}),null);
 assert.equal(walletDragItems([a,b],{total:2,keys:["b:business","x:personal"]}),null);
 assert.equal(walletDragDestination(1,128,64,4),3);
 assert.equal(walletDragDestination(2,-999,64,4),0);
});
test("W3 contact URI rejects unsafe values",()=>{
 assert.equal(walletContactUri("phone","+1 (555) 123-4567"),"tel:+15551234567");
 assert.equal(walletContactUri("email","a@example.com"),"mailto:a%40example.com");
 assert.equal(walletContactUri("phone","javascript:alert(1)"),null);
 assert.equal(walletContactUri("email","a@example.com\nBcc:x@y.com"),null);
});

test("W3.1 personal and business cards share a single official category and filter",()=>{
 const catalog=[{code:"commerce",label:"Comercio y ventas"},{code:"motorcycles",label:"Motocicletas"}];
 const person=make("same",{side:"personal",professionCode:"vendedor",categoryCode:"commerce",professionLabel:"Vendedor",subtitle:"JCard personal"});
 const business=make("same",{side:"business",subtitle:"Comercio"});
 const moto=make("m",{subtitle:"motorcycles"});
 assert.equal(walletCategory(person,catalog).key,"category:commerce");
 assert.equal(walletCategory(business,catalog).key,"category:commerce");
 assert.equal(walletGroups([person,business,moto],catalog).length,2);
 assert.equal(walletGroups([person,business,moto],catalog).find(g=>g.key==="category:commerce")?.count,2);
 assert.equal(walletResults([person,business,moto],{query:"",category:"category:commerce",filter:"all",order:"recent",catalog}).length,2);
});
test("W3.1 hybrid uses public portraits and separated private organization",()=>{
 const ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),api=readFileSync("src/lib/saved-jcards.ts","utf8"),sql=readFileSync("supabase/security-review/jcard-wallet-hybrid-preview.sql","utf8");
 assert.ok(ui.includes('size={photo} height={photo} shape="portrait"'));assert.ok(ui.includes("photo=expanded?60:40"));
 assert.ok(ui.includes("minHeight:expanded?76:strip+overlap"));
 assert.ok(ui.includes("backgroundColor:headerFill"));
 assert.ok(ui.includes('backgroundColor:colors.surface'));
 assert.ok(api.includes('rpc("jobeen_saved_jcard_previews_v3")'));
 assert.ok(sql.includes("from jobeen_private.saved_jcard_previews_v2()"));
 assert.ok(sql.includes("where s.saver_id=auth.uid()"));
 assert.ok(sql.includes("s.available and s.card_side='personal'"));
 assert.ok(sql.includes("s.available and s.card_side='business'"));
});

test("Wallet performance uses one scoped preview batch, compact catalogue and progressive rendering",()=>{
 const api=readFileSync("src/lib/saved-jcards.ts","utf8"),ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),sql=readFileSync("supabase/security-review/jcard-wallet-hybrid-preview.sql","utf8");
 assert.ok(api.includes("const combined=!error"));
 assert.ok(api.includes("mapSavedRow(item,combined?item:metadata.get"));
 assert.ok(api.includes("...walletPrivateFields(metadata)"));
 assert.ok(api.includes("mapSavedRow(e.row,e.row)"));
 assert.ok(api.includes('.from("profession_categories").select("code,label").eq("active",true)'));
 assert.ok(sql.includes("m.saver_id=s.saver_id and m.target_id=s.target_id and m.card_side=s.card_side"));
 assert.ok(sql.includes("m.wallet_note,m.wallet_groups,m.wallet_tags"));
 assert.ok(!sql.includes("public_business_card_rows()"));
 const stack=readFileSync("src/components/WalletStack.tsx","utf8");
 assert.ok(stack.includes("p.items.slice(0,p.limit)"));assert.ok(ui.includes("limit={renderLimit}"));
 assert.ok(ui.includes("listEnd.current===node"));
 assert.ok(ui.includes("scrollY.addListener"));
 assert.ok(ui.includes("scrollY.removeListener"));
 assert.ok(!ui.includes("thumbnailUrl(")); // no paid storage transformations
 assert.ok(readFileSync("src/app/(tabs)/profile.tsx","utf8").includes("scrollY={profileScrollY}"));
});

test("W3.2 official category gate never invents a category from legacy or inactive values",()=>{
 const catalog=[{code:"commerce",label:"Comercio y ventas"}];
 assert.equal(walletCategory(make("m",{subtitle:"motorcycles"}),catalog).key,"uncategorized");
 assert.equal(walletCategory(make("z",{subtitle:"Sector inventado"}),catalog).key,"uncategorized");
 assert.equal(walletCategory(make("c",{subtitle:"Comercio"}),catalog).key,"category:commerce");
 assert.equal(walletGroups([make("a",{subtitle:"X"}),make("b",{subtitle:"Y"})],catalog).length,1);
});
test("W3.2 favorites first without overwriting manual ranks and unrestricted manual movement",()=>{
 const list=Array.from({length:5},(_,i)=>make(String(i),{manualRank:i,favorite:i===2||i===4}));
 const opts={query:"",category:"",filter:"all" as const};
 const auto=walletResults(list,{...opts,order:"favorite"});
 assert.deepEqual(auto.map(x=>x.targetId),["2","4","0","1","3"]);
 assert.deepEqual(walletResults(list,{...opts,order:"manual"}).map(x=>x.targetId),["0","1","2","3","4"]);
 assert.deepEqual(walletStackRange(auto,1,"favorite"),[0,1]);
 assert.deepEqual(walletStackRange(list,4,"manual"),[0,4]);
 assert.equal(walletStackTarget(4,-200,[25,75,125,175,225],[0,4]),0);
 assert.equal(walletStackTarget(4,-200,[25,75,125,175,225],[3,4]),3);
 assert.equal(walletStackTarget(0,200,[25,75,125],[0,4]),2);
 assert.ok(walletStackMetrics(1,900).initialCount>walletStackMetrics(1,500).initialCount);
 assert.equal(walletStackMetrics(1,900).exposed,walletStackMetrics(1,500).exposed);
 assert.ok(walletStackMetrics(1.5,500).exposed>50);
});
test("W3.2 stack uses direct delayed gesture, one selected detail and native parent scroll",()=>{
 const stack=readFileSync("src/components/WalletStack.tsx","utf8"),ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),profile=readFileSync("src/app/(tabs)/profile.tsx","utf8");
 assert.ok(stack.includes("activateAfterLongPress(260)"));
 assert.ok(stack.includes("props.onMove(source,anchor,d.target>d.index)"));
 assert.ok(stack.includes("p.expanded&&p.details"));
 assert.ok(stack.includes("props.scrollTo(Math.max(0,scrollOffset.current+speed))"));
 assert.ok(stack.includes("clearInterval(timer.current)"));
 assert.ok(ui.includes("privateGroups.map(group=>chip"));
 assert.ok(ui.includes("<ScrollView horizontal"));
 assert.ok(ui.includes("snapshot.version,owner,scope"));
 assert.ok(profile.includes("scrollEnabled={!walletDragging}"));
 assert.ok(!ui.includes("<WalletOrderDialog"));
});

test("W3.3 local multilingual search handles synonyms and does not guess broad categories",()=>{
 const shoes=make("s",{title:"Shoes Store",subtitle:"Comercio"}),other=make("o",{title:"Other Store",subtitle:"Comercio"}),heat=make("h",{title:"HVAC Services",subtitle:"Climatización",groups:["Miami"]});
 const opts={category:"",filter:"all" as const,order:"favorite" as const};
 for(const query of ["tienda de zapatos","tienda de zapatillas","zapato","shoess store"])assert.deepEqual(walletResults([shoes,other,heat],{...opts,query}),[shoes]);
 assert.deepEqual(walletResults([shoes,other,heat],{...opts,query:"empresa calefacción en Miami"}),[heat]);
 assert.deepEqual(walletResults([shoes,other,heat],{...opts,query:"zapatos Lima"}),[]);
});
test("W3.3 fresh projection reuses identical rows but never restores revoked data or removed rows",()=>{
 const visible=make("x",{avatarRef:"old",professionLabel:"Personal",workStatus:"AVAILABLE"}),fresh={...visible},revoked=make("x",{title:"JCard no disponible",available:false,subtitle:"No disponible"});
 assert.equal(mergeWalletProjection([visible],[fresh])[0],visible);
 assert.deepEqual(mergeWalletProjection([visible],[revoked]),[revoked]);
 assert.deepEqual(mergeWalletProjection([visible],[]),[]);
 assert.deepEqual(walletMoveKeys(["a","b","c"],"c","a",false),["c","a","b"]);
 assert.equal(walletRanks([a,b],["b:business","a:business"])[0].manualRank,1);
});
test("W3.3 minimal toolbar, front card and selected-card validation",()=>{
 const ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),api=readFileSync("src/lib/saved-jcards.ts","utf8"),stack=readFileSync("src/components/WalletStack.tsx","utf8");
 assert.ok(ui.includes('accessibilityLabel="Filtros"'));assert.ok(ui.includes("flex:searchOpen?1:0"));
 assert.ok(!ui.includes(">Ordenar JCards<"));assert.ok(!ui.includes('accessibilityLabel="Actualizar mis JCards"'));
 assert.ok(ui.includes('mode==="categories"'));assert.ok(ui.includes('mode==="groups"'));
 assert.ok(ui.includes("listSavedJCards(owner,scope,item)"));assert.ok(api.includes('previewRequest.eq("target_id",only.targetId).eq("card_side",only.side)'));
 assert.ok(ui.includes("mergeWalletProjection(old,verified.items)"));assert.ok(ui.includes("walletMoveKeys(snapshot.keys"));
 assert.ok(stack.includes("index===p.items.length-1"));assert.ok(stack.includes("useAnimatedStyle"));assert.ok(stack.includes("runOnJS(jsMove)"));
 assert.ok(!stack.includes(".runOnJS(true)"));assert.ok(!ui.includes("AsyncStorage"));
});

test("W3.4 presentation brings a selected card to the front without changing saved order",()=>{
 const original=[a,b,c,hidden],shown=walletStackPresentation(original,"b:business");
 assert.deepEqual(shown,[a,c,hidden,b]);assert.deepEqual(original,[a,b,c,hidden]);
 assert.deepEqual(walletStackPresentation(original,"missing:business"),original);
 assert.deepEqual([0,1,2].map(i=>walletStackWidth(i,3)),[94,97,100]);
 assert.equal(walletStackWidth(0,250),94);
 for(const viewport of [288,328,358,408]){assert.deepEqual([0,1,2].map(i=>walletStackWidthDp(viewport,i,3)),[viewport*.94,viewport*.97,viewport].map(n=>n).map((n,i)=>viewport*[94,97,100][i]/100));}
 assert.equal(walletCategoryTileWidth(288,1),92);assert.equal(walletCategoryTileWidth(400,1),95);
});
test("W3.4 front card geometry, compact categories and original art",()=>{
 const stack=readFileSync("src/components/WalletStack.tsx","utf8"),ui=readFileSync("src/components/SavedJCardsGallery.tsx","utf8"),tabs=readFileSync("src/components/ProfileSharedSections.tsx","utf8");
 assert.ok(stack.includes("walletStackPresentation(p.items.slice(0,p.limit),p.selected)"));
 assert.ok(stack.includes("borderBottomLeftRadius:p.expanded?JCARD_MATERIAL_METRICS.radius:0"));
 assert.ok(stack.includes("walletStackWidthDp(stackWidth,index,shown.length)"));
 assert.ok(stack.includes("width:p.widthDp>0?p.widthDp:"));
 assert.ok(!stack.includes("walletStackWidth(index,shown.length,fontScale)"));
 assert.ok(ui.includes("walletCategoryTileWidth(viewport,fontScale)"));
 assert.ok(ui.includes("JobeenHoneycomb color={art.bizBorder} compact"));
 assert.ok(!tabs.includes("trackInset),borderRadius:999"));
 assert.ok(!ui.includes("readJCardAppearance"));
});

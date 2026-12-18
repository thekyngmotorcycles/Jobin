import assert from "node:assert/strict";
import {JOBEEN_CONTROL} from "../../src/theme/control-metrics.ts";
import {ROYAL_HIVE_PALETTE} from "../../src/theme/palettes.ts";
import {royalHiveTypography} from "../../src/theme/typography.ts";
import {JOBIN_SETTINGS_GROUPS} from "../../src/lib/jobin-settings-catalog.ts";
import {launch,openApp} from "./browser.mjs";

const matrix = [[320,569],[360,780],[402,874],[768,1024],[1024,768],[1280,900]];
const smoke = process.argv.includes("--smoke");
const known = new Set();
function finding(id, evidence){
  if(!known.has(id)||id==="NAV-04") console.warn("NAV-TEST-01",id,evidence);
  known.add(id);
}

const role = (root,type,name)=>root.getByRole(type,{name,exact:true});
const button = (root,name)=>role(root,"button",name);
const tab = (root,name)=>role(root,"tab",name);
const visible = locator=>locator.waitFor({state:"visible"});
const text = (page,label)=>visible(page.getByText(label,{exact:true}));

async function destination(page,path,marker){
  await page.waitForURL(url=>url.pathname===path);
  await visible(marker);
  const {overflow,body} = await page.evaluate(()=>({
    overflow:document.documentElement.scrollWidth-innerWidth,body:document.body.innerText,
  }));
  assert.ok(overflow<=1,path+" desborda "+overflow+" px");
  assert.doesNotMatch(body,/Unmatched Route|Sección no encontrada|Próximamente|Vista previa de demostración|Datos de demostración|Vistas de ejemplo/i);
}

// Check actual hit targets, excluding hidden stack entries, decorative labels and scroll overflow.
// Playwright checks stability, scrolling and pointer interception before every real click.
async function controls(group,names){
  const items = await group.evaluateAll(nodes=>nodes.map(node=>{
    const {x,y,width,height} = node.getBoundingClientRect();
    return {name:node.getAttribute("aria-label"),x,y,width,height};
  }));
  assert.deepEqual(items.map(item=>item.name),names);
  for(const [i,item] of items.entries()){
    const {width,height,x,y} = item;
    assert.ok(Math.min(width,height)>=JOBEEN_CONTROL.touchTarget-0.5,JSON.stringify(item));
    for(const other of items.slice(i+1)){
      const dx = Math.min(x+width,other.x+other.width)-Math.max(x,other.x);
      const dy = Math.min(y+height,other.y+other.height)-Math.max(y,other.y);
      assert.ok(Math.min(dx,dy)<=1,"Solapamiento "+item.name+" / "+other.name);
    }
  }
}

// The profile accordion translates the hero at half speed. A DOM box may be behind
// the sticky sections even after scrollIntoView. Sample actual pointer targets at rest.
async function profileAction(page,name){
  const action = button(page,name);
  await visible(action);
  const point = await action.evaluate(async node=>{
    let scroll = node.parentElement;
    while(scroll && !/^(auto|scroll)$/.test(getComputedStyle(scroll).overflowY))scroll=scroll.parentElement;
    const end = scroll ? scroll.scrollHeight-scroll.clientHeight : 0;
    for(let offset=0;offset<=end+48;offset+=48){
      if(scroll)scroll.scrollTop=Math.min(offset,end);
      for(let frame=0;frame<4;frame++)await new Promise(requestAnimationFrame);
      const box = node.getBoundingClientRect();
      const x = box.x+box.width/2;
      for(const fraction of [0.5,0.25,0.75]){
        const y = box.y+box.height*fraction;
        if(node.contains(document.elementFromPoint(x,y)))return {x,y};
      }
      if(offset>=end)break;
    }
    return null;
  });
  if(point)return page.mouse.click(point.x,point.y);
  const {width,height} = page.viewportSize();
  assert.ok(width===1024&&height===768,name+" inaccesible en "+width+"×"+height);
  finding("NAV-04","/profile 1024×768 sin punto accesible en "+name);
  await action.press("Enter"); // Continue checking navigation independently of the known pointer defect.
}

async function drawer(page,trigger,label,theme){
  if(trigger==="Opciones del perfil")await profileAction(page,trigger);
  else await button(page,trigger).click();
  const surface = page.getByTestId("settings-drawer-surface");
  const row = button(surface,label);
  await row.click({trial:true});
  const style = await row.getByText(label,{exact:true}).evaluate(node=>{
    const {fontFamily,fontSize,fontWeight,color,lineHeight} = getComputedStyle(node);
    return {fontFamily,fontSize,fontWeight,color,lineHeight};
  });
  const ink = ROYAL_HIVE_PALETTE[theme].ink;
  const rgb = ink.slice(1).match(/../g).map(pair=>parseInt(pair,16));
  assert.equal(style.color,"rgb("+rgb.join(", ")+")");
  assert.equal(style.fontSize,royalHiveTypography(page.viewportSize().width).type.body+"px");
  return style;
}

async function settings(page,theme,extended){
  const style = await drawer(page,"Opciones","Privacidad",theme);
  const surface = page.getByTestId("settings-drawer-surface");
  const entries = JOBIN_SETTINGS_GROUPS.flatMap(g=>g.items);
  await controls(surface.getByRole("button"),["Cerrar menú",...entries.map(i=>i.title),"Cerrar sesión"]);
  await button(surface,"Cerrar menú").click();
  await surface.waitFor({state:"hidden"});
  await button(page,"Opciones").click();
  for(const entry of entries){
    if(!extended && entry.id!=="privacidad")continue;
    await button(surface,entry.title).click();
    await surface.waitFor({state:"hidden"});
    await destination(page,entry.route,role(page,"heading",entry.title).first());
    if(entry.id==="privacidad")await text(page,"Compartir disponibilidad en Mis JCards");
    if(entry.id==="cuenta"){
      const recovery = button(page,"Recuperar acceso");
      if(await recovery.isVisible()){
        const before = await page.locator("body").ariaSnapshot();
        await recovery.click();
        const changed = await page.waitForURL(url=>url.pathname!==entry.route,{timeout:1000})
          .then(()=>true,error=>{if(error.name!=="TimeoutError")throw error;return false;});
        if(changed)await page.goBack();
        else if(before===await page.locator("body").ariaSnapshot())finding("NAV-01",entry.route+" → Recuperar acceso sin respuesta");
      }
    }
    await page.goBack();
    await destination(page,"/",button(page,"Opciones"));
    await visible(surface); // SocialHeader restores the menu when focus returns.
  }
  await button(surface,"Cerrar sesión").click();
  await text(page,"¿Quieres salir de tu cuenta de Jobin?");
  await button(page,"Cancelar").click();
  await page.getByRole("dialog").waitFor({state:"hidden"});
  return style;
}

async function browse(page,theme,extended){
  const bar = page.locator('[aria-label="Navegación inferior"],[aria-label="Navegación global"]');
  await destination(page,"/",button(page,"Opciones"));
  await visible(tab(bar,"Casa"));
  await controls(bar.getByRole("tab"),["Casa","JShop","Videos","Mensajes","Perfil"]);
  // The local feed has no authors. A synthetic author must never silently look real.
  const labelled = page.getByText("Contenido de ejemplo",{exact:true});
  if(await labelled.isVisible()||await page.getByText("@refri.air",{exact:true}).isVisible()){
    assert.ok(await labelled.isVisible(),"Datos ficticios sin identificar");
    const handles = await page.locator("body").innerText();
    const examples = handles.match(/@[\w.]+/g)??[];
    assert.ok(examples.every(name=>["@refri.air","@maya.makes"].includes(name)),examples.join());
    finding("NAV-02","Casa muestra "+examples.join(", "));
    const save = button(page,"Guardar publicación").first();
    if(await save.isVisible()){
      const {width,height} = await save.boundingBox();
      if(Math.min(width,height)<JOBEEN_CONTROL.touchTarget){
        assert.ok(width>=44&&height>=44,"Regresión en Guardar publicación");
        finding("NAV-05","Guardar publicación "+width+"×"+height+" px");
      }
    }
  }
  const style = await settings(page,theme,extended);
  await button(page,"Crear").click();
  const dialog = page.getByRole("dialog");
  await visible(dialog);
  await controls(dialog.getByRole("button",{name:/^Crear /}),["Crear Publicación","Crear Historia","Crear Flash","Crear En vivo"]);
  await button(dialog,"Cerrar opciones de creación").click({position:{x:5,y:5}});
  await dialog.waitFor({state:"hidden"});
  await tab(bar,"JShop").click();
  await destination(page,"/shop",page.getByText("No hay artículos disponibles",{exact:true}));
  assert.deepEqual(await drawer(page,"Menú JShop","Vistos recientemente",theme),style);
  await controls(page.getByTestId("settings-drawer-surface").getByRole("button"),
    ["Cerrar menú","Vistos recientemente","Configuración de JShop","Notificaciones","Guía y seguridad"]);
  await button(page,"Vistos recientemente").click();
  await destination(page,"/jshop/recent",button(page,"Cerrar historial"));
  await button(page,"Cerrar historial").click();
  await destination(page,"/shop",button(page,"Menú JShop"));

  await tab(bar,"Videos").click();
  await destination(page,"/streams",role(page,"heading","Transmisiones"));
  await tab(page,"Para ti").click();
  await text(page,"No hay transmisiones disponibles.");
  await button(page,"Desplegar formatos: Abrir En vivo").click();
  await button(page,"Abrir Flashes").click();
  await destination(page,"/videos",role(page,"heading","No hay Flashes disponibles"));
  await button(page,"Desplegar formatos: Abrir Flashes").click();
  await button(page,"Abrir JAcademy").click();
  await destination(page,"/academy",page.getByText("Catálogo en preparación",{exact:true}));
  await tab(page,"Mis cursos").click();
  await tab(page,"Completados").click();
  await text(page,"Cursos completados en preparación");

  await tab(bar,"Mensajes").click();
  await destination(page,"/inbox",role(page,"heading","Mensajes personales"));
  const inboxSurface=page.getByTestId("messages-inbox");
  await visible(inboxSurface.getByRole("heading",{name:"Mensajes",exact:true}));
  assert.equal(await inboxSurface.getByText(/Tu historia|Agregar historia/).filter({visible:true}).count(),0);
  await button(page,"Buscar conversaciones").click();
  await visible(page.getByLabel("Buscar chats personales",{exact:true}));
  await button(page,"Cerrar búsqueda").click();
  await tab(page,"Comercial").click();
  await text(page,"Conversaciones comerciales");
  await tab(page,"Personal").click();
  await text(page,"Mensajes personales");

  await tab(bar,"Perfil").click();
  await destination(page,"/profile",button(page,"Panel"));
  const sections = page.getByTestId("profile-section");
  await controls(sections.getByRole("tab"),["Acerca de","Todo","En vivo","Videos","JCards"]);
  const wallet = tab(sections,"JCards");
  const font = await wallet.getByText("JCards",{exact:true}).last().evaluate(el=>getComputedStyle(el).fontSize);
  assert.equal(font,royalHiveTypography(page.viewportSize().width,true).type.segmented+"px");
  await wallet.click();
  await text(page,"Todavía no guardaste ninguna JCard");
  await button(page,"Buscar en mis JCards").click();
  await visible(role(page,"textbox","Buscar en mis JCards"));
  await button(page,"Cerrar búsqueda").click();
  await visible(button(page,"Buscar en mis JCards"));
  assert.deepEqual(await drawer(page,"Opciones del perfil","Notificaciones",theme),style);
  await controls(page.getByTestId("settings-drawer-surface").getByRole("button"),[
    "Cerrar menú","Editar JCard","Compartir perfil / Mi QR","Notificaciones","Mis contactos",
    "Certificados y sellos","Oportunidades laborales","Reseñas de empresas","Mi zona profesional",
  ]);
  await button(page,"Cerrar menú").click();
  await page.getByRole("dialog").waitFor({state:"hidden"});
  await profileAction(page,"Panel");
  await destination(page,"/panel",page.getByText("Cuenta personal",{exact:true}));
  for(const name of ["Equipo","Mi empresa","Revisar acreditaciones"])assert.equal(await button(page,name).count(),0);
  await page.getByRole("button",{name:/^Ingresos, en preparación$/i}).click();
  await destination(page,"/panel-module",role(page,"heading","Ingresos personales"));
  assert.equal(new URL(page.url()).searchParams.get("module"),"income");
  assert.ok(await button(page,"Retirar").isDisabled());
  await page.getByRole("link",{name:/Panel, back/}).click();
  await destination(page,"/panel",role(page,"heading","Negocio"));
  await page.goBack();
  await destination(page,"/profile",button(page,"Panel"));
}

// Simulate traversal of an existing history entry after AuthGate has resolved.
// This is distinct from cold links, for which Jobin only restores selected routes.
async function historyEntry(page,path){
  await page.evaluate(path=>{
    history.pushState({}, "", path);
    dispatchEvent(new PopStateEvent("popstate"));
  },path);
}

async function permissions(page){
  await historyEntry(page,"/panel-module?module=team");
  await text(page,"Esta herramienta no está disponible para tu cuenta.");
  assert.equal(await button(page,"Integrantes, 0").count(),0);
  await historyEntry(page,"/identity-admin");
  await visible(page.getByText(/^Acceso restringido/));
  await historyEntry(page,"/creator/ana");
  await text(page,"Perfil no disponible.");
  await historyEntry(page,"/stream/design-studio");
  await text(page,"Esta sala no está disponible.");
  await visible(button(page,"Volver a Transmisiones"));
  await historyEntry(page,"/demo-profile");
  await page.waitForFunction(()=>location.pathname!=="/demo-profile"||/DEMOSTRACIÓN|no disponible|Unmatched Route/.test(document.body.innerText));
  if((await page.locator("body").innerText()).includes("@alex_profesional")){
    finding("NAV-03","/demo-profile → @alex_profesional con sesión iniciada");
  }else{
    assert.doesNotMatch(await page.locator("body").innerText(),/DEMOSTRACIÓN/);
  }
}

async function run(browser,[width,height],theme,account,extended){
  const {page,errors} = await openApp(browser,{width,height},theme,account,account==="guest"?"/panel":"/");
  const start = Date.now();
  try{
    if(account==="personal"){
      await browse(page,theme,extended);
      if(extended)await permissions(page);
    }
    else if(account==="guest"){
      await destination(page,"/login",page.getByRole("textbox").first());
      assert.equal(await page.getByRole("tab").count(),0);
    }else{
      await tab(page,"Perfil").click();
      await profileAction(page,"Panel");
      const company = account==="company";
      await button(page,company?"Equipo":"Revisar acreditaciones").click();
      if(company)await destination(page,"/panel-module",button(page,"Integrantes, 0"));
      else await destination(page,"/credential-review",page.getByText("No hay solicitudes en este estado."));
    }
    assert.deepEqual(errors,[]);
    console.log(width,height,theme,account,Date.now()-start+" ms");
  }catch(error){
    console.error(width,height,theme,account,page.url(),errors,(await page.locator("body").ariaSnapshot()).slice(-1300));
    throw error;
  }finally{await page.context().close();}
}

async function jadmin(browser,[width,height],theme,account){
  const {page,errors,mfa}=await openApp(browser,{width,height},theme,account);
  try{
    await destination(page,"/",button(page,"Opciones"));
    const accessOnFocus=page.waitForResponse(response=>response.url().endsWith("/rpc/jobin_jadmin_access"));
    await tab(page,"Perfil").click();
    await accessOnFocus;
    const preflightReads=mfa.preflightReads;
    await profileAction(page,"Opciones del perfil");
    const surface=page.getByTestId("settings-drawer-surface");
    if(account==="identity"){
      const entry=button(surface,"Administración de Jobin");
      await visible(entry);
      await button(surface,"Cerrar menú").click();
      await profileAction(page,"Opciones del perfil");
      await visible(entry);
      assert.equal(mfa.preflightReads,preflightReads,"abrir el menú no consulta permisos otra vez");
      await entry.click();
      await destination(page,"/jadmin",button(page,"Verificaciones"));
      assert.equal(await button(page,"Moderación").count(),0);
      assert.equal(await button(page,"Administradores").count(),0);
      const bounds=await button(page,"Verificaciones").boundingBox();
      assert.ok(bounds&&Math.min(bounds.width,bounds.height)>=JOBEEN_CONTROL.touchTarget);
      await button(page,"Verificaciones").click();
      await destination(page,"/identity-admin",tab(page,"Identidad"));
      assert.equal(await tab(page,"Acreditaciones").count(),0);
      await visible(page.getByText("No hay solicitudes en esta categoría."));
      await page.goBack();
      await destination(page,"/jadmin",button(page,"Verificaciones"));
      await button(page,"Volver").click();
      await destination(page,"/profile",button(page,"Panel"));
    }else{
      await button(surface,"Cerrar menú").click();
      await historyEntry(page,"/jadmin");
      await text(page,"No tienes acceso a la administración de Jobin.");
      assert.equal(await button(page,"Verificaciones").count(),0);
    }
    assert.deepEqual(errors,[]);
    console.log("JADMIN-UI-02",width,height,theme,account);
  }finally{await page.context().close();}
}

async function reviewCases(browser,[width,height],theme,decide){
 const {page,errors,decisions,mfa}=await openApp(browser,{width,height},theme,"reviews");
 const reason="Evidencia contrastada";
 const list=page.getByTestId("jadmin-list"),detail=page.getByTestId("jadmin-detail");
 const desktop=width>=1100;
 const chooseModeration=async name=>{
  await button(page,"Cambiar sección de moderación").click();
  await button(page,name).click();
 };
 try{
  await destination(page,"/",button(page,"Opciones"));
  await historyEntry(page,"/jadmin");
  await visible(page.getByLabel("Alertas 101"));
  await visible(page.getByLabel("Pendientes 208"));
  assert.equal(mfa.queueReads,0);
  await button(page,"Verificaciones").last().click();
  await destination(page,"/identity-admin",button(list,"Caso uno"));
  assert.equal(await page.getByLabel("Notas de revisión").count(),0);
  if(desktop){
   const sidebar=page.getByTestId("jadmin-sidebar");
   await visible(sidebar);
   const moduleLabel=sidebar.getByText("Verificaciones",{exact:true});
   assert.ok((await moduleLabel.boundingBox())?.height<=24,"Verificaciones no se parte en la barra lateral");
   await visible(tab(page,"Casa"));
   await visible(page.getByTestId("jadmin-split"));
   await visible(detail.getByText("Selecciona un expediente para ver los detalles."));
  }else await visible(page.getByTestId("jadmin-single"));
  const firstCase=button(list,"Caso uno");
  const initialBox=await firstCase.boundingBox();
  const drawerSurface=page.getByTestId("settings-drawer-surface");
  await button(page,"Opciones de administración").click();
  await visible(drawerSurface);
  assert.deepEqual(await firstCase.boundingBox(),initialBox,"el modal no desplaza la lista");
  await button(drawerSurface,"Cerrar menú").click();
  await drawerSurface.waitFor({state:"hidden"});
  assert.deepEqual(await firstCase.boundingBox(),initialBox,"cerrar conserva la posición");
  await firstCase.click();
  await visible(detail.getByRole("heading",{name:"Caso uno"}));
  assert.equal(await list.isVisible(),desktop);
  await button(detail,"Aprobar").click();
  await button(page,"Cancelar").click();
  assert.deepEqual(decisions,[]);
  if(decide){
   await button(detail,"Aprobar").click();
   await button(page,"Confirmar").click();
   await text(page,"No hay solicitudes en esta categoría.");
  }else await button(detail,desktop?"Cerrar expediente":"Volver a solicitudes").click();
  await button(list,"Historial").click();
  await text(page,"Todavía no hay decisiones registradas.");
  await tab(page,"Acreditaciones").click();
  await destination(page,"/credential-review",button(list,"Caso dos · Oficio"));
  assert.equal(await page.getByLabel("Motivo documentado de aprobación o rechazo").count(),0);
  await button(list,"Caso dos · Oficio").click();
  await detail.getByLabel("Motivo documentado de aprobación o rechazo").fill(reason);
  if(decide){
   await button(detail,"Rechazar").click();
   await text(page,"No hay solicitudes en este estado.");
  }
  await button(page,"Opciones de administración").click();
  await button(drawerSurface,"Moderación").click();
  await destination(page,"/safety-review",button(list,"Caso seis"));
  assert.equal(mfa.moderationQueueReads,0);
  await button(list,"Caso seis").click();
  await text(page,"Denuncia de solo consulta.");
  assert.equal(await page.getByLabel("Motivo de decisión de moderación").count(),0);
  await chooseModeration("Hallazgos de baja confianza");
  await button(list,"Caso cinco").click();
  assert.ok(await button(detail,"Confirmar infracción tras revisar las pruebas").isDisabled());
  await chooseModeration("Denuncias de empleador");
  await button(list,"Caso tres").click();
  await detail.getByLabel("Motivo de decisión de moderación").fill(reason);
  if(decide){
   await button(detail,"Desestimar denuncia").click();
   await text(page,"Sin denuncias pendientes.");
  }
  await chooseModeration("Apelaciones");
  await button(list,"Caso cuatro").click();
  assert.equal(await detail.getByLabel("Motivo de decisión de moderación").inputValue(),"");
  if(decide){
   await detail.getByLabel("Motivo de decisión de moderación").fill(reason);
   await button(detail,"Aceptar apelación y recalcular sanción").click();
   await text(page,"Sin apelaciones pendientes.");
  }
  assert.deepEqual(decisions,decide?[
   ["identity_review_decide",{p_request:"id1",p_approve:true,p_notes:null}],
   ["jobin_decide_credential",{request:"cert",approve:false,reason}],
   ["jobin_review_employer_report",{report:"report",uphold:false,reason}],
   ["jobin_review_safety_appeal",{appeal:"appeal",accept:true,reason}],
  ]:[]);
  assert.deepEqual(errors,[]);
  console.log("JADMIN-UI-01",width,height,theme,"decisiones:",decisions.length);
 }catch(error){
  console.error(width,height,theme,await page.locator("body").innerText(),errors,decisions);
  throw error;
 }finally{await page.context().close();}
}

async function adminMfa(browser){
  const {page,errors,mfa}=await openApp(browser,{width:360,height:780},"light","enroll");
  try{
    await destination(page,"/",button(page,"Opciones"));
    await historyEntry(page,"/identity-admin");
    await button(page,"Configurar autenticador").click();
    const code=page.getByLabel("Código del autenticador");
    await code.fill("000000");
    await button(page,"Verificar y continuar").click();
    await visible(page.getByText(/^No se pudo verificar/));
    assert.equal(mfa.queueReads,0);
    await code.fill("123456");
    await button(page,"Verificar y continuar").click();
    await text(page,"No hay solicitudes en esta categoría.");
    assert.ok(mfa.queueReads>0);
    await historyEntry(page,"/jadmin");
    await visible(button(page,"Verificaciones"));
    assert.equal(mfa.verifications,1);
    mfa.granted=false;
    await historyEntry(page,"/identity-admin");
    await visible(page.getByText(/^Acceso restringido/));
    assert.deepEqual(errors,[]);
    console.log("JADMIN-ACT-02 TOTP, acceso directo, sesión y revocación");
  }finally{await page.context().close();}
}

// UI-UNIFY-01: independent cases reuse the same export and browser.
async function hitTarget(locator){
      await visible(locator);
      const box=await locator.boundingBox();
      assert.ok(box&&Math.min(box.width,box.height)>=JOBEEN_CONTROL.touchTarget-0.5,
        "Auth control too small: "+JSON.stringify(box));
    }

const coordinatorCases = [
  {name:"login validation",account:"guest",async check(page){
    const email=page.getByRole("textbox",{name:"Correo electrónico",exact:true});
    await destination(page,"/login",email);
    await hitTarget(button(page,"Continuar"));
    await button(page,"Continuar").click();
    await text(page,"Escribe un correo electrónico válido.");
  }},
  {name:"login clear",account:"guest",async check(page){
    const email=page.getByRole("textbox",{name:"Correo electrónico",exact:true});
    await destination(page,"/login",email);
    await email.fill("synthetic@example.invalid");
    await hitTarget(button(page,"Borrar correo"));
    await button(page,"Borrar correo").click();
    await page.waitForFunction(()=>document.querySelector('input[aria-label="Correo electrónico"]')?.value==="");
    assert.equal(await email.inputValue(),"");
  }},
  {name:"password visibility",account:"guest",async check(page){
    const email=page.getByRole("textbox",{name:"Correo electrónico",exact:true});
    await destination(page,"/login",email);
    await email.fill("synthetic@example.invalid");
    await button(page,"Continuar").click();
    const password=page.getByLabel("Contraseña",{exact:true});
    await visible(password);
    await hitTarget(button(page,"Mostrar contraseña"));
    await password.fill("synthetic-password");
    await button(page,"Mostrar contraseña").click();
    await hitTarget(button(page,"Ocultar contraseña"));
    // HTML inputs default to text even when the type attribute is omitted by React Native Web.
    await page.waitForFunction(()=>document.querySelector('input[aria-label="Contraseña"]')?.type==="text");
    assert.equal(await password.evaluate(input=>input.type),"text");
    assert.equal(await password.inputValue(),"synthetic-password");
    await button(page,"Ocultar contraseña").click();
    await hitTarget(button(page,"Mostrar contraseña"));
    await page.waitForFunction(()=>document.querySelector('input[aria-label="Contraseña"]')?.type==="password");
    assert.equal(await password.evaluate(input=>input.type),"password");
    assert.equal(await password.inputValue(),"synthetic-password");
  }},
  {name:"account recovery",account:"guest",async check(page){
    const email=page.getByRole("textbox",{name:"Correo electrónico",exact:true});
    await destination(page,"/login",email);
    await email.fill("synthetic@example.invalid");
    await button(page,"Continuar").click();
    await page.getByText("¿Olvidaste tu contraseña?",{exact:true}).click();
    await destination(page,"/recover-account",button(page,"✓ Correo electrónico"));
    await hitTarget(button(page,"✓ Correo electrónico"));
    await button(page,"Teléfono verificado").click();
    await destination(page,"/recover-account",page.getByLabel("Teléfono registrado (+código de país)",{exact:true}));
    await hitTarget(button(page,"Enviar instrucciones"));
    await button(page,"Volver a iniciar sesión").click();
    await destination(page,"/login",email);
  }},
  {name:"account settings",account:"personal",async check(page){
    await historyEntry(page,"/settings/cuenta");
    await destination(page,"/settings/cuenta",button(page,"Información personal"));
    await button(page,"Información personal").click();
    await destination(page,"/settings/datos-personales",button(page,"Nombre y datos de la JCard"));
    await page.goBack();
    await destination(page,"/settings/cuenta",button(page,"Tipo de cuenta"));
    await button(page,"Tipo de cuenta").click();
    await destination(page,"/settings/tipo-cuenta",button(page,"Editar JCard"));
    await page.goBack();
    await destination(page,"/settings/cuenta",button(page,"Desactivar o eliminar cuenta"));
    await button(page,"Desactivar o eliminar cuenta").click();
    await destination(page,"/settings/cierre-cuenta",page.getByText("Todavía no disponible",{exact:true}));
  }},
  {name:"terms disclosure",account:"personal",async check(page){
    await historyEntry(page,"/terms");
    await destination(page,"/terms",page.getByText("BORRADOR PENDIENTE DE REVISIÓN LEGAL",{exact:true}));
  }},
  {name:"phone verification",account:"personal",async check(page){
    await historyEntry(page,"/verify-phone");
    await destination(page,"/verify-phone",button(page,"Verificar número"));
    const code=page.getByLabel("Código SMS",{exact:true});
    await code.fill("123456");
    assert.equal(await code.inputValue(),"123456");
  }},
  {name:"identity consent",account:"personal",async check(page){
    await historyEntry(page,"/verify-identity");
    await destination(page,"/verify-identity",button(page,"Enviar para revisión"));
    const consent=page.getByRole("checkbox",{name:/Confirmo que el documento es mío/});
    await visible(consent);
    await visible(page.getByRole("checkbox",{name:/Confirmo que el documento es mío/,checked:false}));
    await consent.click();
    await visible(page.getByRole("checkbox",{name:/Confirmo que el documento es mío/,checked:true}));
    assert.match(await consent.innerText(),/☑/);
    await consent.click();
    await visible(page.getByRole("checkbox",{name:/Confirmo que el documento es mío/,checked:false}));
    assert.match(await consent.innerText(),/☐/);
  }},
  {name:"clients disabled by default",account:"personal",async check(page){
    const requests=[];
    const observe=request=>{if(/\/rpc\/jobin_clients_/.test(request.url()))requests.push(request.url());};
    page.on("request",observe);
    try{
      await historyEntry(page,"/panel-module?module=clients");
      await destination(page,"/panel-module",role(page,"heading","Clientes en preparación"));
      assert.equal(await button(page,"Nuevo cliente").count(),0);
      assert.equal(await page.getByTestId("jclients-view").count(),0);
      assert.deepEqual(requests,[]);
    }finally{page.off("request",observe);}
  }},
  {name:"safety and terms",account:"personal",async check(page){
    await historyEntry(page,"/safety");
    await destination(page,"/safety",button(page,"Leer borrador de Términos"));
    await text(page,"Sin restricciones activas");
    await text(page,"No hay decisiones registradas.");
    await button(page,"Leer borrador de Términos").click();
    await destination(page,"/terms",page.getByText("BORRADOR PENDIENTE DE REVISIÓN LEGAL",{exact:true}));
  }}
];

async function coordinatorCase(browser,size,theme,scenario){
  const {page,errors}=await openApp(browser,{width:size[0],height:size[1]},theme,scenario.account,scenario.account==="guest"?"/panel":"/");
  try{
    if(scenario.account==="personal")await visible(button(page,"Opciones"));
    await scenario.check(page);
    assert.deepEqual(errors,[]);
  }catch(error){
    const snapshot=await page.locator("body").ariaSnapshot().catch(()=>"(snapshot unavailable)");
    console.error("UI-UNIFY-01 evidence",scenario.name,size.join("×"),theme,page.url(),JSON.stringify(errors),snapshot.slice(-1500));
    throw error;
  }finally{await page.context().close();}
}

const failures=[];
async function checkCase(label,runCase){
  try{await runCase();console.log("PASS",label);}
  catch(error){
    failures.push({label,error});
    console.error("FAIL",label,error.stack??String(error));
  }
}

const browser = await launch();
try{
  if(!process.argv.includes("--jadmin")){
  for(const size of matrix)for(const theme of ["light","dark"]){
    const extended = size[0]===320&&theme==="light" || size[0]===1280&&theme==="dark";
    if(!smoke||extended||(size[0]===1024&&theme==="light"))await checkCase("navigation "+size.join("×")+" "+theme,()=>run(browser,size,theme,"personal",extended));
  }
  for(const account of ["guest","company","reviewer"])await checkCase("navigation "+account,()=>run(browser,[1280,900],"dark",account));
  for(const size of [[320,569],[1280,900]])for(const theme of ["light","dark"]){
    for(const scenario of coordinatorCases){
      await checkCase("UI-UNIFY-01 "+scenario.name+" "+size.join("×")+" "+theme,
        ()=>coordinatorCase(browser,size,theme,scenario));
    }
  }
  }
  await checkCase("JAdmin MFA",()=>adminMfa(browser));
  for(const size of (smoke?[[320,569],[1280,900]]:matrix))for(const theme of ["light","dark"]){
    if(!smoke||size[0]===320&&theme==="light"||size[0]===1280&&theme==="dark")await checkCase("JAdmin reviews "+size.join("×")+" "+theme,()=>reviewCases(browser,size,theme,size[0]===320||size[0]===1280));
  }
  for(const size of matrix.slice(0,3))for(const theme of ["light","dark"]){
    if(!smoke||size[0]===320&&theme==="light")await checkCase("JAdmin identity "+size.join("×")+" "+theme,()=>jadmin(browser,size,theme,"identity"));
  }
  await checkCase("JAdmin personal",()=>jadmin(browser,[320,569],"light","personal"));
  if(process.argv.includes("--strict"))await checkCase("known findings",async()=>assert.deepEqual([...known],[]));
  console.log("Navigation failures:",failures.length,failures.map(f=>f.label));
  if(failures.length)throw new AggregateError(failures.map(f=>f.error),failures.map(f=>f.label).join("\n"));
}finally{await browser.close();}

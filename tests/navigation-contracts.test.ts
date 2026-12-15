import assert from "node:assert/strict";
import {readdirSync,readFileSync} from "node:fs";
import {test} from "node:test";
import ts from "typescript";
import {JOBIN_SETTINGS_GROUPS,SETTINGS_RESERVED_IDS} from "../src/lib/jobin-settings-catalog.ts";
import {allowedPanelModule,panelAccess,panelSections,type PanelIdentity} from "../src/lib/panel-workspace.ts";

const files = readdirSync("src",{recursive:true,encoding:"utf8"})
  .filter(path=>/\.tsx?$/.test(path)&&!path.endsWith(".d.ts"));
const pages = files.filter(path=>path.startsWith("app/")&&!path.endsWith("_layout.tsx"))
  .map(file=>file.slice(4).replace(/\.tsx?$/,""));
const routes = new Set(pages.flatMap(page=>{
  const path = ("/"+page).replace(/\/index$/,"")||"/";
  return [path,path.replace("/(tabs)","")||"/"];
}));

function exists(path:string){
  const parts = path.split(/[?#]/)[0].split("/");
  return [...routes].some(route=>{
    const pattern = route.split("/");
    return pattern.length===parts.length && pattern.every((piece,i)=>
      piece===parts[i] || /^\[\w+\]$/.test(piece)&&!!parts[i]);
  });
}

function unwrap(node:ts.Expression):ts.Expression{
  if(ts.isAsExpression(node)||ts.isParenthesizedExpression(node))return unwrap(node.expression);
  return node;
}
function values(node:ts.Expression):string[]{
  const expr = unwrap(node);
  if(ts.isStringLiteralLike(expr))return [expr.text];
  if(ts.isConditionalExpression(expr))return [...values(expr.whenTrue),...values(expr.whenFalse)];
  if(ts.isObjectLiteralExpression(expr)){
    const path = expr.properties.find(p=>p.name?.getText()==="pathname");
    if(path&&ts.isPropertyAssignment(path))return values(path.initializer);
  }
  if(ts.isTemplateExpression(expr))return [expr.head.text+expr.templateSpans.map(s=>"id"+s.literal.text).join("")];
  return [];
}

// Generic stop screens require review. Specific empty/loading/error states are not placeholders.
const legacy = new Set(["src/app/settings/[item].tsx","src/app/menu/[section].tsx"]);
const planned = new Set([
  "app/live","app/panel-module","components/JTeamWorkspace","components/MoneyWorkspace",
  "components/QuoteRequestsWorkspace","components/SmartQuoteWorkspace","components/ManualQuoteEditor",
  "components/ServiceCaseInbox",
].map(name=>"src/"+name+".tsx"));

function inspect(file:string,source:string){
  const root = ts.createSourceFile(file,source,ts.ScriptTarget.Latest,true);
  const issues:string[] = [];
  let destinations = 0;
  function visit(node:ts.Node){
    const report = (issue:string)=>issues.push(file+":"+(root.getLineAndCharacterOfPosition(node.getStart()).line+1)+" "+issue);
    function check(expr:ts.Expression){
      const target = unwrap(expr);
      if(ts.isConditionalExpression(target)){
        check(target.whenTrue);
        check(target.whenFalse);
        return;
      }
      for(const path of values(target)){
        if(/^(https?:|mailto:|tel:)/.test(path))continue;
        destinations++;
        if(!exists(path))report("ruta inexistente "+path);
        for(const [,key] of path.matchAll(/\[(\w+)\]/g)){
          const param = ts.isObjectLiteralExpression(target)
            ? target.properties.find(p=>p.name?.getText()==="params") : undefined;
          if(!param||!ts.isPropertyAssignment(param))report("falta "+key+" en "+path);
          else if(ts.isObjectLiteralExpression(param.initializer) &&
              !param.initializer.properties.some(p=>ts.isSpreadAssignment(p)||p.name?.getText()===key)){
            report("falta "+key+" en "+path);
          }
        }
      }
    }
    if(ts.isJsxText(node)||ts.isStringLiteral(node)&&ts.isJsxAttribute(node.parent)
        &&["title","message"].includes(node.parent.name.getText())){
      const label = node.text.trim().replace(/[.!…]+$/,"");
      if(/^(próximamente|en construcción|pendiente de implementar|coming soon)$/i.test(label)&&!legacy.has(file) ||
         /^en preparación$/i.test(label)&&!planned.has(file)){
        report("destino provisional "+label);
      }
    }
    if(ts.isCallExpression(node)&&node.arguments[0]&&/^router\.(push|navigate|replace|dismissTo)$/.test(node.expression.getText())){
      check(node.arguments[0]);
    }
    if(ts.isPropertyAssignment(node)&&["route","path"].includes(node.name.getText())
      &&values(node.initializer).some(path=>path.startsWith("/")))check(node.initializer);
    if(ts.isJsxSelfClosingElement(node)||ts.isJsxOpeningElement(node)){
      const attrs = node.attributes.properties.filter(ts.isJsxAttribute);
      function attr(name:string){
        const init = attrs.find(a=>a.name.getText()===name)?.initializer;
        return init&&ts.isJsxExpression(init)?init.expression:init;
      }
      const href = attr("href");
      if(href)check(href);
      const handler = attr("onPress");
      const tag = node.tagName.getText();
      const disabled = attrs.some(a=>a.name.getText()==="disabled"&&
        (!a.initializer||attr("disabled")?.kind===ts.SyntaxKind.TrueKeyword));
      if(!disabled && ["Pressable","Button","SettingsMenuRow","TouchableOpacity"].includes(tag)){
        const empty = handler && (ts.isArrowFunction(handler)||ts.isFunctionExpression(handler)) &&
          (ts.isBlock(handler.body)?!handler.body.statements.length:/^(undefined|null|false)$/.test(handler.body.getText()));
        const missing = !handler&&!attr("onLongPress")&&!attr("onPressIn")&&!node.attributes.properties.some(ts.isJsxSpreadAttribute);
        if(empty||missing||handler?.kind===ts.SyntaxKind.NullKeyword||handler?.getText()==="undefined")report(tag+" sin acción");
      }
    }
    ts.forEachChild(node,visit);
  }
  visit(root);
  return {issues,destinations};
}

test("Expo Router destinations and enabled press handlers across src",t=>{
  let count = 0;
  const issues = files.flatMap(file=>{
    const result = inspect("src/"+file,readFileSync("src/"+file,"utf8"));
    count+=result.destinations;
    return result.issues;
  });
  t.diagnostic(pages.length+" pantallas, "+count+" destinos estáticos");
  assert.deepEqual(issues,[]);
});

test("Detector distinguishes dynamic IDs, reserved states, missing routes and inert actions",()=>{
  const result = inspect("fixture.tsx",`
    router.push({pathname:"/post/[id]",params:{id}});
    router.navigate("/jshop/item/123?from=shop");
    router.push({pathname:"/story/[id]",params:{other:id}});
    const placeholder=<Text>Próximamente</Text>;
    router.replace(active?"/(tabs)/profile":"/missing");
    const ui=<><Redirect href="/broken"/><Button disabled onPress={()=>{}}/>
      <Pressable onPress={()=>undefined}/><SettingsMenuRow title="Inerte"/></>;
  `);
  assert.equal(result.destinations,6);
  assert.deepEqual(result.issues.map(item=>item.split(" ").slice(1).join(" ")),
    ["falta id en /story/[id]","destino provisional Próximamente","ruta inexistente /missing","ruta inexistente /broken","Pressable sin acción","SettingsMenuRow sin acción"]);
});

test("Visible settings never resolve to the legacy placeholder or an unknown menu",()=>{
  const entries = JOBIN_SETTINGS_GROUPS.flatMap(group=>group.items);
  assert.equal(new Set(entries.map(entry=>entry.id)).size,entries.length);
  for(const {route,id} of entries){
    assert.ok(!SETTINGS_RESERVED_IDS.some(reserved=>reserved===id));
    const sections = ["/menu/modo-oscuro","/menu/normas-politicas","/menu/centro-privacidad"];
    assert.ok(route&&!route.includes("[")&&(routes.has(route)||sections.includes(route)),id);
  }
});

test("Panel routes agree with the visible menu across personal, company and reviewer scopes",()=>{
  const scope = {owner:"a",session:"s"};
  for(const accountType of ["personal","company"] as const)for(const reviewer of [true,false]){
    for(const organization of [null,{profile_id:"a"},{profile_id:"b"}]){
      const data:PanelIdentity = {card:{id:"a",accountType},organization,reviewer};
      const entries = panelSections(panelAccess(data,scope)!).flatMap(group=>group.items);
      const ids = new Set(entries.map(entry=>entry.id));
      assert.equal(ids.size,entries.length);
      for(const id of ["team","company"] as const)assert.equal(ids.has(id),accountType==="company"&&organization?.profile_id==="a");
      assert.equal(ids.has("credentials"),reviewer);
      for(const id of [...ids,"team","company","credentials","unknown"]){
        assert.equal(!!allowedPanelModule(data,scope,id),entries.some(entry=>entry.id===id));
        assert.equal(allowedPanelModule(data,{...scope,owner:"b"},id),null);
      }
    }
  }
});

import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import test from "node:test";
import {legacySettingsRoute,matchesLogout,searchJobinSettings} from "../src/lib/jobin-settings-catalog.ts";

test("Home settings search honors accents without surfacing reserved pages",()=>{
 const ids=(query:string)=>searchJobinSettings(query).flatMap(g=>g.items.map(i=>i.id));
 assert.deepEqual(ids(" politicas "),["normas-politicas"]);
 assert.deepEqual(ids("POLÍTICAS"),["normas-politicas"]);
 assert.deepEqual(ids("suscripciones"),[]);
 assert.equal(matchesLogout("Cerrar sesion"),true);
 assert.equal(matchesLogout("Cerrar sesión"),true);
 assert.equal(matchesLogout(""),true);
 assert.equal(matchesLogout("irrelevante"),false);
});

test("Old settings entry points reuse verified UI destinations without reviving reserved features",()=>{
 assert.equal(legacySettingsRoute("apariencia"),"/menu/modo-oscuro");
 assert.equal(legacySettingsRoute("privacidad"),"/menu/centro-privacidad");
 assert.equal(legacySettingsRoute("terminos"),"/terms");
 assert.equal(legacySettingsRoute("idioma"),undefined);
 assert.equal(legacySettingsRoute("pagos"),undefined);
 assert.equal(legacySettingsRoute("../login"),undefined);
 assert.equal(legacySettingsRoute(["apariencia"]),undefined);
});

test("The signed-in settings recovery entry is useful without changing signed-out authentication",()=>{
 const account=readFileSync("src/app/settings/cuenta.tsx","utf8");
 const route=readFileSync("src/app/settings/[item].tsx","utf8");
 const login=readFileSync("src/app/login.tsx","utf8");
 const sections=readFileSync("src/app/menu/[section].tsx","utf8");
 assert.match(account,/label:"Recuperar acceso"[^\n]+route:"\/settings\/recuperar-acceso"/);
 assert.doesNotMatch(account,/route:"\/recover-account"/);
 assert.match(route,/item==="recuperar-acceso"[\s\S]+actionLabel="Cambiar contraseña" onAction=\{\(\)=>router.push\("\/change-password"\)\}/);
 assert.match(login,/router.push\("\/recover-account"\)/);
 assert.match(sections,/title="Sección no encontrada"[^\n]+actionLabel="Volver a Configuración"/);
});


test("Appearance radios expose the label and selected value on web and native",()=>{
 const sections=readFileSync("src/app/menu/[section].tsx","utf8");
 assert.match(sections,/accessibilityRole="radio" accessibilityLabel=\{option.label\} accessibilityState=\{\{checked:preference===option.id\}\} aria-checked=\{preference===option.id\}/);
});

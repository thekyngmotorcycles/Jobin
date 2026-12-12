import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import ts from "typescript";

const { outputText } = ts.transpileModule(readFileSync("src/lib/jcard-save-contact.ts", "utf8"), {
  compilerOptions: { module: ts.ModuleKind.CommonJS },
});
const readContacts = "android.permission.READ_CONTACTS";
const contact = { name: " Professionnel ", phone: " 5551234 ", email: " info@example.test " };

function fixture(os: "android" | "ios" | "web", decision: () => Promise<string>) {
  const requests: string[] = [];
  const forms: unknown[][] = [];
  const alerts: string[] = [];
  const module = { exports: {} };
  const modules = {
    "react-native": {
      Platform: { OS: os },
      Alert: { alert: (title: string) => alerts.push(title) },
      PermissionsAndroid: {
        PERMISSIONS: { READ_CONTACTS: readContacts },
        RESULTS: { GRANTED: "granted" },
        request: async (permission: string) => {
          requests.push(permission);
          return decision();
        },
      },
    },
    "expo-contacts": { presentFormAsync: async (...args: unknown[]) => { forms.push(args); } },
  };
  new Function("require", "exports", outputText)((name: keyof typeof modules) => modules[name], module.exports);
  const { presentJCardContact } = module.exports as typeof import("../src/lib/jcard-save-contact.ts");
  return { presentJCardContact, requests, forms, alerts };
}

test("Android asks only for contact read permission before opening the supplied contact form", async () => {
  const f = fixture("android", async () => "granted");
  await f.presentJCardContact(contact, async () => {
    assert.deepEqual(f.requests, [readContacts]);
    assert.deepEqual(f.forms, []);
    return true;
  });
  assert.deepEqual(f.forms, [[undefined, {
    name: "Professionnel",
    phoneNumbers: [{ number: "5551234", label: "mobile" }],
    emails: [{ email: "info@example.test", label: "work" }],
  }]]);
});

test("denied permission or a session change while Android prompts prevents opening the form", async () => {
  for (const result of ["denied", "never_ask_again"]) {
    const f = fixture("android", async () => result);
    await f.presentJCardContact(contact);
    assert.deepEqual(f.forms, []);
    assert.equal(f.alerts.length, 1);
  }

  let currentSession = true;
  const f = fixture("android", async () => {
    currentSession = false;
    return "granted";
  });
  await f.presentJCardContact(contact, async () => currentSession);
  assert.deepEqual(f.forms, []);
});

test("unavailable contact data, iOS and web skip the Android permission", async () => {
  const unsupported = async () => assert.fail("Unexpected Android permission request");
  const android = fixture("android", unsupported);
  await android.presentJCardContact({ name: "No visible contact details" });
  assert.deepEqual(android.requests, []);
  assert.deepEqual(android.forms, []);

  const ios = fixture("ios", unsupported);
  await ios.presentJCardContact(contact);
  assert.deepEqual(ios.requests, []);
  assert.equal(ios.forms.length, 1);

  const web = fixture("web", unsupported);
  await web.presentJCardContact(contact);
  assert.deepEqual(web.requests, []);
  assert.deepEqual(web.forms, []);
});

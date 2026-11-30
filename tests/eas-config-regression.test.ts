import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";

test("EAS build profiles reject empty env values while security pilot gateway stays disabled",()=>{
 const eas=JSON.parse(readFileSync("eas.json","utf8"));
 for(const profile of Object.values(eas.build as Record<string,{env?:Record<string,string>}>)){
  for(const value of Object.values(profile.env??{}))assert.notEqual(value,"");
 }
 assert.equal(Object.hasOwn(eas.build["security-pilot"].env,"EXPO_PUBLIC_PRIVATE_VIDEO_UPLOAD_URL"),false);
 const pilot=readFileSync(".github/workflows/security-pilot-android.yml","utf8");
 assert.match(pilot,/EXPO_PUBLIC_PRIVATE_VIDEO_UPLOAD_URL: ""/);
});

test("The native lot preserves fingerprint and limits Android contacts to read permission",()=>{
 const {expo}=JSON.parse(readFileSync("app.json","utf8"));
 const plugins=new Map(expo.plugins.map((plugin:string|[string,unknown])=>
  typeof plugin==="string"?[plugin,undefined]:plugin));
 assert.deepEqual(expo.runtimeVersion,{policy:"fingerprint"});
 assert.equal(expo.newArchEnabled,true);
 assert.ok(plugins.has("expo-contacts"));
 assert.ok(expo.android.blockedPermissions.includes("android.permission.WRITE_CONTACTS"));
 assert.ok(!expo.android.blockedPermissions.includes("android.permission.READ_CONTACTS"));
 assert.ok(plugins.has("expo-iap")&&plugins.has("@config-plugins/react-native-webrtc"));
 assert.equal((plugins.get("expo-audio") as {enableBackgroundRecording:boolean}).enableBackgroundRecording,false);
});

test("Expo Audio and Expo 54 share a single compatible Expo Asset version",()=>{
 const lock=JSON.parse(readFileSync("package-lock.json","utf8"));
 const packages=lock.packages as Record<string,{version:string}>;
 const versions=Object.entries(packages).filter(([path])=>path.endsWith("/expo-asset")).map(([,pkg])=>pkg.version);
 assert.deepEqual(versions,["12.0.14"]);
});

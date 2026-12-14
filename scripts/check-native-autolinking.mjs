import {execFileSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {createRequire} from "node:module";

const result=JSON.parse(readFileSync(process.argv[2],"utf8"));
if(!Array.isArray(result.modules))throw Error("Unexpected Android autolinking result");
const required=[
 "expo-secure-store","jobeen-private-files","expo-camera","expo-video","expo-notifications","expo-system-ui",
 "expo-contacts","@livekit/react-native-expo-plugin","expo-audio","expo-asset","expo-iap","expo-screen-orientation",
 "expo-clipboard","expo-sharing","expo-sensors","expo-image","expo-file-system","expo-keep-awake",
];
for(const name of required){
 const module=result.modules.find(m=>m.packageName===name);
 if(!module||!Array.isArray(module.projects)||module.projects.length===0)throw Error("Missing Android autolink: "+name);
}
const local=result.modules.find(m=>m.packageName==="jobeen-private-files");
if(!JSON.stringify(local).includes("expo.modules.jobeenprivatefiles.JobeenPrivateFilesModule"))throw Error("Private file module class missing");

const cli=createRequire(import.meta.url).resolve("expo-modules-autolinking/bin/expo-modules-autolinking.js");
const reactNative=JSON.parse(execFileSync(process.execPath,[cli,"react-native-config","--platform","android","--json"],{encoding:"utf8"}));
for(const name of ["@livekit/react-native","@livekit/react-native-webrtc","@react-native-community/netinfo","@shopify/react-native-skia"]){
 if(!reactNative.dependencies?.[name]?.platforms?.android?.packageImportPath)throw Error("Missing React Native Android autolink: "+name);
}
console.log("Required Expo and React Native Android modules resolve; no APK compiled.");

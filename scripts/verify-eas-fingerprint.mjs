import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";

// EAS CLI may print environment notices to stdout before its JSON (expo/eas-cli#4740).
// Keep the complete JSON object, never accept an unverified hash or change the runtime.
export function verifyFingerprint(stdout, expected){
 if(!/^[a-f0-9]{40}$/.test(expected))throw Error("Invalid expected fingerprint");
 const cleaned=stdout.replace(/\x1b\[[0-?]*[ -/]*[@-~]/g,"");
 const start=cleaned.search(/^\s*\{/m);
 if(start<0)throw Error("EAS fingerprint JSON missing");
 let value;
 try{value=JSON.parse(cleaned.slice(start));}catch{throw Error("Invalid EAS fingerprint JSON");}
 if(!value||!Array.isArray(value.sources)||value.hash!==expected)throw Error("Lot B fingerprint mismatch");
 return value.hash;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const hash=verifyFingerprint(readFileSync(process.argv[2],"utf8"),process.argv[3]);
 console.log("Verified lot B fingerprint "+hash);
}

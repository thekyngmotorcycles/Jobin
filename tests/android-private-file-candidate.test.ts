
import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const read=(p:string)=>readFileSync(p,"utf8");
test("Android-only candidate uses nonexported per-owner keys and noBackup app storage",()=>{
 const root="modules/jobeen-private-files/";
 const config=JSON.parse(read(root+"expo-module.config.json"));
 const native=read(root+"android/src/main/java/expo/modules/jobeenprivatefiles/JobeenPrivateFilesModule.kt");
 const bridge=read("src/lib/android-private-file-storage.ts");
 assert.deepEqual(config.platforms,["android"]);
 assert.ok(native.includes('KeyStore.getInstance("AndroidKeyStore")'));
 assert.ok(native.includes('key(owner, false)'));
 assert.ok(native.includes('.setRandomizedEncryptionRequired(true)'));
 assert.ok(native.includes('.setKeySize(256)'));
 assert.ok(native.includes('context.noBackupFilesDir'));
 assert.ok(!native.includes("getEncoded()"));
 assert.ok(bridge.includes('if(Platform.OS!=="android")throw'));
 assert.ok(bridge.includes('if(!native||typeof native.readPicked!=="function"'));
 assert.ok(bridge.includes("createPrivateFileVault(crypto,files,assertMessageScope)"));
 assert.ok(!bridge.includes("AsyncStorage")&&!bridge.includes("Math.random"));
});

test("Android publishes synced ciphertext with a same-directory rename and preserves existing drafts",()=>{
 const native=read("modules/jobeen-private-files/android/src/main/java/expo/modules/jobeenprivatefiles/JobeenPrivateFilesModule.kt");
 const writer=native.slice(native.indexOf("  private fun createCiphertext("),native.indexOf("  private fun ciphertextSize("));
 assert.match(writer,/val staged = File.createTempFile\("sealed-", "\.tmp", parent\)/);
 assert.doesNotMatch(writer,/Os\.link\(|destination\.delete\(\)/);
 assert.match(writer,/FileOutputStream\(staged\)\.use\s*{[^}]*stream\.fd\.sync\(\)\s*}[\s\S]*?synchronized\(ciphertextPublishLock\)\s*{\s*check\(!destination\.exists\(\)\)\s*Os\.rename\(staged\.absolutePath, destination\.absolutePath\)/);
 assert.match(writer,/finally\s*{\s*staged\.delete\(\)/);
});

test("Native compression preserves bounded output and does not lower storage isolation",()=>{
 const native=read("modules/jobeen-private-files/android/src/main/java/expo/modules/jobeenprivatefiles/JobeenPrivateFilesModule.kt");
 assert.match(native,/val maximum = if \(normalize\) PHOTO_SOURCE_LIMIT else LIMIT/);
 assert.match(native,/val prepared = if \(normalize\) ByteArray\(LIMIT\) else bytes/);
 assert.match(native,/if \(written !in 1\.\.LIMIT\) return@use -1/);
 assert.match(native,/pickerCopy\(uri\)/);
});

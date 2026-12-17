import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
const src=(path:string)=>readFileSync(path,"utf8");
test("Authentication recovery keeps its approved surface, accessible controls and meaningful loading",()=>{
 const loading=src("src/app/security-loading.tsx");
 assert.match(loading,/if\(!failed&&startupVisible\)return null/);
 assert.match(loading,/actionLabel="Reintentar" onAction=\{retry\}/);
 assert.match(loading,/<JobinLoadingIndicator size=\{28\} label="Verificando sesión"\/>/);
 assert.doesNotMatch(loading,/ActivityIndicator/);
 const forms=src("src/components/AuthForms.tsx");
 assert.match(forms,/minHeight:JOBEEN_CONTROL.inputHeight/);
 assert.match(forms,/width:JOBEEN_CONTROL.touchTarget,height:JOBEEN_CONTROL.touchTarget/);
 assert.match(forms,/minHeight:JOBEEN_CONTROL.touchTarget/);
 assert.match(forms,/authSilver.tone14,fontSize:JOBEEN_TYPE.body/);
 for(const name of ["change-password","recover-account"]){
  assert.match(src("src/app/"+name+".tsx"),/<AuthCopy notice>\{notice\}<\/AuthCopy>/);
 }
});
test("Visual auth changes retain authenticated session and recovery boundaries",()=>{
 const login=src("src/app/login.tsx");
 assert.match(login,/await runSignedOutAuth\(async\(\)=>\{/);
 assert.match(login,/await startJobinSession\(data\.session\.user\.id,data\.session\.access_token\)/);
 assert.match(login,/await startGoogleAuth\(url=>Linking\.openURL\(url\)\)/);
 const account=src("src/app/account.tsx");
 assert.match(account,/const scope=await captureMessageScope\(\);if\(scope\.owner!==session\.user\.id\)throw Error/);
 assert.match(account,/await assertMessageScope\(scope\)/);
 const change=src("src/app/change-password.tsx");
 assert.match(change,/if\(running\.current\|\|!ownerSession\|\|!sent\)return/);
 assert.match(change,/await requestPasswordConfirmation\(ownerSession\)/);
 assert.match(change,/await confirmPasswordChange\(ownerSession,nonce,password\)/);
 const recover=src("src/app/recover-account.tsx");
 assert.match(recover,/shouldCreateUser:false/);
 assert.match(recover,/requestedPhone\.current!==value\.trim\(\)/);
 assert.match(recover,/await requireSupabase\(\)\.auth\.verifyOtp\(\{phone,token,type:"sms"\}\)/);
 assert.match(recover,/if\(error\|\|!data\.session\)throw Error/);
 assert.match(recover,/await startJobinSession\(data\.session\.user\.id,data\.session\.access_token\)/);
});

test("Web login does not reposition the form when focus moves from a field to an action",()=>{
 const login=src("src/app/login.tsx");
 assert.match(login,/const alignForKeyboard=Platform\.OS!=="web"&&keyboardVisible/);
 assert.match(login,/justifyContent:alignForKeyboard\?"flex-start":"center"/);
 assert.match(login,/accessibilityLabel="Borrar correo" onPress=\{\(\)=>setEmail\(""\)\}/);
});

test("AuthShell contains decorative overflow without clipping the scrollable form",()=>{
 const forms=src("src/components/AuthForms.tsx");
 assert.match(forms,/<View pointerEvents="none" style=\{\{position:"absolute",top:0,right:0,bottom:0,left:0,overflow:"hidden"\}\}>/);
 assert.match(forms,/rotate:"-17deg"\}\] \}\}\/>\s*<\/View>\s*<KeyboardAvoidingView/);
 assert.match(forms,/style=\{\{flex:1,minWidth:0,color:authSilver\.tone17/);
});

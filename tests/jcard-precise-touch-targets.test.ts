import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";

const card=()=>readFileSync("src/components/JobinCard.tsx","utf8");
function between(source:string,from:string,to:string){
 const a=source.indexOf(from);
 assert.ok(a>=0,"Opening marker not found: "+from);
 const b=source.indexOf(to,a+from.length);
 assert.ok(b>=0,"Closing marker not found: "+to);
 return source.slice(a,b+to.length);
}

test("Standalone business location pressable matches icon and text, never stretching to the card edge",()=>{
 const source=card();
 const section=between(source,'!!b?.location&&<Pressable','</Pressable>');
 const contacts=between(source,'const profileFaceStyles=','type BusinessContactGlyph');
 assert.ok(section.includes('style={profileFaceStyles.contactRow}'));
 assert.ok(contacts.includes('alignSelf:"flex-start",maxWidth:"100%"'));
 assert.ok(contacts.includes('minHeight:JOBEEN_CONTROL.touchTarget'));
 assert.ok(contacts.includes('minWidth:0,flexShrink:1'));
 assert.ok(section.includes('event.stopPropagation()'));
 assert.ok(section.includes('Linking.openURL("https://www.google.com/maps/search/'));
});

test("Business contact rows remain bounded; each number opens the shared two-action sheet",()=>{
 const source=card(),sheet=readFileSync("src/components/JCardContactSheet.tsx","utf8");
 const email=between(source,'testID="jcard-email"','</Pressable>');
 const phone=between(source,'visibility.business_show_phone&&profilePhones.length>0','<BusinessContactIcon name="location-outline"');
 assert.ok(email.includes('style={profileFaceStyles.contactRow}')&&email.includes('if(emails.length===1)openEmail(emails[0])'));
 assert.ok(email.includes('setSelection({kind:"email"'));
 assert.ok(phone.includes('accessibilityLabel="Opciones del teléfono principal del negocio"'));
 assert.ok(phone.includes('accessibilityLabel={"Opciones del teléfono "+number}'));
 assert.ok(phone.includes('minHeight:JOBEEN_CONTROL.touchTarget')&&phone.includes('openPhone(number!,event.nativeEvent.pageY)'));
 assert.ok(!source.includes('accessibilityLabel="Abrir WhatsApp del negocio"'));
 assert.ok(source.includes('label:"Llamar",icon:"call-outline"')&&source.includes('label:"Enviar WhatsApp",icon:"logo-whatsapp"'));
 assert.ok(sheet.includes('minHeight:JOBEEN_CONTROL.touchTarget')&&sheet.includes('onRequestClose={onClose}'));
 assert.ok(!source.includes('accessibilityLabel="Ampliar código QR del negocio"'));
 assert.ok(source.includes('<JCardShareSheet visible={shareSide!==null}'));
 assert.ok(source.includes('accessibilityLabel="Guardar contacto del negocio"'));
 assert.ok(source.includes('accessibilityLabel="Verificación de empresa"'));
});

test("Five business medals share space visually but have isolated centered touch targets",()=>{
 const source=card();
 const award=between(source,'function BusinessAward(','export function BusinessFace');
 assert.ok(award.includes('return <View style={{flex:1'));
 assert.ok(award.includes('width:compact?50:"100%",maxWidth:"100%"'));
 assert.ok(award.includes('minHeight:compact?59:77'));
 assert.ok(award.includes('</Pressable></View>;'));
 assert.ok(!award.includes('hitSlop={compact?'));
});

test("Personal JCard languages, links and identity badges avoid swallowing empty space",()=>{
 const source=card();
 const lightLanguages=between(source,'{card.languages.slice(0,2).map','</View>:<View style={{minHeight:62');
 assert.ok(lightLanguages.includes('style={{flex:1,minWidth:0,alignItems:"center"'));
 assert.ok(lightLanguages.includes('style={{alignSelf:"center",maxWidth:"100%",minHeight:44'));
 assert.ok(!lightLanguages.includes('style={{flex:1,minWidth:0,minHeight:44'));
 assert.ok(source.includes('accessibilityLabel={"Ver empresa "+employerLink.name}'));
 assert.ok(source.includes('alignSelf:profilePortrait?"center":"flex-start",maxWidth:"100%"'));
 assert.ok(source.includes('hitSlop={{top:6,bottom:6,right:6,left:0}}'));
 assert.ok(!source.includes('accessibilityLabel="Ampliar código QR personal"'));
 assert.ok(source.includes('onPress={()=>void share(back?"business":"personal")}'));
 assert.ok(source.includes("Ver experiencia por profesión:")&&source.includes("${experience.value} ${experience.label}"));
});

test("Dark JCard language rings are sized in layout instead of a transformed touch surface",()=>{
 const source=card();
 const ring=readFileSync("src/components/LanguageRing.tsx","utf8");
 assert.ok(source.includes('<LanguageRing name={language.name} value={language.fluency} color={finish.text} track={finish.line} size={sealDiameter+4}/>'));
 assert.ok(!source.includes('transform:[{scale:sealDiameter/44}]'));
 assert.ok(ring.includes('size?:number'));
 assert.ok(ring.includes('const progress='));
});

test("Empty JCard areas still flip, while individual links prioritize their own actions",()=>{
 const source=card();
 const flip=readFileSync("src/components/BusinessCard3D.tsx","utf8");
 assert.ok(source.includes('const markInteractive=useContext(CardFlipInteractionContext)'));
 assert.ok(source.includes('onTouchStart={event=>'));
 assert.ok(source.includes('markInteractive?.()'));
 assert.ok(flip.includes('Gesture.Exclusive(pan,tap)'));
 assert.ok(flip.includes('if(interactiveTouch.current)return'));
 assert.ok(flip.includes('onStartShouldSetResponderCapture={()=>{interactiveTouch.current=false;return false;}'));
});

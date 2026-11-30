import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {metalTilt,metalVisible,metalReflection,metalGrain,metalColors,METAL_SENSOR_INTERVAL} from "../src/theme/jcard-metal.ts";
const read=(path:string)=>readFileSync(path,"utf8");
test("Metal effect uses bounded directional light and inexpensive grain",()=>{
 assert.equal(metalTilt(2),1);assert.equal(metalTilt(-2),-1);assert.equal(metalTilt(NaN),0);
 assert.ok(metalReflection(320,400,1,0).start.x>metalReflection(320,400,-1,0).start.x);
 assert.equal(metalGrain(320,900).match(/M /g)?.length,96);
 assert.equal(metalColors(true).reflection.length,5);assert.equal(metalColors(false).reflection.length,5);
 assert.equal(METAL_SENSOR_INTERVAL,200);
 assert.equal(metalVisible(-100,50,600),false);assert.equal(metalVisible(600,50,600),false);
 assert.equal(metalVisible(-10,50,600),true);assert.equal(metalVisible(500,200,600),true);
});
test("Native sensor scoped to foreground focused visible active card; browser is static",()=>{
 const native=read("src/components/JCardMetalSurface.native.tsx"),web=read("src/components/JCardMetalSurface.tsx"),card=read("src/components/JobinCard.tsx");
 assert.match(native,/active&&focused&&foreground&&visible&&!reducedMotion&&scrollY/);
 assert.match(native,/Accelerometer\.isAvailableAsync/);assert.match(native,/subscription\?\.remove\(\)/);
 assert.match(native,/measureInWindow/);assert.match(native,/scrollY\.removeListener/);
 assert.match(native,/cancelAnimation\(tiltX\)/);assert.match(native,/pointerEvents="none"/);
 assert.match(native,/from "@shopify\/react-native-skia"/);
 assert.doesNotMatch(web,/expo-sensors|react-native-skia/);
 assert.equal((card.match(/appearance==="original"&&artSize\.width>0&&<JCardMetalSurface/g)||[]).length,2);
 assert.match(card,/metalActive=\{!back\}/);assert.match(card,/metalActive=\{back\}/);
 for(const path of ["src/app/(tabs)/profile.tsx","src/app/jcard.tsx"])assert.match(read(path),/metalScrollY=\{profileScrollY\}/);
});

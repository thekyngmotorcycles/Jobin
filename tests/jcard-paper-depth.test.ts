import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {test} from "node:test";
import {JCARD_PAPER_DEPTH,jcardPhysicalMaterial,paperMaterial,paperEdgeProjection} from "../src/theme/jcard-paper-depth.ts";
test("Legacy paper depth stays 2.5 dp and the current catalog uses the approved edge",()=>{
 assert.equal(JCARD_PAPER_DEPTH,2.5);
 assert.ok(paperMaterial("paper-light"));
 assert.ok(paperMaterial("paper-dark"));
 assert.ok(paperMaterial("paper-sand"));
 assert.ok(paperMaterial("paper-slate"));
 assert.notEqual(paperMaterial("paper-light")?.edge,paperMaterial("paper-dark")?.edge);
 for(const id of ["original","classic-navy","finish-pearl-paper","finish-black-titanium"])assert.equal(paperMaterial(id),undefined);
 for(const id of ["original","paper-light","paper-dark","paper-linen","paper-kraft","plastic-smoke-black","metal-titanium-gold"]){
  const surface=jcardPhysicalMaterial(id,"dark");
  assert.equal(surface?.depth,3);
  assert.equal(surface?.radius,11);
 }
 assert.equal(jcardPhysicalMaterial("paper-sand","light")?.depth,undefined);
 assert.equal(jcardPhysicalMaterial("classic-navy","light"),undefined);
});
test("Projected cardstock edge is continuous through the flip, including the edge-on midpoint",()=>{
 for(const width of [280,320,520]){
  const a=paperEdgeProjection(0,width,240,22),b=paperEdgeProjection(90,width,240,22),c=paperEdgeProjection(180,width,240,22);
  assert.equal(a.width,0);
  assert.ok(c.width<1e-12);
  assert.equal(a.opacity,0);
  assert.ok(c.opacity<1e-12);
  assert.equal(b.opacity,1);
  assert.ok(b.width>=JCARD_PAPER_DEPTH&&b.width<4);
  assert.ok(Math.abs(b.left+b.width/2-width/2)<1e-8);
  assert.ok(b.height>=240);
  const near=paperEdgeProjection(89.99,width,240,22),far=paperEdgeProjection(90.01,width,240,22);
  assert.ok(Math.abs(near.left-far.left)<.2);
  for(let angle=0;angle<=180;angle+=5)assert.ok(Object.values(paperEdgeProjection(angle,width,240,22)).every(Number.isFinite));
 }
});
test("Same face renderer preserves geometry, no inner paper border or moving paper glare",()=>{
 const card=readFileSync("src/components/JobinCard.tsx","utf8"),flip=readFileSync("src/components/BusinessCard3D.tsx","utf8");
 assert.match(card,/!material&&!paperMaterial\(appearance\)&&<View pointerEvents="none".*margin:4/);
 assert.match(card,/cardWidth=\{surface.width\} frontPaper=.*backPaper=/);
 assert.match(flip,/paperEdgeProjection\(combined,cardWidth,height,topInset,finish\?\.depth,faceRadius\?\?finish\?\.radius\)/);
 assert.match(flip,/\(combined<90\?frontPaper:backPaper\)\?0:/);
 assert.match(flip,/top:topInset\+\(frontPaper.depth\?\?JCARD_PAPER_DEPTH\)/);
 assert.match(flip,/paperEdge&&cardWidth>0&&<Animated.View pointerEvents="none"/);
 assert.match(flip,/marginTop:topInset,shadowColor/);
});

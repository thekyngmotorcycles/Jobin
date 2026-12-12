import assert from "node:assert/strict";
import test from "node:test";
import {geodesicCircle,haversineMiles,mapZoomForRadius,insideJShopRadius,isJShopRadius,JSHOP_RADIUS_KM,jshopRadiusKm,jshopRadiusMiles} from "../src/lib/jshop-geo.ts";
test("Dynamic decimal radii validate and use Earth surface distance",()=>{
 assert.deepEqual([0.05,0.125,5,10,25,50,100,4000].map(isJShopRadius),Array(8).fill(true));
 assert.equal(isJShopRadius(0.01),false);assert.equal(isJShopRadius(4001),false);
 const miami={lat:25.7617,lon:-80.1918},fortLauderdale={lat:26.1224,lon:-80.1373};
 const miles=haversineMiles(miami,fortLauderdale);
 assert.ok(miles>24&&miles<27);
 assert.equal(insideJShopRadius(miami,fortLauderdale,10),false);
 assert.equal(insideJShopRadius(miami,fortLauderdale,50),true);
 assert.equal(insideJShopRadius(miami,null,100),false);
});
test("Geodesic radius is geographic and a closed circle",()=>{
 const center={lat:25.7617,lon:-80.1918},ring=geodesicCircle(center,50);
 assert.equal(ring.length,97);assert.deepEqual(ring[0],ring[96]);
 for(const [lon,lat] of ring)assert.ok(Math.abs(haversineMiles(center,{lat,lon})-50)<0.01);
});
test("Buyer radius round-trips through the mile contract",()=>{
 const center={lat:-12.0464,lon:-77.0428};
 assert.ok(mapZoomForRadius(center,5)>mapZoomForRadius(center,100));
 assert.deepEqual(JSHOP_RADIUS_KM,[5,10,25,50,100]);
 for(const km of JSHOP_RADIUS_KM)assert.equal(jshopRadiusKm(jshopRadiusMiles(km)),km);
 assert.equal(jshopRadiusKm(),25);
 assert.ok(Math.abs(jshopRadiusMiles(100)-62.1371)<0.0001);
});

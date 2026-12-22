import test from "node:test";
import assert from "node:assert/strict";
import {mixColor,tintRelief} from "../web/design.mjs";
import {geographicFootprint} from "../client/spatial.mjs";
import {mapPoint} from "../client/raster.mjs";
test("blend modes follow channel formulas with alpha",()=>{
 assert.deepEqual(mixColor([100,120,140],[0,255,0],0,"multiply").map(Math.round),[100,120,140]);
 assert.deepEqual(mixColor([100,120,140],[0,255,0],1,"multiply"),[0,120,0]);
 assert.deepEqual(mixColor([100,120,140],[0,255,0],1,"screen").map(Math.round),[100,255,140]);
 assert.deepEqual(mixColor([100,100,100],[200,200,200],.5,"normal").map(Math.round),[150,150,150]);
 assert.ok(mixColor([100,160,200],[127.5,127.5,127.5],1,"softlight").every((v,i)=>Math.abs(v-[100,160,200][i])<1e-9))
});
test("relief tint neutral or bounded",()=>{assert.deepEqual(tintRelief([100,200,255],1),[100,200,255]);assert.deepEqual(tintRelief([100,200,255],.5),[50,100,127.5]);assert.deepEqual(tintRelief([100,200,255],1.5),[150,255,255])});
test("metric terrain footprint is projected and closed",()=>{
 const out=geographicFootprint([500000,7800000,524000,7818000],(x,y)=>mapPoint("EPSG:31983","EPSG:4326",x,y));
 assert.equal(out.ring.length,65);assert.deepEqual(out.ring[0],out.ring.at(-1));assert.ok(Math.abs(out.bounds[0]+45)<.001);assert.ok(out.bounds[1]<-19&&out.bounds[1]>-21)
});
test("invalid, polar and dateline extents rejected",()=>{
 assert.throws(()=>geographicFootprint([0,1,0,1],(x,y)=>[x,y]));
 assert.throws(()=>geographicFootprint([0,86,1,87],(x,y)=>[x,y]));
 assert.throws(()=>geographicFootprint([-179,0,179,1],(x,y)=>[x,y]));
});

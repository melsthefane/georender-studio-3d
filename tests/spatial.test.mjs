import test from "node:test";
import assert from "node:assert/strict";
import {worldFile,parseGeoJSON} from "../client/spatial.mjs";
import {mapPoint,prepareBrowser} from "../client/raster.mjs";
import {drawVectors} from "../web/vector.mjs";
test("world file converts pixel centre to outer extent",()=>assert.deepEqual(worldFile("10\n0\n0\n-20\n105\n250\n",4,3),[100,200,140,260]));
test("world file rejects rotation, upside-down, nonnumeric and missing values",()=>{for(const s of ["10 1 0 -10 5 5","10 0 0 10 5 5","10 0 0 -10 foo 5","10 0 0 -10 5"])assert.throws(()=>worldFile(s,10,10))});
test("registered texture partially covers DEM, preserving no-overlap alpha",async()=>{
 const dem={w:4,h:4,bands:1,crs:"EPSG:31983",bounds:[500000,7800000,500400,7800400],data:new Float32Array(16).fill(50),nodata:null,name:"dem"};
 const tex={w:2,h:4,bands:4,crs:dem.crs,bounds:worldFile("100 0 0 -100 500250 7800350",2,4),data:new Uint8Array(32).fill(255),nodata:null,associated:false};
 const result=await prepareBrowser(dem,tex,80);assert.equal(result.coverage,.5);assert.equal(result.texture[0][3],0);assert.equal(result.texture[3][3],255)
});
test("GeoJSON WGS84 point reprojects into SIRGAS UTM",()=>{
 const result=parseGeoJSON({type:"Point",coordinates:[-45,-20]},(x,y)=>mapPoint("EPSG:4326","EPSG:31983",x,y));
 assert.ok(Math.abs(result.geometries[0].p[0]-500000)<.01);assert.ok(result.geometries[0].p[1]>7700000);assert.equal(result.vertices,1);
});
test("multipolygons preserve holes, multiple line strings and points",()=>{
 const ring=[[0,0],[2,0],[2,2],[0,0]],hole=[[.5,.5],[1,.5],[1,1],[.5,.5]];
 const data=parseGeoJSON({type:"FeatureCollection",features:[{type:"Feature",geometry:{type:"MultiPolygon",coordinates:[[ring,hole]]}},{type:"Feature",geometry:{type:"MultiLineString",coordinates:[[[0,0],[1,1]]]}},{type:"Feature",geometry:{type:"MultiPoint",coordinates:[[0,0],[1,1]]}}]},(x,y)=>[x,y]);
 assert.equal(data.geometries.length,4);assert.equal(data.geometries[0].p.length,2);assert.equal(data.vertices,12);assert.deepEqual(data.bounds,[0,0,2,2]);
 const calls=[],ctx={globalAlpha:1,beginPath(){},moveTo(){},lineTo(){},closePath(){},arc(){},fill(rule){calls.push(rule)},stroke(){}};
 drawVectors(ctx,data.geometries,p=>p);assert.ok(calls.includes("evenodd"));assert.equal(ctx.globalAlpha,1)
});
test("invalid coordinate, missing geometry, legacy CRS and unclosed rings rejected",()=>{
 for(const input of [{type:"Point",coordinates:[500000,7800000]},{type:"FeatureCollection",features:[]},{type:"Point",coordinates:[0,0],crs:{}},{type:"Polygon",coordinates:[[[0,0],[1,0],[1,1],[0,1]]]}])assert.throws(()=>parseGeoJSON(input,(x,y)=>[x,y]));
});

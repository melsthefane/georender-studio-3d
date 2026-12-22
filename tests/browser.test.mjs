import {test} from "node:test";
import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import {openTiff,prepareBrowser} from "../client/raster.mjs";
const file=async path=>new File([await readFile(path)],path.split("/").at(-1));
test("real GeoTIFF decoding and geographic alignment",async()=>{
 const dem=await openTiff(await file("examples/demo_dem.tif"),"dem"),tex=await openTiff(await file("examples/demo_texture.tif"),"texture");
 const t=await prepareBrowser(dem,tex,80);assert.equal(t.crs,"EPSG:31983");assert.deepEqual(t.bounds,[500000,7800000,524000,7818000]);assert.equal(t.rows,64);assert.equal(t.cols,80);assert.ok(t.coverage>.7&&t.coverage<.9);assert.equal(t.texture[0][3],0);
});
test("RGB as elevation rejected",async()=>assert.rejects(()=>file("examples/demo_texture.tif").then(f=>openTiff(f,"dem")),/banda/));
const d={w:4,h:4,bands:1,crs:"EPSG:31983",bounds:[500000,7800000,500400,7800400],data:new Float32Array(16).fill(200),nodata:null,name:"synthetic"};
test("unreferenced RGB requires explicit extent confirmation",async()=>{
 let tex={w:2,h:2,bands:4,crs:null,data:new Uint8Array(16).fill(255),nodata:null,associated:false};await assert.rejects(()=>prepareBrowser(d,tex,80),/sem SRC/);let t=await prepareBrowser(d,tex,80,"nearest",true);assert.equal(t.coverage,1);
});
test("non-overlap rejected",async()=>{let tex={w:2,h:2,bands:3,crs:d.crs,bounds:[0,0,100,100],data:new Uint8Array(12).fill(255),nodata:null};await assert.rejects(()=>prepareBrowser(d,tex,80),/sobreposição/)});
test("geographic DEM reprojected to metres",async()=>{
 const t=await prepareBrowser({...d,crs:"EPSG:4674",bounds:[-44,-20,-43.98,-19.98]},null,80);
 assert.equal(t.crs,"EPSG:32723");assert.ok(t.pixel_size[0]>100);
});
test("NoData and transparency preserved",async()=>{
 let dem={...d,data:new Float32Array(16).fill(50),nodata:-9999};dem.data[0]=-9999;
 let tex={w:4,h:4,bands:4,crs:d.crs,bounds:d.bounds,data:new Uint8Array(64).fill(255),nodata:null};tex.data[7]=0;
 const t=await prepareBrowser(dem,tex,80);assert.equal(t.elevation[0],null);assert.equal(t.texture[0][3],0);assert.equal(t.texture[1][3],0);
});

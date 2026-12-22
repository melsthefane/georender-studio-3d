import test from "node:test";
import assert from "node:assert/strict";
import {derivatives,slopeClass,center,elevationAt,profile,profileCSV,contours,terrainOBJ} from "../web/gis.mjs";
const grid=(z)=>({rows:3,cols:3,elevation:z,pixel_size:[10,20],bounds:[100,200,130,260],min:Math.min(...z.filter(x=>x!==null)),max:Math.max(...z.filter(x=>x!==null)),crs:"EPSG:31983"});
test("Horn derivatives use physical pixel spacing and north-clockwise downslope aspect",()=>{
 const g=grid([0,10,20,0,10,20,0,10,20]),d=derivatives(g);assert.equal(d.slope[4],45);assert.equal(d.aspect[4],270);assert.equal(d.slope[0],null);
 const other=derivatives(grid([0,0,0,20,20,20,40,40,40]));assert.equal(other.slope[4],45);assert.equal(other.aspect[4],0);
});
test("flat and incomplete derivatives do not invent orientation",()=>{
 const d=derivatives(grid(Array(9).fill(5)));assert.equal(d.slope[4],0);assert.equal(d.aspect[4],null);
 assert.equal(derivatives(grid([null,1,2,3,4,5,6,7,8])).slope[4],null);
});
test("slope percentage bins",()=>{assert.equal(slopeClass(0),0);assert.equal(slopeClass(45),5);assert.equal(slopeClass(null),-1);assert.equal(slopeClass(Math.atan(.1)*180/Math.PI),2)});
test("profile coordinates, bilinear interpolation and NoData propagation",()=>{
 const g=grid([0,10,20,0,10,20,0,10,20]);assert.deepEqual(center(g,4),[115,230]);assert.equal(elevationAt(g,110,230),5);assert.equal(elevationAt(g,99,230),null);
 const rows=profile(g,[105,230],[125,230]);assert.deepEqual(rows.map(x=>x.z),[0,10,20]);assert.equal(rows.at(-1).distance,20);assert.match(profileCSV(g,rows),/20\.000,125\.000,230\.000,20\.000,EPSG:31983/);
 assert.equal(elevationAt(grid([0,10,20,0,null,20,0,10,20]),110,230),null);assert.throws(()=>profile(g,[105,230],[105,230]));
});
test("contours of an eastward plane follow constant x and never enter NoData triangles",()=>{
 const g=grid([0,10,20,0,10,20,0,10,20]);const lines=contours(g,5).filter(x=>x.level===5);assert.ok(lines.length);assert.ok(lines.every(x=>x.a[0]===110&&x.b[0]===110));assert.throws(()=>contours(g,.01));assert.equal(contours(grid(Array(9).fill(0)),5).length,0);
});
test("OBJ exports indexed, metric, north-up open surface with masked vertices omitted",()=>{
 const g=grid([0,10,20,0,null,20,0,10,20]);const txt=terrainOBJ(g,2),v=txt.split("\n").filter(l=>l.startsWith("v ")),f=txt.split("\n").filter(l=>l.startsWith("f "));assert.equal(v.length,8);assert.match(txt,/origin 100 200 0/);assert.ok(f.length>0);assert.ok(f.every(l=>l.split(" ").slice(1).every(i=>+i>0&&+i<=8)));assert.match(txt,/v 25\.0000 50\.0000 40\.0000/);
});

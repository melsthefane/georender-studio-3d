import test from "node:test";
import assert from "node:assert/strict";
import {relief,outputDimensions,pngDpi,crc32} from "../web/relief.mjs";
const grid=(elevation,rows=3,cols=3)=>({rows,cols,elevation,pixel_size:[10,10]});
test("flat terrain has uniform lighting and no shadow or valley occlusion",()=>{
 const z=grid(Array(9).fill(100));const a=relief(z),b=relief(z,{shadow:0,occlusion:0});
 assert.deepEqual(a,b);assert.ok(a.every(v=>v===a[0]&&Number.isFinite(v)));
});
test("Horn slope responds to opposite sun directions",()=>{
 const z=grid([0,10,20,0,10,20,0,10,20]);const west=relief(z,{azimuth:270,shadow:0,occlusion:0}),east=relief(z,{azimuth:90,shadow:0,occlusion:0});
 assert.ok(west[4]>east[4]);
});
test("a ridge blocks sunlight only on the downstream side",()=>{
 const z=grid([0,0,100,0,0,0,0,100,0,0,0,0,100,0,0],3,5);
 const lit=relief(z,{azimuth:90,altitude:30,shadow:0,occlusion:0}),shadow=relief(z,{azimuth:90,altitude:30,shadow:1,occlusion:0});
 assert.ok(shadow[5]<lit[5]);assert.equal(shadow[9],lit[9]);
});
test("occlusion darkens a valley and preserves NoData",()=>{
 const z=grid([100,100,100,100,0,100,100,100,null]);
 const a=relief(z,{shadow:0,occlusion:0}),b=relief(z,{shadow:0,occlusion:1});
 assert.ok(b[4]<a[4]);assert.equal(b[8],0);assert.ok(b.every(Number.isFinite));
});
test("zero shading strength is neutral",()=>assert.equal(relief(grid([0,1,2,3,4,5,6,7,8]),{strength:0})[4],1));
test("export aspect ratio and memory guard",()=>{
 assert.deepEqual(outputDimensions(1000,500,4096,"4:5"),[3277,4096]);
 assert.deepEqual(outputDimensions(1000,500,8192,"16:9"),[8192,4608]);
 assert.deepEqual(outputDimensions(1000,500,0,"screen"),[1000,500]);
 assert.throws(()=>outputDimensions(1000,500,8192,"1:1"),/40 milhões/);
});
test("PNG DPI inserts exactly one valid pHYs chunk and preserves image chunks",async()=>{
 const original=Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2bkAAAAASUVORK5CYII=","base64"));
 const first=new Uint8Array(await (await pngDpi(original,300)).arrayBuffer());
 const second=new Uint8Array(await (await pngDpi(first,600)).arrayBuffer());
 const types=[];let ppm;
 for(let p=8;p<second.length;){const d=new DataView(second.buffer),n=d.getUint32(p),t=String.fromCharCode(...second.subarray(p+4,p+8));types.push(t);
  if(t==="pHYs"){ppm=d.getUint32(p+8);assert.equal(d.getUint8(p+16),1);assert.equal(d.getUint32(p+17),crc32(second.subarray(p+4,p+17)));}
  p+=12+n;
 }
 assert.deepEqual(types,["IHDR","pHYs","IDAT","IEND"]);assert.equal(ppm,Math.round(600/.0254));assert.equal(crc32(new TextEncoder().encode("123456789")),0xcbf43926);
});

import {readFileSync} from "node:fs";
import {pathToFileURL} from "node:url";
const root=process.cwd(),html=readFileSync(root+"/web/index.html","utf8");
let draws=0;
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})}, {get(o,k){if(k in o)return o[k];return (...args)=>{if(args.some(v=>typeof v==="number"&&!Number.isFinite(v)))throw Error("Nonfinite "+String(k));draws++}},set(o,k,v){o[k]=v;return true}});
function el(id){return {id,value:"",style:{},hidden:false,checked:false,disabled:false,width:900,height:700,clientWidth:900,clientHeight:700,classList:{add(){},remove(){},toggle(){}},append(){},replaceChildren(){},click(){},getContext(){return ctx},getBoundingClientRect(){return {width:900,height:700,left:0,top:0}},addEventListener(k,f){this[k]=f},setPointerCapture(){},toBlob(cb){cb(new Blob([Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a2bkAAAAASUVORK5CYII=","base64")],{type:"image/png"}))}}}
const elems=new Map([...html.matchAll(/id="([^"]+)"/g)].map(m=>[m[1],el(m[1])]));
for(const m of html.matchAll(/<input\b[^>]*id="([^"]+)"[^>]*>/g)){const e=elems.get(m[1]),v=m[0].match(/value="([^"]+)"/);if(v)e.value=v[1];e.checked=/\bchecked\b/.test(m[0])}
for(const m of html.matchAll(/<select\b[^>]*id="([^"]+)"[^>]*>(.*?)<\/select>/gs)){const e=elems.get(m[1]),opt=m[2].match(/<option[^>]*selected[^>]*>(.*?)<\/option>/)||m[2].match(/<option([^>]*)>(.*?)<\/option>/);if(opt){const tag=opt[0],val=tag.match(/value="([^"]+)"/);e.value=val?val[1]:tag.replace(/<[^>]+>/g,"")}}
globalThis.document={getElementById:id=>{if(!elems.has(id))throw Error("Missing "+id);return elems.get(id)},createElement:el,createTextNode:s=>s,querySelectorAll:()=>[],documentElement:{}};
globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{observe(){}};
let pending=[];globalThis.requestAnimationFrame=fn=>pending.push(fn);
function flush(){const p=pending;pending=[];p.forEach(fn=>fn())}
const demo={rows:4,cols:4,elevation:[0,10,20,30,10,20,30,40,20,30,40,50,30,40,50,60],pixel_size:[10,10],bounds:[0,0,40,40],min:0,max:60,coverage:null,crs:"EPSG:31983",source:{name:"Synthetic"},texture:null};
globalThis.fetch=async path=>({ok:true,json:async()=>path==="/api/config"?{hosted_demo:true}:demo});
await import(pathToFileURL(root+"/web/viewer.js"));
await new Promise(r=>setTimeout(r,5));flush();
for(const style of ["atlas","golden","mono","block","geology","paper","pastel","night"]){elems.get("sceneStyle").value=style;elems.get("sceneStyle").onchange();flush()}
for(const product of ["slope","aspect","height"]){elems.get("product").value=product;elems.get("product").onchange();flush()}
elems.get("contours").checked=true;elems.get("interval").value=10;elems.get("interval").input();flush();
elems.get("profile").onclick();flush();elems.get("scene").pointerdown({clientX:400,clientY:300});flush();elems.get("scene").pointerdown({clientX:500,clientY:400});flush();
if(elems.get("profileResult").hidden)throw Error("Profile not generated");
elems.get("layout").checked=true;elems.get("mapTitle").value="Map";await elems.get("export").onclick();
if(elems.get("status").textContent!=="PNG exportado")throw Error(elems.get("status").textContent);
console.log("Mock canvas UI smoke OK (not a real browser); "+draws+" drawing operations");

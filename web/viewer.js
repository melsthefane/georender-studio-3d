import {relief,outputDimensions,pngDpi} from "./relief.mjs";
const $=id=>document.getElementById(id), canvas=$("scene"), ctx=canvas.getContext("2d");
const palettes={terrain:[[37,78,75],[87,139,87],[190,182,125],[146,112,83],[240,235,218]],viridis:[[68,1,84],[59,82,139],[33,145,140],[94,201,97],[253,231,37]],desert:[[69,54,60],[155,96,70],[216,150,85],[247,219,159]],gray:[[34,38,42],[240,240,240]],ocean:[[11,40,81],[22,103,149],[91,208,187],[228,248,230]],alpine:[[32,74,64],[104,145,104],[166,158,138],[227,231,235]],copper:[[54,48,55],[139,78,55],[211,143,91],[253,234,191]],forest:[[24,56,51],[51,103,78],[135,159,101],[212,208,155]]};
let terrain=null,view="3d",angle=-.65,zoom=1,drag=null,queue=false,english=false,panX=0,panY=0,worker=null,processing=false;
const rad=d=>d*Math.PI/180, lerp=(a,b,t)=>a+(b-a)*t;
function palette(t){const c=palettes[$("palette").value],p=Math.max(0,Math.min(.999999,t))*(c.length-1),i=Math.floor(p);return c[i].map((v,j)=>lerp(v,c[i+1][j],p-i))}
function color(idx){let e=terrain.elevation[idx];let c=palette((e-terrain.min)/(terrain.max-terrain.min||1));if(terrain.texture && $("overlay").checked){let tex=terrain.texture[idx],a=tex[3]/255*Number($("opacity").value)/100;c=c.map((v,j)=>lerp(v,tex[j],a))}return c}
function paint(c,light=1){return "rgb("+c.map(v=>Math.max(0,Math.min(255,Math.round(v*light)))).join(",")+")"}
function resize(){const r=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.round(r.width*devicePixelRatio));canvas.height=Math.max(1,Math.round(r.height*devicePixelRatio));schedule()}
function schedule(){if(!queue){queue=true;requestAnimationFrame(()=>{queue=false;render()})}}
let shadingCache=null;
function getShading(){const params={azimuth:+$("azimuth").value,altitude:+$("altitude").value,exaggeration:+$("exag").value,shadow:+$("shadow").value/100,occlusion:+$("ao").value/100,strength:+$("contrast").value/100};const key=JSON.stringify(params);if(shadingCache?.terrain===terrain&&shadingCache.key===key)return shadingCache.value;const value=relief(terrain,params);shadingCache={terrain,key,value};return value}
function render(target=canvas){
 const ctx=target.getContext("2d"),W=target.width,H=target.height;
 ctx.clearRect(0,0,W,H);if(target===canvas||!$("transparent").checked){ctx.fillStyle=$("bg").value;ctx.fillRect(0,0,W,H);}
 if(!terrain)return;
 const {rows:h,cols:w,elevation:z,bounds:b}=terrain; const dx=b[2]-b[0],dy=b[3]-b[1],span=Math.max(dx,dy),ex=Number($("exag").value);
 const shading=view==="2d"?null:getShading();
 if(view!=="3d"){
   const s=Math.min(W/dx,H/dy)*.90*zoom,ww=dx*s,hh=dy*s,ox=(W-ww)/2+panX*W,oy=(H-hh)/2+panY*H;
   for(let r=0;r<h;r++)for(let c=0;c<w;c++){let id=r*w+c;if(z[id]===null)continue;ctx.fillStyle=view==="hill"?paint([188,188,188],shading[id]):paint(color(id));ctx.fillRect(ox+c*ww/w,oy+r*hh/h,ww/w+.5,hh/h+.5)}
   // North-up grid with a metric scale bar; no perspective scale is implied.
   let raw=100/s,pow=10**Math.floor(Math.log10(raw)),dist=[1,2,5,10].map(x=>x*pow).reduce((a,b)=>Math.abs(a-raw)<Math.abs(b-raw)?a:b),px=dist*s;
   ctx.save();ctx.fillStyle="rgba(16,28,36,.85)";ctx.fillRect(16,H-65,Math.max(150,px+24),48);ctx.strokeStyle="#e5edf0";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(28,H-32);ctx.lineTo(28+px,H-32);ctx.moveTo(28,H-38);ctx.lineTo(28,H-26);ctx.moveTo(28+px,H-38);ctx.lineTo(28+px,H-26);ctx.stroke();ctx.fillStyle="#e5edf0";ctx.font="12px system-ui";ctx.fillText(dist>=1000?(dist/1000)+" km":dist+" m",28,H-43);ctx.fillText("↑ N",W-42,28);ctx.restore();
   return;
 }
 const tilt=rad(Number($("tilt").value)),cos=Math.cos(angle),sin=Math.sin(angle),scale=Math.min(W,H)*.74*zoom/Math.max(1,(terrain.max-terrain.min)/span*ex+.65),cp=Math.cos(tilt),sp=Math.sin(tilt);
 
 const points=z.map((e,i)=>{if(e===null)return null;let x=((i%w+.5)/w-.5)*dx/span,y=((Math.floor(i/w)+.5)/h-.5)*dy/span,v=(e-(terrain.min+terrain.max)/2)/span*ex;let xr=x*cos-y*sin,yr=x*sin+y*cos;return [W/2+xr*scale+panX*W,H/2+(yr*sp-v*cp)*scale+panY*H,yr*cp+v*sp,x,y,v]});
 const faces=[];
 function face(a,b,c){let p=points[a],q=points[b],r=points[c];if(!p||!q||!r)return;let lum=(shading[a]+shading[b]+shading[c])/3;faces.push({p,q,r,depth:(p[2]+q[2]+r[2])/3,c:paint(color(a),lum)})}
 const step=drag?2:1;
 for(let r=0;r<h-1;r+=step)for(let c=0;c<w-1;c+=step){let rr=Math.min(r+step,h-1),cc=Math.min(c+step,w-1),a=r*w+c,b=r*w+cc,d=rr*w+c,e=rr*w+cc;face(a,b,d);face(b,e,d)}
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){ctx.beginPath();ctx.moveTo(f.p[0],f.p[1]);ctx.lineTo(f.q[0],f.q[1]);ctx.lineTo(f.r[0],f.r[1]);ctx.closePath();ctx.fillStyle=f.c;ctx.fill();ctx.strokeStyle=f.c;ctx.lineWidth=.55;ctx.stroke()}
}
function reset(){angle=-.65;zoom=1;panX=0;panY=0;$("tilt").value=45;schedule()}
function setTerrain(t,isDemo){terrain=t;$("empty").style.display="none";$("export").disabled=false;$("sceneName").textContent=isDemo?(english?"Synthetic demo":"Demonstração sintética"):t.source.name; $("meta").replaceChildren(); for(const [k,v] of Object.entries({CRS:t.crs,Grid:t.cols+" × "+t.rows,"Min / Max":t.min.toFixed(1)+" / "+t.max.toFixed(1)+" m","Pixel":t.pixel_size.map(x=>x.toFixed(1)).join(" × ")+" m","Coverage":t.coverage===null?"—":(t.coverage*100).toFixed(1)+"%"})){let div=document.createElement("div"),b=document.createElement("b");b.textContent=k+": ";div.append(b,document.createTextNode(v));$("meta").append(div)}reset();$("status").textContent=english?"Terrain ready":"Terreno pronto"}
async function load(url,options,isDemo){$("status").textContent=english?"Processing…":"Processando…";try{const response=await fetch(url,options);let t=await response.json();if(!response.ok)throw Error(typeof t.detail==="string"?t.detail:"Invalid data");setTerrain(t,isDemo)}catch(e){$("status").textContent=e.message}}
$("demo").onclick=()=>load("/api/demo",{},true);
$("upload").onsubmit=e=>{
 e.preventDefault();if(processing)return;const fd=new FormData(e.target);
 if($("engine").value==="server"&&!$("engine").hidden){load("/api/terrain",{method:"POST",body:fd},false);return}
 const dem=fd.get("dem"),texture=fd.get("texture");
 if(!dem?.size){$("status").textContent=english?"Choose a DEM":"Selecione um MDE";return}
 if(dem.size>104857600||texture?.size>104857600){$("status").textContent="Limite de 100 MB por arquivo";return}
 processing=true;$("process").disabled=true;$("demo").disabled=true;
 $("status").textContent=english?"Processing in browser…":"Processando no navegador…";
 const finish=()=>{processing=false;$("process").disabled=false;$("demo").disabled=false;if(worker){worker.terminate();worker=null}};
 try {
  worker=new Worker("/assets/import-worker.js");
  worker.onmessage=({data})=>{if(data.result)setTerrain(data.result,false);else $("status").textContent=data.error;finish()};
  worker.onerror=()=>{$("status").textContent=english?"Browser processing failed.":"Falha no processamento local.";finish()};
  worker.postMessage({dem,texture:texture?.size?texture:null,assumeExtent:fd.has("assume_extent"),method:fd.get("method"),size:Number(fd.get("size"))});
 }catch(err){$("status").textContent=err.message;finish()}
};
for(let id of ["palette","overlay","opacity","exag","tilt","azimuth","altitude","bg","shadow","ao","contrast"])$(id).addEventListener("input",()=>{$("exagValue").value=$("exag").value+"×";schedule()});
for(const [id,mode] of [["view3","3d"],["view2","2d"],["viewHill","hill"]])$(id).onclick=()=>{view=mode;for(const other of ["view3","view2","viewHill"])$(other).classList.toggle("selected",other===id);schedule()};
const presets={day:[315,50,45,25,100],gold:[270,18,80,45,120],soft:[315,65,15,20,75]};
$("preset").onchange=()=>{const values=presets[$("preset").value];if(values){["azimuth","altitude","shadow","ao","contrast"].forEach((id,i)=>$(id).value=values[i]);schedule()}};
for(const id of ["azimuth","altitude","shadow","ao","contrast"])$(id).addEventListener("input",()=>$("preset").value="custom");
$("reset").onclick=reset;
canvas.addEventListener("pointerdown",e=>{drag={x:e.clientX,y:e.clientY,move:view!=="3d"||e.shiftKey};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{if(!drag)return;if(drag.move){panX+=(e.clientX-drag.x)/canvas.clientWidth;panY+=(e.clientY-drag.y)/canvas.clientHeight}else{angle+=(e.clientX-drag.x)*.01;$("tilt").value=Math.min(85,Math.max(15,Number($("tilt").value)+(e.clientY-drag.y)*.20))}drag={...drag,x:e.clientX,y:e.clientY};schedule()});
for(let type of ["pointerup","pointercancel"])canvas.addEventListener(type,()=>{drag=null;schedule()});
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.35,Math.min(4,zoom*Math.exp(-e.deltaY*.001)));schedule()},{passive:false});
$("export").onclick=async()=>{if(!terrain)return;$("export").disabled=true;try{
 const out=document.createElement("canvas");[out.width,out.height]=outputDimensions(canvas.width,canvas.height,+$("exportSize").value,$("aspect").value);
 render(out);const blob=await new Promise(resolve=>out.toBlob(resolve,"image/png"));if(!blob)throw Error("Não foi possível criar o PNG.");
 const file=pngDpi(new Uint8Array(await blob.arrayBuffer()),+$("dpi").value),a=document.createElement("a");a.href=URL.createObjectURL(file);a.download="georender-map.png";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);$("status").textContent=english?"PNG exported":"PNG exportado";
 }catch(e){$("status").textContent=e.message}finally{$("export").disabled=false}};
const dictionary={hill:"Relief",preset:"Lighting preset",custom:"Custom",day:"Daylight",gold:"Low sun",soft:"Diffuse",shadow:"Terrain shadows",ao:"Valley occlusion",contrast:"Shading strength",exportOptions:"Composition and export",aspect:"PNG aspect ratio",screen:"Current screen",dpi:"Print density (DPI)",transparent:"Transparent PNG background",data:"Geographic data",dem:"DEM (one-band GeoTIFF)",texture:"Texture (optional)",extent:"Unreferenced image: matches the preview extent exactly",resample:"Texture resampling",nearest:"Nearest neighbour",resolution:"Mesh resolution",process:"Process terrain",hint:"Elevation in metres. Up to 100 MB and 25 million pixels per file. Browser CRS: SIRGAS 2000 / UTM south, WGS84 / UTM, WGS84 and Web Mercator.",privacy:"Files are processed in this browser; no geographic data is sent to the server.",engine:"Import engine",browser:"Browser (private)",server:"Local GDAL API (more CRSs)",reset:"Reset view",empty:"Your terrain starts here",empty2:"Import a DEM or load the synthetic demonstration.",navigation:"Drag to orbit · Shift+drag to pan · Scroll to zoom",style:"Appearance",palette:"Palette",overlay:"Show texture",opacity:"Texture opacity",terrain:"Terrain",exaggeration:"Vertical exaggeration",tilt:"Camera inclination",light:"Lighting",azimuth:"Azimuth",altitude:"Sun altitude",background:"Background",disclaimer:"Visual preview. Perspective imagery is not georeferenced."};
const originals=new Map([...document.querySelectorAll("[data-t]")].map(el=>[el,el.textContent]));
$("language").onclick=()=>{english=!english;document.documentElement.lang=english?"en":"pt-BR";for(const [el,pt] of originals)el.textContent=english?dictionary[el.dataset.t]:pt;$("demo").textContent=english?"Load demonstration":"Carregar demonstração";$("export").textContent=english?"Export PNG":"Exportar PNG";$("language").textContent=english?"PT":"EN"};
new ResizeObserver(resize).observe(canvas.parentElement);resize();

// Read-only hosted demo; local application retains import functionality.
fetch("/api/config").then(r=>r.json()).then(c=>{
 if(c.hosted_demo){load("/api/demo",{},true)}else{$("engineLabel").hidden=false;$("engine").hidden=false}
}).catch(()=>{});

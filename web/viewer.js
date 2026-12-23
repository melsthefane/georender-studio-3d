import {relief,outputDimensions,pngDpi} from "./relief.mjs";
import {derivatives,slopeClass,slopeColors,aspectColors,profile,profileCSV,contours,terrainOBJ} from "./gis.mjs";
import {drawVectors,vectorRaster} from "./vector.mjs";
import {mixColor,tintRelief} from "./design.mjs";
const $=id=>document.getElementById(id), canvas=$("scene"), ctx=canvas.getContext("2d");
const palettes={plasma:[[13,8,135],[126,3,168],[204,71,120],[248,149,64],[240,249,33]],magma:[[0,0,4],[81,18,124],[183,55,121],[252,137,97],[252,253,191]],cividis:[[0,32,76],[67,78,108],[124,123,120],[188,174,108],[255,234,70]],terrain:[[37,78,75],[87,139,87],[190,182,125],[146,112,83],[240,235,218]],viridis:[[68,1,84],[59,82,139],[33,145,140],[94,201,97],[253,231,37]],desert:[[69,54,60],[155,96,70],[216,150,85],[247,219,159]],gray:[[34,38,42],[240,240,240]],ocean:[[11,40,81],[22,103,149],[91,208,187],[228,248,230]],alpine:[[32,74,64],[104,145,104],[166,158,138],[227,231,235]],copper:[[54,48,55],[139,78,55],[211,143,91],[253,234,191]],forest:[[24,56,51],[51,103,78],[135,159,101],[212,208,155]],paper:[[88,101,82],[150,157,110],[207,181,133],[241,225,191]],pastel:[[92,145,164],[151,189,172],[213,201,164],[237,221,204]],night:[[15,27,44],[33,51,75],[68,84,107],[135,148,152]]};
let terrain=null,view="3d",angle=-.65,zoom=1,drag=null,queue=false,english=false,panX=0,panY=0,worker=null,processing=false,analysis=null,profilePoints=[],profileRows=null,profilePicking=false,contourCache=null,contourError="",vectorLayers=[],vectorBusy=false;
const rad=d=>d*Math.PI/180, lerp=(a,b,t)=>a+(b-a)*t;
function paletteColors(){return $("palette").value==="custom"?["lowColor","midColor","highColor"].map(id=>[$(id).value.slice(1,3),$(id).value.slice(3,5),$(id).value.slice(5,7)].map(v=>parseInt(v,16))):palettes[$("palette").value]}
function palette(t){const c=paletteColors().slice();if($("invertRamp")?.checked)c.reverse();const p=Math.max(0,Math.min(.999999,$("classRamp")?.checked?Math.round(t*5)/5:t))*(c.length-1),i=Math.floor(p);return c[i].map((v,j)=>lerp(v,c[i+1][j],p-i))}
function color(idx){let e=terrain.elevation[idx];let c=palette((e-terrain.min)/(terrain.max-terrain.min||1));if(terrain.texture && $("overlay").checked){let tex=terrain.texture[idx],a=tex[3]/255*Number($("opacity").value)/100;c=mixColor(c,tex,a,$("blend").value)}if(view==="3d")for(const layer of vectorLayers){if(!layer.visible)continue;const n=idx*4,p=layer.raster,a=p[n+3]/255*layer.opacity;c=c.map((v,j)=>lerp(v,p[n+j],a))}return c}
function paint(c,light=1){return "rgb("+c.map(v=>Math.max(0,Math.min(255,Math.round(v*light)))).join(",")+")"}
function resize(){const r=canvas.getBoundingClientRect();canvas.width=Math.max(1,Math.round(r.width*devicePixelRatio));canvas.height=Math.max(1,Math.round(r.height*devicePixelRatio));schedule()}
function schedule(){if(!queue){queue=true;requestAnimationFrame(()=>{queue=false;render()})}}
let shadingCache=null;
function getShading(){const params={azimuth:+$("azimuth").value,altitude:+$("altitude").value,exaggeration:+$("exag").value,shadow:+$("shadow").value/100,occlusion:+$("ao").value/100,strength:+$("contrast").value/100,multi:$("multiLight").checked};const key=JSON.stringify(params);if(shadingCache?.terrain===terrain&&shadingCache.key===key)return shadingCache.value;const value=relief(terrain,params);if(params.multi){const other=relief(terrain,{...params,azimuth:(params.azimuth+120)%360,shadow:0,occlusion:0}),third=relief(terrain,{...params,azimuth:(params.azimuth+240)%360,shadow:0,occlusion:0});for(let i=0;i<value.length;i++)value[i]=value[i]*.55+other[i]*.225+third[i]*.225;}shadingCache={terrain,key,value};return value}
function render(target=canvas){
 const ctx=target.getContext("2d"),W=target.width,H=target.height;
 ctx.clearRect(0,0,W,H);
 if((target!==canvas||$("previewLayout")?.checked)&&$("layout").checked&&terrain){
  const margin=Math.round(Math.min(W,H)*(+($("pageMargin")?.value||4.5)/100)),head=Math.round(H*.145),foot=Math.round(H*.13),innerW=W-2*margin,innerH=H-head-foot;
  ctx.fillStyle=$("paperColor")?.value||"#f5f3ed";ctx.fillRect(0,0,W,H);ctx.save();ctx.translate(margin,head);ctx.beginPath();ctx.rect(0,0,innerW,innerH);ctx.clip();renderScene(target,ctx,innerW,innerH);ctx.restore();
  ctx.fillStyle=$("textColor")?.value||"#20342f";ctx.font="bold "+Math.round(head*.36)+"px "+($("fontFamily")?.value||"system-ui");ctx.fillText($("mapTitle").value||"GeoRender — Mapa de relevo",margin,head*.49,innerW);
  ctx.font=Math.round(head*.17)+"px system-ui";ctx.fillText($("mapSubtitle").value||terrain.source.name,margin,head*.78,innerW);
  const product=$("product").value,legend=view!=="3d"&&$("hatch").checked?"Hachuras de relevo":view==="2d"&&product==="slope"?"Declividade (%)":view==="2d"&&product==="aspect"?"Orientação de vertentes":view==="3d"?"Vista 3D · exagero "+$("exag").value+"×":view==="hill"?"Relevo sombreado":"Mapa 2D";
  ctx.font="bold "+Math.round(foot*.16)+"px system-ui";ctx.fillText(legend+" · "+terrain.crs,margin,H-foot+foot*.23,innerW);
  if(view==="2d"&&product==="slope"&&!$("hatch").checked){const labels=["0–3","3–8","8–20","20–45","45–75","≥75"],sw=innerW/6;for(let i=0;i<6;i++){ctx.fillStyle=slopeColors[i];ctx.fillRect(margin+i*sw,H-foot+foot*.34,sw*.9,foot*.12);ctx.fillStyle=$("textColor")?.value||"#20342f";ctx.font=Math.round(foot*.13)+"px system-ui";ctx.fillText(labels[i],margin+i*sw,H-foot+foot*.62,sw*.9)}}
  else if(view==="2d"&&product==="aspect"&&!$("hatch").checked){const labels=["N","NE","E","SE","S","SW","W","NW"],sw=innerW/8;for(let i=0;i<8;i++){ctx.fillStyle=aspectColors[i];ctx.fillRect(margin+i*sw,H-foot+foot*.34,sw*.9,foot*.12);ctx.fillStyle=$("textColor")?.value||"#20342f";ctx.font=Math.round(foot*.13)+"px system-ui";ctx.fillText(labels[i],margin+i*sw,H-foot+foot*.62,sw*.9)}}
  else if(view!=="hill"&&!$("hatch").checked&&(!terrain.texture||!$("overlay").checked||+$("opacity").value===0)){
   const colors=paletteColors(),gradient=ctx.createLinearGradient(margin,0,margin+innerW*.55,0);colors.forEach((c,i)=>gradient.addColorStop(i/(colors.length-1),paint(c)));ctx.fillStyle=gradient;ctx.fillRect(margin,H-foot+foot*.34,innerW*.55,foot*.14);ctx.fillStyle=$("textColor")?.value||"#20342f";ctx.font=Math.round(foot*.13)+"px system-ui";ctx.fillText(terrain.min.toFixed(0)+" m",margin,H-foot+foot*.67);ctx.textAlign="right";ctx.fillText(terrain.max.toFixed(0)+" m",margin+innerW*.55,H-foot+foot*.67);ctx.textAlign="left";
  }else{ctx.fillStyle=$("textColor")?.value||"#20342f";ctx.font=Math.round(foot*.14)+"px system-ui";ctx.fillText("Elevação: "+terrain.min.toFixed(0)+"–"+terrain.max.toFixed(0)+" m · grade de prévia",margin,H-foot+foot*.56,innerW)}
  ctx.fillStyle="#52635a";ctx.font=Math.round(foot*.12)+"px system-ui";ctx.fillText($("mapCredit").value||"GeoRender Studio · dados da prévia; fonte não informada",margin,H-foot*.12,innerW);if($("pageBorder")?.checked){ctx.strokeStyle=$("textColor").value;ctx.lineWidth=Math.max(1,W/1000);ctx.strokeRect(margin*.5,margin*.5,W-margin,H-margin)}return;
 }
 renderScene(target,ctx,W,H);
}

let gpu=null,gpuFailed=false;
for(const name of ["plasma","magma","cividis"]){const o=document.createElement("option");o.value=name;o.textContent=name[0].toUpperCase()+name.slice(1);$("palette").append(o)}
const ramp=document.createElement("div");ramp.style.cssText="height:18px;border-radius:5px;margin:8px 0;border:1px solid #52635a";$("palette").after(ramp);
function refreshRamp(){ramp.style.background="linear-gradient(90deg,"+paletteColors().map(c=>"rgb("+c.join(",")+")").join(",")+")"}
for(const id of ["palette","lowColor","midColor","highColor","sceneStyle"])$(id).addEventListener("input",()=>requestAnimationFrame(refreshRamp));refreshRamp();
const cameraMode=document.createElement("select");cameraMode.innerHTML='<option value="ortho">Ortográfica</option><option value="perspective">Perspectiva</option>';cameraMode.setAttribute("aria-label","Projeção da câmera");$("tilt").after(cameraMode);cameraMode.onchange=schedule;
const materialMode=document.createElement("select");materialMode.innerHTML='<option value="map">Cartográfico</option><option value="clay">Argila branca</option><option value="stone">Pedra</option>';materialMode.setAttribute("aria-label","Material 3D");cameraMode.after(materialMode);materialMode.onchange=schedule;

const gpuControl=document.createElement("select");
gpuControl.setAttribute("aria-label","Motor 3D");
gpuControl.innerHTML='<option value="gpu">WebGL · 3D</option><option value="cpu">Canvas · compatibilidade</option>';
$("view3").parentElement.after(gpuControl);
gpuControl.onchange=()=>schedule();
import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js").then(T=>{
 try{const renderer=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true});renderer.setPixelRatio(1);gpu={T,renderer};renderer.domElement.addEventListener("webglcontextlost",()=>{gpuFailed=true;gpuControl.value="cpu";schedule()});schedule()}catch(e){gpuFailed=true;gpuControl.value="cpu";gpuControl.options[0].disabled=true}
}).catch(()=>{gpuFailed=true;gpuControl.value="cpu";gpuControl.options[0].disabled=true});
function drawGPU(ctx,W,H,target){
 if(!gpu||gpuFailed||gpuControl.value!=="gpu")return false;
 const {T,renderer}=gpu,{rows:h,cols:w,elevation:z,bounds:b}=terrain;
 let geom,mat,wallGeometry,wallMaterial;const disposable=[];
 try{
 const dx=b[2]-b[0],dy=b[3]-b[1],span=Math.max(dx,dy),ex=+$("exag").value,mid=(terrain.min+terrain.max)/2;
 const pos=[],colors=[],indices=[],shade=getShading(),c=new T.Color();
 for(let i=0;i<z.length;i++){pos.push(((i%w+.5)/w-.5)*dx/span,z[i]===null?0:(z[i]-mid)/span*ex,((Math.floor(i/w)+.5)/h-.5)*dy/span);const rgb=color(i);c.setRGB(...rgb.map(v=>Math.max(0,Math.min(1,v/255))),T.SRGBColorSpace);c.multiplyScalar(z[i]===null?1:Math.max(.15,shade[i]));colors.push(c.r,c.g,c.b)}
 const tri=(a,b,c)=>{if([a,b,c].every(i=>z[i]!==null))indices.push(a,b,c)};
 for(let r=0;r<h-1;r++)for(let k=0;k<w-1;k++){let a=r*w+k;tri(a,a+w,a+1);tri(a+1,a+w,a+w+1)}
 geom=new T.BufferGeometry();geom.setAttribute("position",new T.Float32BufferAttribute(pos,3));geom.setAttribute("color",new T.Float32BufferAttribute(colors,3));geom.setIndex(indices);geom.computeVertexNormals();
 mat=materialMode.value==="map"?new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}):new T.MeshStandardMaterial({color:materialMode.value==="clay"?0xe9e4db:materialMode.value==="stone"?0x92948e:($("materialColor")?.value||"#e9e4db"),roughness:+($("roughness3d")?.value||90)/100,metalness:+($("metal3d")?.value||0)/100,side:T.DoubleSide});const scene=new T.Scene();if(+$("fogAmount")?.value>0)scene.fog=new T.FogExp2($("bg").value,+$("fogAmount").value/100);const surface=new T.Mesh(geom,mat);scene.add(surface);if($("explodeLayers")?.checked){const gap=+$("layerGap").value/100;const copy=geom.clone();const m=new T.MeshStandardMaterial({color:0xb9aa88,side:T.DoubleSide,roughness:1});const layer=new T.Mesh(copy,m);layer.position.y=-gap;scene.add(layer);disposable.push(copy,m);const base=new T.Mesh(new T.BoxGeometry(dx/span,.025,dy/span),new T.MeshStandardMaterial({color:0x526d61}));base.position.y=(terrain.min-mid)/span*ex-gap-.06;scene.add(base);disposable.push(base.geometry,base.material)}if($("waterEnabled")?.checked){const g=new T.PlaneGeometry(dx/span,dy/span),m=new T.MeshPhysicalMaterial({color:$("waterColor").value,transparent:true,opacity:+$("waterOpacity").value/100,roughness:.18,metalness:.15,side:T.DoubleSide,depthWrite:false});const water=new T.Mesh(g,m);water.rotation.x=-Math.PI/2;water.position.y=(terrain.min+(terrain.max-terrain.min)*+$("waterLevel").value/100-mid)/span*ex;scene.add(water);disposable.push(g,m)}

 if($("block").checked){const wall=[],floor=(terrain.min-mid)/span*ex-.045;function edge(a,b){if(z[a]===null||z[b]===null)return;const p=pos.slice(a*3,a*3+3),q=pos.slice(b*3,b*3+3),u=[p[0],floor,p[2]],v=[q[0],floor,q[2]];wall.push(...p,...q,...u,...q,...v,...u)}for(let i=0;i<w-1;i++){edge(i,i+1);edge((h-1)*w+i,(h-1)*w+i+1)}for(let i=0;i<h-1;i++){edge(i*w,(i+1)*w);edge(i*w+w-1,(i+1)*w+w-1)}wallGeometry=new T.BufferGeometry();wallGeometry.setAttribute("position",new T.Float32BufferAttribute(wall,3));wallGeometry.computeVertexNormals();wallMaterial=new T.MeshStandardMaterial({color:0x786b59,side:T.DoubleSide});scene.add(new T.Mesh(wallGeometry,wallMaterial));}
 scene.add(new T.HemisphereLight(0xffffff,0x777064,+($("ambient3d")?.value||150)/100));const sun=new T.DirectionalLight(0xffffff,+($("sun3d")?.value||200)/100);const az=rad(+$("azimuth").value),alt=rad(+$("altitude").value);sun.position.set(Math.sin(az)*Math.cos(alt),Math.sin(alt),-Math.cos(az)*Math.cos(alt));scene.add(sun);renderer.shadowMap.enabled=!!$("dynamicShadow")?.checked;renderer.shadowMap.type=T.PCFSoftShadowMap;sun.castShadow=renderer.shadowMap.enabled;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-1.5,right:1.5,top:1.5,bottom:-1.5,near:.01,far:10});sun.shadow.bias=-.0005;surface.castShadow=true;surface.receiveShadow=true;
 const aspect=W/H,half=Math.max(1,(terrain.max-terrain.min)/span*ex+.65)/(.74*zoom)*Math.max(1,1/aspect)/2;
 const cam=cameraMode.value==="perspective"?new T.PerspectiveCamera(2*Math.atan(half/4)*180/Math.PI,aspect,.01,100):new T.OrthographicCamera(-half*aspect,half*aspect,half,-half,.01,100);
 const tilt=rad(+$("tilt").value);cam.position.set(4*Math.sin(angle)*Math.cos(tilt),4*Math.sin(tilt),4*Math.cos(angle)*Math.cos(tilt));cam.lookAt(0,0,0);
 const max=renderer.capabilities.maxTextureSize,ratio=Math.min(1,max/W,max/H,Math.sqrt(16000000/(W*H)));renderer.setSize(Math.max(1,Math.floor(W*ratio)),Math.max(1,Math.floor(H*ratio)),false);
 renderer.setClearColor($("bg").value,target===canvas||!$("transparent").checked?1:0);renderer.render(scene,cam);ctx.drawImage(renderer.domElement,panX*W,panY*H,W,H);return true;
 }catch(e){gpuFailed=true;gpuControl.value="cpu";$("status").textContent="WebGL indisponível; usando Canvas.";return false}finally{geom?.dispose();mat?.dispose();wallGeometry?.dispose();wallMaterial?.dispose();for(const d of disposable)d.dispose()}
}

function renderScene(target,ctx,W,H){
 ctx.clearRect(0,0,W,H);if(target===canvas||!$("transparent").checked){ctx.fillStyle=$("bg").value;ctx.fillRect(0,0,W,H);}
 if(!terrain)return;
 const {rows:h,cols:w,elevation:z,bounds:b}=terrain; const dx=b[2]-b[0],dy=b[3]-b[1],span=Math.max(dx,dy),ex=Number($("exag").value);
 const shading=view==="2d"&&!$("hatch").checked&&!$("tinted").checked?null:getShading();
 if(view!=="3d"){
   const s=Math.min(W/dx,H/dy)*.90*zoom,ww=dx*s,hh=dy*s,ox=(W-ww)/2+panX*W,oy=(H-hh)/2+panY*H;
   const px=(x)=>ox+(x-b[0])*s,py=(y)=>oy+(b[3]-y)*s,product=$("product").value;
   if($("hatch").checked){
    // One ink, two directional line patterns, no tonal color ramps.
    ctx.save();ctx.fillStyle=$("ink").value;const pitch=Math.max(4,Math.min(W,H)/160);ctx.strokeStyle=$("ink").value;ctx.lineWidth=pitch*.16;
    for(const [threshold,direction] of [[.96,1],[.69,-1]]){
     ctx.save();ctx.beginPath();for(let r=0;r<h;r++)for(let c=0;c<w;c++){let i=r*w+c;if(z[i]!==null&&shading[i]<threshold)ctx.rect(ox+c*ww/w,oy+r*hh/h,ww/w+.25,hh/h+.25)}
     ctx.clip();ctx.beginPath();for(let k=-H;k<W+H;k+=pitch){ctx.moveTo(k,0);ctx.lineTo(k+direction*H,H)}ctx.stroke();ctx.restore();
    }ctx.restore();
   }else for(let r=0;r<h;r++)for(let c=0;c<w;c++){let i=r*w+c;if(z[i]===null)continue;let fill=view==="hill"?paint([188,188,188],shading[i]):$("tinted").checked?paint(tintRelief(color(i),shading[i])):paint(color(i));
    if(view==="2d"&&product==="slope")fill=slopeColors[slopeClass(analysis.slope[i])]||null;
    if(view==="2d"&&product==="aspect")fill=analysis.aspect[i]===null?null:aspectColors[Math.round(analysis.aspect[i]/45)%8];
    if(fill){ctx.fillStyle=fill;ctx.fillRect(ox+c*ww/w,oy+r*hh/h,ww/w+.5,hh/h+.5)}
   }
   if($("contours").checked){const interval=+$("interval").value;if(contourCache?.interval!==interval||contourCache?.terrain!==terrain){try{contourCache={interval,terrain,lines:contours(terrain,interval)};contourError=""}catch(e){contourCache={interval,terrain,lines:[]};contourError=e.message;$("status").textContent=e.message}}
    ctx.strokeStyle=$("hatch").checked?$("ink").value:"#34423a";ctx.lineWidth=Math.max(.6,Math.min(W,H)/800);ctx.globalAlpha=.8;ctx.beginPath();for(const line of contourCache.lines){ctx.moveTo(px(line.a[0]),py(line.a[1]));ctx.lineTo(px(line.b[0]),py(line.b[1]))}ctx.stroke();ctx.globalAlpha=1;
   }
   if(vectorLayers.length){ctx.save();ctx.beginPath();ctx.rect(ox,oy,ww,hh);ctx.clip();for(const layer of vectorLayers){if(!layer.visible)continue;ctx.globalAlpha=layer.opacity;drawVectors(ctx,layer.geometries,([x,y])=>[px(x),py(y)],{ink:layer.ink,width:Math.max(1,Math.min(W,H)/400),point:Math.max(2,Math.min(W,H)/200),fill:.28,glow:$("glow").checked})}ctx.restore()}
   if(profilePoints.length){ctx.strokeStyle="#e65535";ctx.fillStyle="#e65535";ctx.lineWidth=2;ctx.beginPath();profilePoints.forEach(([x,y],i)=>i?ctx.lineTo(px(x),py(y)):ctx.moveTo(px(x),py(y)));ctx.stroke();for(const [x,y] of profilePoints){ctx.beginPath();ctx.arc(px(x),py(y),4,0,Math.PI*2);ctx.fill()}}
   // North-up grid with a metric scale bar; no perspective scale is implied.
   let raw=100/s,pow=10**Math.floor(Math.log10(raw)),dist=[1,2,5,10].map(x=>x*pow).reduce((a,b)=>Math.abs(a-raw)<Math.abs(b-raw)?a:b),barPx=dist*s;
   ctx.save();ctx.fillStyle="rgba(16,28,36,.85)";ctx.fillRect(16,H-65,Math.max(150,barPx+24),48);ctx.strokeStyle="#e5edf0";ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(28,H-32);ctx.lineTo(28+barPx,H-32);ctx.moveTo(28,H-38);ctx.lineTo(28,H-26);ctx.moveTo(28+barPx,H-38);ctx.lineTo(28+barPx,H-26);ctx.stroke();ctx.fillStyle="#e5edf0";ctx.font="12px system-ui";ctx.fillText(dist>=1000?(dist/1000)+" km":dist+" m",28,H-43);ctx.fillText("↑ N",W-42,28);ctx.restore();
   return;
 }
 if(drawGPU(ctx,W,H,target))return;
 const tilt=rad(Number($("tilt").value)),cos=Math.cos(angle),sin=Math.sin(angle),scale=Math.min(W,H)*.74*zoom/Math.max(1,(terrain.max-terrain.min)/span*ex+.65),cp=Math.cos(tilt),sp=Math.sin(tilt);
 
 const points=z.map((e,i)=>{if(e===null)return null;let x=((i%w+.5)/w-.5)*dx/span,y=((Math.floor(i/w)+.5)/h-.5)*dy/span,v=(e-(terrain.min+terrain.max)/2)/span*ex;let xr=x*cos-y*sin,yr=x*sin+y*cos;return [W/2+xr*scale+panX*W,H/2+(yr*sp-v*cp)*scale+panY*H,yr*cp+v*sp,x,y,v]});
 const faces=[];
 function face(a,b,c){let p=points[a],q=points[b],r=points[c];if(!p||!q||!r)return;let lum=(shading[a]+shading[b]+shading[c])/3;faces.push({p,q,r,depth:(p[2]+q[2]+r[2])/3,c:paint(color(a),lum)})}
 const step=drag?2:1;
 for(let r=0;r<h-1;r+=step)for(let c=0;c<w-1;c+=step){let rr=Math.min(r+step,h-1),cc=Math.min(c+step,w-1),a=r*w+c,b=r*w+cc,d=rr*w+c,e=rr*w+cc;face(a,b,d);face(b,e,d)}
 if($("block").checked){
  const floor=(terrain.min-(terrain.min+terrain.max)/2)/span*ex-.045;
  function down(p){let delta=p[5]-floor;return [p[0],p[1]+delta*cp*scale,p[2]-delta*sp,p[3],p[4],floor]}
  function wall(a,b){const p=points[a],q=points[b];if(!p||!q)return;const u=down(p),v=down(q);for(const [x,y,z] of [[p,q,u],[q,v,u]])faces.push({p:x,q:y,r:z,depth:(x[2]+y[2]+z[2])/3,c:"#665c50"})}
  for(let c=0;c<w-1;c++){wall(c,c+1);wall((h-1)*w+c,(h-1)*w+c+1)}
  for(let r=0;r<h-1;r++){wall(r*w,(r+1)*w);wall(r*w+w-1,(r+1)*w+w-1)}
 }
 faces.sort((a,b)=>a.depth-b.depth);
 for(const f of faces){ctx.beginPath();ctx.moveTo(f.p[0],f.p[1]);ctx.lineTo(f.q[0],f.q[1]);ctx.lineTo(f.r[0],f.r[1]);ctx.closePath();ctx.fillStyle=f.c;ctx.fill();ctx.strokeStyle=f.c;ctx.lineWidth=.55;ctx.stroke()}
}
function reset(){angle=-.65;zoom=1;panX=0;panY=0;$("tilt").value=45;schedule()}
function setTerrain(t,isDemo){terrain=t;closeContext();vectorLayers=[];refreshLayers();$("vectorFile").disabled=vectorBusy;analysis=derivatives(t);profilePoints=[];profileRows=null;profilePicking=false;$("profile").classList.remove("active");$("profileResult").hidden=true;$("profile").disabled=false;$("obj").disabled=false;$("empty").style.display="none";$("export").disabled=false;$("sceneName").textContent=isDemo?(english?"Synthetic demo":"Demonstração sintética"):t.source.name; $("meta").replaceChildren(); for(const [k,v] of Object.entries({CRS:t.crs,Grid:t.cols+" × "+t.rows,"Min / Max":t.min.toFixed(1)+" / "+t.max.toFixed(1)+" m","Pixel":t.pixel_size.map(x=>x.toFixed(1)).join(" × ")+" m","Coverage":t.coverage===null?"—":(t.coverage*100).toFixed(1)+"%"})){let div=document.createElement("div"),b=document.createElement("b");b.textContent=k+": ";div.append(b,document.createTextNode(v));$("meta").append(div)}reset();$("status").textContent=english?"Terrain ready":"Terreno pronto"}
async function load(url,options,isDemo){if(processing)return;processing=true;$("process").disabled=true;$("demo").disabled=true;$("status").textContent=english?"Processing…":"Processando…";try{const response=await fetch(url,options);let t=await response.json();if(!response.ok)throw Error(typeof t.detail==="string"?t.detail:"Dados inválidos");setTerrain(t,isDemo)}catch(e){$("status").textContent=e.message}finally{processing=false;$("process").disabled=false;$("demo").disabled=false}}
$("demo").onclick=()=>load("/api/demo",{},true);
$("upload").onsubmit=e=>{
 e.preventDefault();if(processing)return;const fd=new FormData(e.target);
 if($("engine").value==="server"&&!$("engine").hidden){if(fd.get("world")?.size){$("status").textContent="World file disponível no motor Navegador; selecione-o.";return}load("/api/terrain",{method:"POST",body:fd},false);return}
 const dem=fd.get("dem"),texture=fd.get("texture"),world=fd.get("world"),epsg=String(fd.get("textureCRS")||"").trim().replace(/^EPSG:/i,"");
 if(world?.size&&(!texture?.size||!/^\d{4,6}$/.test(epsg))){$("status").textContent="Selecione a textura e informe o EPSG do world file.";return}
 if(!dem?.size){$("status").textContent=english?"Choose a DEM":"Selecione um MDE";return}
 if(dem.size>104857600||texture?.size>104857600){$("status").textContent="Limite de 100 MB por arquivo";return}
 processing=true;$("process").disabled=true;$("demo").disabled=true;
 $("status").textContent=english?"Processing in browser…":"Processando no navegador…";
 const finish=()=>{processing=false;$("process").disabled=false;$("demo").disabled=false;if(worker){worker.terminate();worker=null}};
 try {
  worker=new Worker("/assets/import-worker.js");
  worker.onmessage=({data})=>{try{if(data.result)setTerrain(data.result,false);else $("status").textContent=data.error||"Resposta inválida do motor de importação."}catch(e){$("status").textContent=e.message}finally{finish()}};
  worker.onerror=()=>{$("status").textContent=english?"Browser processing failed.":"Falha no processamento local.";finish()};
  worker.postMessage({dem,texture:texture?.size?texture:null,world:world?.size?world:null,textureCRS:"EPSG:"+epsg,assumeExtent:fd.has("assume_extent"),method:fd.get("method"),size:Number(fd.get("size"))});
 }catch(err){$("status").textContent=err.message;finish()}
};
const vectorInks=["#e86d46","#39a8d2","#f4cf58","#a88cde","#23ab8a"];
function refreshLayers(){
 const host=$("vectorLayers");host.replaceChildren();
 for(const [i,layer] of vectorLayers.entries()){
  const row=document.createElement("div");row.className="vectorLayer";const heading=document.createElement("div");heading.className="vectorHeading";
  const visible=document.createElement("input");visible.type="checkbox";visible.checked=layer.visible;visible.setAttribute("aria-label","Visibilidade");visible.onchange=()=>{layer.visible=visible.checked;schedule()};
  const name=document.createElement("span");name.textContent=layer.name+" ("+layer.features+")";const remove=document.createElement("button");remove.textContent="×";remove.setAttribute("aria-label","Remover camada");remove.onclick=()=>{vectorLayers.splice(i,1);refreshLayers();schedule()};heading.append(visible,name,remove);
  const controls=document.createElement("div");controls.className="vectorControls";const ink=document.createElement("input");ink.type="color";ink.value=layer.ink;ink.setAttribute("aria-label","Cor da camada");ink.oninput=()=>{layer.ink=ink.value;layer.raster=vectorRaster(layer,terrain,document.createElement("canvas"));schedule()};
  const opacity=document.createElement("input");opacity.type="range";opacity.min=0;opacity.max=100;opacity.value=layer.opacity*100;opacity.setAttribute("aria-label","Opacidade da camada");opacity.oninput=()=>{layer.opacity=+opacity.value/100;schedule()};
  controls.append(ink,opacity);row.append(heading,controls);host.append(row);
 }
}
function vectorImport(file,crs){return new Promise((resolve,reject)=>{
 const w=new Worker("/assets/import-worker.js");w.onmessage=({data})=>{w.terminate();if(data.error)reject(Error(data.error));else resolve(data.result)};w.onerror=()=>{w.terminate();reject(Error("Falha ao importar GeoJSON."))};w.postMessage({action:"vector",file,crs});
})}
$("vectorFile").onchange=async()=>{
 if(!terrain||vectorBusy)return;const current=terrain,files=[...$("vectorFile").files];$("vectorFile").value="";
 if(files.length+vectorLayers.length>5){$("status").textContent="Limite de 5 camadas vetoriais.";return}
 vectorBusy=true;$("vectorFile").disabled=true;let count=0,errors=[];
 try{for(const file of files){try{const data=await vectorImport(file,current.crs);if(terrain!==current)break;
  const a=data.bounds,b=current.bounds;if(a[2]<b[0]||a[0]>b[2]||a[3]<b[1]||a[1]>b[3])throw Error("Extensão da camada não intersecta o terreno.");
  const layer={...data,name:file.name,ink:vectorInks[vectorLayers.length],opacity:.85,visible:true};layer.raster=vectorRaster(layer,terrain,document.createElement("canvas"));vectorLayers.push(layer);count++;
 }catch(err){errors.push(file.name+": "+err.message)}}}
 finally{vectorBusy=false;$("vectorFile").disabled=!terrain;refreshLayers();schedule();$("status").textContent=errors.length?errors.join(" · "):count+" camada(s) importada(s).";}
};
for(let id of ["palette","overlay","opacity","exag","tilt","azimuth","altitude","bg","shadow","ao","contrast","hatch","ink","block","contours","interval","blend","tinted","glow","multiLight","lowColor","midColor","highColor"])$(id).addEventListener("input",()=>{$("exagValue").value=$("exag").value+"×";schedule()});
function updateLegend(){
 const el=$("analysisLegend"),product=$("product").value;el.replaceChildren();el.hidden=view!=="2d"||product==="height"||$("hatch").checked;
 if(el.hidden)return;
 const colors=product==="slope"?slopeColors:aspectColors,labels=product==="slope"?["0–3%","3–8%","8–20%","20–45%","45–75%","≥75%"]:["N","NE","E","SE","S","SW","W","NW"];
 colors.forEach((color,i)=>{const row=document.createElement("div"),sw=document.createElement("span");sw.className="swatch";sw.style.background=color;row.append(sw,document.createTextNode(labels[i]));el.append(row)});
}
function setView(mode){view=mode;for(const [id,v] of [["view3","3d"],["view2","2d"],["viewHill","hill"]])$(id).classList.toggle("selected",mode===v);if(mode==="3d"){profilePicking=false;$("profile").classList.remove("active")}updateLegend();schedule()}
for(const [id,mode] of [["view3","3d"],["view2","2d"],["viewHill","hill"]])$(id).onclick=()=>setView(mode);
$("product").onchange=()=>{$("hatch").checked=false;setView("2d")};
$("hatch").onchange=()=>{if($("hatch").checked)setView("hill");updateLegend();schedule()};
$("sceneStyle").onchange=()=>{
 const mode=$("sceneStyle").value;if(mode==="custom")return;
 const styles={atlas:["terrain","2d",1,315,45,35,25,100,"#e7e5db",false,false,false],golden:["copper","3d",3,270,18,80,45,120,"#17252b",false,false,false],mono:["gray","hill",3,315,30,65,40,120,"#f5f1e5",true,false,false],block:["terrain","3d",3,315,45,55,35,100,"#17252b",false,true,false],geology:["terrain","3d",2,315,50,30,25,85,"#17252b",false,false,true],paper:["paper","2d",2,315,38,40,35,115,"#e8d7ae",false,false,false],pastel:["pastel","2d",1,315,55,25,25,85,"#e8eee7",false,false,false],night:["night","2d",2,315,35,55,35,110,"#0b1626",false,false,false]};
 const [pal,v,ex,az,alt,sh,ao,con,bg,hatch,block,overlay]=styles[mode];
 for(const [id,value] of Object.entries({palette:pal,exag:ex,azimuth:az,altitude:alt,shadow:sh,ao,contrast:con,bg,product:"height",preset:"custom"}))$(id).value=value;
 for(const [id,value] of Object.entries({hatch,block,overlay}))$(id).checked=value;
 $("tinted").checked=["paper","pastel","night"].includes(mode);$("multiLight").checked=["pastel","paper"].includes(mode);$("glow").checked=mode==="night";$("blend").value=mode==="paper"?"multiply":"normal";$("exagValue").value=ex+"×";setView(v);
};
let contextFootprint=null,contextSeq=0;
function closeContext(){contextSeq++;$("contextPanel").hidden=true;const frame=$("contextFrame");if(frame.getAttribute?.("src"))frame.removeAttribute("src");contextFootprint=null}
function messageContext(){const frame=$("contextFrame");if(frame.contentWindow)frame.contentWindow.postMessage({type:"georender-context",style:$("contextStyle").value,footprint:contextFootprint},"*")}
$("contextOpen").onclick=async()=>{
 const seq=++contextSeq,selected=terrain;contextFootprint=null;
 if(selected){try{contextFootprint=await new Promise((resolve,reject)=>{const w=new Worker("/assets/import-worker.js");w.onmessage=({data})=>{w.terminate();data.error?reject(Error(data.error)):resolve(data.result)};w.onerror=()=>{w.terminate();reject(Error("Falha ao localizar terreno."))};w.postMessage({action:"footprint",bounds:selected.bounds,crs:selected.crs})})}catch(e){$("status").textContent=e.message;return}}
 if(seq!==contextSeq||selected!==terrain)return;
 $("contextPanel").hidden=false;
 const f=$("contextFrame");f.onload=()=>{if(seq===contextSeq)messageContext()};f.src="/assets/context.html";
};
$("contextClose").onclick=closeContext;$("contextStyle").onchange=messageContext;
function downloadText(name,content,mime="text/plain"){const a=document.createElement("a");a.href=URL.createObjectURL(new Blob([content],{type:mime}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
$("obj").onclick=()=>{if(terrain)downloadText("georender-mesh.obj",terrainOBJ(terrain,+$("exag").value))};
$("profile").onclick=()=>{if(!terrain)return;setView("2d");profilePoints=[];profileRows=null;profilePicking=true;$("profile").classList.add("active");$("profileResult").hidden=true;$("status").textContent="Clique nos dois extremos do perfil no mapa.";schedule()};
$("clearProfile").onclick=()=>{profilePoints=[];profileRows=null;profilePicking=false;$("profileResult").hidden=true;$("profile").classList.remove("active");schedule()};
$("profileCSV").onclick=()=>{if(profileRows)downloadText("georender-profile.csv",profileCSV(terrain,profileRows),"text/csv")};
function drawProfile(){
 const cc=$("profileChart"),c=cc.getContext("2d"),w=cc.width,h=cc.height; c.clearRect(0,0,w,h);
 const valid=profileRows.map(p=>p.z).filter(v=>v!==null);if(!valid.length){$("profileStats").textContent="Sem elevações válidas.";return}
 const lo=Math.min(...valid),hi=Math.max(...valid),len=profileRows.at(-1).distance;let started=false;c.strokeStyle="#83c4a2";c.lineWidth=2;c.beginPath();for(const p of profileRows){if(p.z===null){started=false;continue}const x=8+(w-16)*p.distance/(len||1),y=h-10-(h-20)*(p.z-lo)/(hi-lo||1);if(started)c.lineTo(x,y);else c.moveTo(x,y);started=true}c.stroke();$("profileStats").textContent=len.toFixed(0)+" m · "+lo.toFixed(1)+"–"+hi.toFixed(1)+" m · "+terrain.crs+" · "+valid.length+"/"+profileRows.length+" pontos válidos";
}
function pickProfile(e){const rect=canvas.getBoundingClientRect(),W=canvas.width,H=canvas.height,b=terrain.bounds,dx=b[2]-b[0],dy=b[3]-b[1],s=Math.min(W/dx,H/dy)*.90*zoom,ox=(W-dx*s)/2+panX*W,oy=(H-dy*s)/2+panY*H;
 const x=b[0]+((e.clientX-rect.left)*W/rect.width-ox)/s,y=b[3]-((e.clientY-rect.top)*H/rect.height-oy)/s;
 if(x<b[0]||x>b[2]||y<b[1]||y>b[3]){$("status").textContent="Clique dentro da extensão do terreno.";return}
 profilePoints.push([x,y]);if(profilePoints.length===2){try{profileRows=profile(terrain,...profilePoints);profilePicking=false;$("profile").classList.remove("active");$("profileResult").hidden=false;drawProfile();$("status").textContent="Perfil concluído (grade de prévia)."}catch(err){profilePoints=[];$("status").textContent=err.message}}schedule();
}
const presets={day:[315,50,45,25,100],gold:[270,18,80,45,120],soft:[315,65,15,20,75]};
$("preset").onchange=()=>{const values=presets[$("preset").value];if(values){["azimuth","altitude","shadow","ao","contrast"].forEach((id,i)=>$(id).value=values[i]);schedule()}};
for(const id of ["azimuth","altitude","shadow","ao","contrast"])$(id).addEventListener("input",()=>$("preset").value="custom");
$("reset").onclick=reset;
canvas.addEventListener("pointerdown",e=>{if(profilePicking){pickProfile(e);return}drag={x:e.clientX,y:e.clientY,move:view!=="3d"||e.shiftKey};canvas.setPointerCapture(e.pointerId)});
canvas.addEventListener("pointermove",e=>{if(!drag)return;if(drag.move){panX+=(e.clientX-drag.x)/canvas.clientWidth;panY+=(e.clientY-drag.y)/canvas.clientHeight}else{angle+=(e.clientX-drag.x)*.01;$("tilt").value=Math.min(85,Math.max(15,Number($("tilt").value)+(e.clientY-drag.y)*.20))}drag={...drag,x:e.clientX,y:e.clientY};schedule()});
for(let type of ["pointerup","pointercancel"])canvas.addEventListener(type,()=>{drag=null;schedule()});
canvas.addEventListener("wheel",e=>{e.preventDefault();zoom=Math.max(.35,Math.min(4,zoom*Math.exp(-e.deltaY*.001)));schedule()},{passive:false});
$("export").onclick=async()=>{if(!terrain)return;$("export").disabled=true;try{
 const out=document.createElement("canvas");[out.width,out.height]=outputDimensions(canvas.width,canvas.height,+$("exportSize").value,$("aspect").value);
 if($("layout").checked&&$("transparent").checked)throw Error("Desative a transparência para exportar uma prancha.");render(out);const blob=await new Promise(resolve=>out.toBlob(resolve,"image/png"));if(!blob)throw Error("Não foi possível criar o PNG.");
 const file=pngDpi(new Uint8Array(await blob.arrayBuffer()),+$("dpi").value),a=document.createElement("a");a.href=URL.createObjectURL(file);a.download="georender-map.png";a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000);$("status").textContent=english?"PNG exported":"PNG exportado";
 }catch(e){$("status").textContent=e.message}finally{$("export").disabled=false}};
const dictionary={hill:"Relief",preset:"Lighting preset",custom:"Custom",day:"Daylight",gold:"Low sun",soft:"Diffuse",shadow:"Terrain shadows",ao:"Valley occlusion",contrast:"Shading strength",exportOptions:"Composition and export",aspect:"PNG aspect ratio",screen:"Current screen",dpi:"Print density (DPI)",transparent:"Transparent PNG background",data:"Geographic data",dem:"DEM — GeoTIFF (.tif, .tiff; one band)",texture:"Texture (optional) — .tif, .tiff, .png, .jpg, .jpeg",extent:"Unreferenced image: matches the preview extent exactly",resample:"Texture resampling",nearest:"Nearest neighbour",resolution:"Mesh resolution",process:"Process terrain",hint:"Elevation in metres. Up to 100 MB and 25 million pixels per file. Browser CRS: SIRGAS 2000 / UTM south, WGS84 / UTM, WGS84 and Web Mercator.",privacy:"Files are processed locally. The optional online basemap queries the external provider for the displayed extent.",engine:"Import engine",browser:"Browser (private)",server:"Local GDAL API (more CRSs)",reset:"Reset view",empty:"Your terrain starts here",empty2:"Import a DEM or load the synthetic demonstration.",navigation:"Drag to orbit · Shift+drag to pan · Scroll to zoom",style:"Appearance",palette:"Palette",overlay:"Show texture",opacity:"Texture opacity",terrain:"Terrain",exaggeration:"Vertical exaggeration",tilt:"Camera inclination",light:"Lighting",azimuth:"Azimuth",altitude:"Sun altitude",background:"Background",disclaimer:"Visual preview. Perspective imagery is not georeferenced."};
const originals=new Map([...document.querySelectorAll("[data-t]")].map(el=>[el,el.textContent]));
$("language").onclick=()=>{english=!english;document.documentElement.lang=english?"en":"pt-BR";for(const [el,pt] of originals)el.textContent=english?dictionary[el.dataset.t]:pt;$("demo").textContent=english?"Load demonstration":"Carregar demonstração";$("export").textContent=english?"Export PNG":"Exportar PNG";$("language").textContent=english?"PT":"EN"};
new ResizeObserver(resize).observe(canvas.parentElement);resize();

// Read-only hosted demo; local application retains import functionality.
fetch("/api/config").then(r=>r.json()).then(c=>{
 if(c.hosted_demo){load("/api/demo",{},true)}else{$("engineLabel").hidden=false;$("engine").hidden=false}
}).catch(()=>{});

const composition=$("mapCredit");
const options=document.createElement("div");options.innerHTML='<label class="check"><input id="previewLayout" type="checkbox"> Prévia da prancha</label><label>Cor do papel <input id="paperColor" type="color" value="#f5f3ed"></label><label>Cor dos textos <input id="textColor" type="color" value="#20342f"></label><label>Tipografia do título</label><select id="fontFamily"><option>system-ui</option><option>Georgia</option><option>Arial</option><option>monospace</option></select><button id="paperPDF" class="full">Imprimir prancha / PDF</button>';composition.after(options);
for(const id of ["previewLayout","paperColor","textColor","fontFamily","layout","mapTitle","mapSubtitle","mapCredit"])$(id).addEventListener("input",schedule);
$("previewLayout").onchange=()=>{if($("previewLayout").checked)$("layout").checked=true;schedule()};
$("paperPDF").onclick=()=>{if(!terrain)return;const win=window.open("","_blank");if(!win){$("status").textContent="Permita pop-ups para imprimir.";return}try{const out=document.createElement("canvas");[out.width,out.height]=outputDimensions(canvas.width,canvas.height,4096,$("aspect").value);$("layout").checked=true;render(out);const img=win.document.createElement("img");img.style.cssText="width:100%;height:auto;display:block";img.onload=()=>win.print();win.document.body.style.margin="0";win.document.body.append(img);img.src=out.toDataURL("image/png")}catch(e){win.close();$("status").textContent=e.message}};
for(const side of document.querySelectorAll("aside")){const headings=[...side.querySelectorAll(":scope > h2")];for(const [i,h] of headings.entries()){const d=document.createElement("details"),summary=document.createElement("summary");d.open=i===0;h.before(d);summary.append(h);d.append(summary);let next=d.nextSibling;while(next&&!(next.nodeType===1&&next.tagName==="H2")){const after=next.nextSibling;d.append(next);next=after}}}
const controls=document.createElement("div");controls.className="workspaceControls";for(const [label,cls] of [["Dados","hideLeft"],["Propriedades","hideRight"],["Tema claro","lightTheme"]]){const b=document.createElement("button");b.textContent=label;b.onclick=()=>{document.body.classList.toggle(cls);b.setAttribute("aria-pressed",String(document.body.classList.contains(cls)))};controls.append(b)}document.querySelector("header").after(controls);
const css=document.createElement("style");css.textContent=".workspaceControls{display:flex;gap:8px;padding:6px 14px;background:var(--panel);border-bottom:1px solid var(--border)}main{height:calc(100vh - 112px);grid-template-columns:290px minmax(0,1fr) 300px}aside details{border-bottom:1px solid var(--border);padding:12px 0}aside summary{cursor:pointer;color:var(--accent)}aside summary h2{display:inline;margin:0;padding:0;border:0}aside details[open] summary{margin-bottom:12px}.toolbar select{width:auto;max-width:155px}.hideLeft main{grid-template-columns:0 minmax(0,1fr) 300px}.hideRight main{grid-template-columns:290px minmax(0,1fr) 0}.hideLeft.hideRight main{grid-template-columns:0 minmax(0,1fr) 0}.hideLeft .left,.hideRight .right{visibility:hidden;padding:0;overflow:hidden}.lightTheme{color-scheme:light;--panel:#edf1ef;--border:#bdc9c3;--text:#213b34;--muted:#52685e;--accent:#83c4a2;background:#e4eae6}.lightTheme header,.lightTheme button,.lightTheme input:not([type]),.lightTheme input[type=number],.lightTheme select,.lightTheme input[type=file]{background:#e3ebe6;color:#213b34}.lightTheme .right h2{color:#213b34}@media(max-width:900px){main{height:auto;grid-template-columns:230px minmax(0,1fr)}.right{display:block}.toolbar{flex-wrap:wrap;height:auto;padding:8px}}@media(max-width:600px){.workspaceControls{flex-wrap:wrap}.hideLeft .left,.hideRight .right{display:none}}";document.head.append(css);

const extra=document.createElement("div");extra.innerHTML='<label>Pesquisar paletas</label><input id="rampSearch" placeholder="Nome da paleta"><div id="rampGallery" class="rampGallery"></div><label class="check"><input id="invertRamp" type="checkbox"> Inverter rampa</label><label class="check"><input id="classRamp" type="checkbox"> Seis classes de elevação</label>';ramp.after(extra);
Object.assign(palettes,{terracotta:[[64,37,42],[134,83,68],[189,120,87],[223,167,126],[245,224,196]],diverging:[[33,102,172],[103,169,207],[247,247,247],[239,138,98],[178,24,43]],bathymetry:[[8,29,88],[34,94,168],[65,182,196],[161,218,180],[237,248,251]],ice:[[18,38,65],[63,112,149],[145,193,210],[245,251,255]]});
for(const name of ["terracotta","diverging","bathymetry","ice"]){const o=document.createElement("option");o.value=name;o.textContent=name;$("palette").append(o)}
function gallery(){const host=$("rampGallery");host.replaceChildren();for(const [name,colors] of Object.entries(palettes)){if(!name.includes($("rampSearch").value.toLowerCase()))continue;const b=document.createElement("button");b.textContent=name;const sw=document.createElement("span");sw.style.background="linear-gradient(90deg,"+colors.map(c=>"rgb("+c.join(",")+")").join(",")+")";b.prepend(sw);b.onclick=()=>{$("palette").value=name;$("overlay").checked=false;refreshRamp();schedule()};host.append(b)}}
$("rampSearch").oninput=gallery;gallery();
const fx=document.createElement("div");fx.innerHTML='<label>Neblina atmosférica (WebGL)</label><input id="fogAmount" type="range" min="0" max="30" value="0"><label class="check"><input id="dynamicShadow" type="checkbox"> Sombras dinâmicas (materiais físicos)</label>';materialMode.after(fx);
const page=document.createElement("div");page.innerHTML='<label>Formato de papel (proporção)</label><select id="paperFormat"><option value="">Livre</option><option>A0</option><option>A1</option><option>A2</option><option>A3</option><option>A4</option></select><label>Margem (%)</label><input id="pageMargin" type="range" min="2" max="9" step=".5" value="4.5"><label class="check"><input id="pageBorder" type="checkbox"> Moldura da prancha</label><button id="saveStyle" class="full">Salvar configurações JSON</button><label>Restaurar configurações — .json</label><input id="loadStyle" type="file" accept=".json">';options.after(page);
const ratio=document.createElement("option");ratio.value="297:210";ratio.textContent="ISO A · paisagem";$("aspect").append(ratio);
$("paperFormat").onchange=()=>{if($("paperFormat").value)$("aspect").value="297:210";schedule()};
for(const id of ["invertRamp","classRamp","fogAmount","dynamicShadow","pageMargin","pageBorder"])$(id).oninput=schedule;
const savedIds=["palette","overlay","opacity","exag","tilt","azimuth","altitude","bg","shadow","ao","contrast","block","blend","lowColor","midColor","highColor","layout","mapTitle","mapSubtitle","mapCredit","paperColor","textColor","fontFamily","aspect","dpi","invertRamp","classRamp","fogAmount","dynamicShadow","pageMargin","pageBorder","paperFormat"];
$("saveStyle").onclick=()=>downloadText("georender-style.json",JSON.stringify(Object.fromEntries(savedIds.map(id=>[id,$(id).type==="checkbox"?$(id).checked:$(id).value])),null,2),"application/json");
$("loadStyle").onchange=async()=>{try{const data=JSON.parse(await $("loadStyle").files[0].text());for(const id of savedIds){if(!Object.hasOwn(data,id))continue;const el=$(id);if(el.type==="checkbox")el.checked=data[id]===true;else if(typeof data[id]==="string"&&(el.tagName!=="SELECT"||[...el.options].some(o=>o.value===data[id])))el.value=data[id]}refreshRamp();schedule()}catch(e){$("status").textContent="Configuração inválida."}};
for(const d of document.querySelectorAll("aside details")){const b=document.createElement("button");b.textContent=d.querySelector("h2").textContent;b.onclick=()=>{const side=d.closest("aside");document.body.classList.remove(side.classList.contains("left")?"hideLeft":"hideRight");for(const other of side.querySelectorAll("details"))other.open=other===d;d.scrollIntoView({block:"nearest"})};controls.append(b)}
css.textContent+=".workspaceControls{flex-wrap:wrap}.rampGallery{display:grid;grid-template-columns:1fr 1fr;gap:5px;max-height:250px;overflow:auto}.rampGallery button{font-size:10px;padding:5px;text-align:left}.rampGallery span{display:block;height:13px;border-radius:3px;margin-bottom:4px}";

const importRamp=document.createElement("div");importRamp.innerHTML='<label>Importar rampa — .cpt (RGB), .xml (QGIS)</label><input id="externalRamp" type="file" accept=".cpt,.xml"><label>Estilos adicionais</label><div id="styleGallery" class="rampGallery"></div>';extra.after(importRamp);
$("externalRamp").onchange=async()=>{try{const f=$("externalRamp").files[0];if(!f)return;const raw=await f.text();let colors=[];if(f.name.toLowerCase().endsWith(".cpt")){if(/COLOR_MODEL\s*=\s*(HSV|CMYK)/i.test(raw))throw Error("Somente CPT RGB");for(const line of raw.split(/\r?\n/)){const a=line.trim().split(/\s+/).map(Number);if(a.length>=8&&a.slice(0,8).every(Number.isFinite)){if(!colors.length)colors.push(a.slice(1,4));colors.push(a.slice(5,8))}}}else{const doc=new DOMParser().parseFromString(raw,"application/xml");const node=doc.querySelector("colorramp");if(!node)throw Error("Rampa XML não encontrada");const get=k=>node.querySelector('prop[k="'+k+'"],Option[name="'+k+'"]')?.getAttribute("v")||node.querySelector('Option[name="'+k+'"]')?.getAttribute("value");const parse=v=>v?.split(",").slice(0,3).map(Number);colors=[parse(get("color1")),...(get("stops")||"").split(":").filter(Boolean).map(x=>parse(x.split(";")[1])),parse(get("color2"))]}if(colors.length<2||colors.some(c=>!c||c.length!==3||c.some(v=>!Number.isFinite(v)||v<0||v>255)))throw Error("Formato de rampa não suportado");const key="import-"+Date.now();palettes[key]=colors;const o=document.createElement("option");o.value=key;o.textContent=f.name;$("palette").append(o);$("palette").value=key;$("overlay").checked=false;refreshRamp();gallery();schedule()}catch(e){$("status").textContent=e.message}};
for(const [name,pal,mode,ex,az,alt] of [["Relevo alpino","alpine","hill",2,315,40],["Relevo vermelho artístico","terracotta","2d",2,315,35],["Batimetria","bathymetry","3d",2,315,45],["Atlas de gelo","ice","3d",2,315,45]]){const b=document.createElement("button");b.textContent=name;const sw=document.createElement("span");sw.style.background="linear-gradient(135deg,"+palettes[pal].map(c=>"rgb("+c.join(",")+")").join(",")+")";b.prepend(sw);b.onclick=()=>{$("palette").value=pal;$("overlay").checked=false;$("tinted").checked=true;$("hatch").checked=false;$("exag").value=ex;$("azimuth").value=az;$("altitude").value=alt;refreshRamp();setView(mode==="hill"?"2d":mode)};$("styleGallery").append(b)}
const editorButton=document.createElement("button");editorButton.textContent="Editor livre de prancha";editorButton.className="full";page.after(editorButton);
editorButton.onclick=()=>{if(!terrain){$("status").textContent="Importe um terreno primeiro.";return}const dlg=document.createElement("dialog");dlg.style.cssText="width:min(95vw,1100px);max-height:95vh;background:var(--panel);color:var(--text);border:1px solid var(--border);padding:12px";const bar=document.createElement("div");bar.style.cssText="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:10px";const sheet=document.createElement("div");sheet.style.cssText="position:relative;width:100%;aspect-ratio:297/210;background:"+$("paperColor").value+";overflow:hidden;color:"+$("textColor").value;const map=document.createElement("canvas");map.width=1800;map.height=1100;renderScene(map,map.getContext("2d"),map.width,map.height);
function element(content,x,y,w,h){const el=document.createElement("div");el.style.cssText="position:absolute;left:"+x+"%;top:"+y+"%;width:"+w+"%;height:"+h+"%;resize:both;overflow:hidden;border:1px dashed #89998e;cursor:move";el.append(content);sheet.append(el);let start;el.addEventListener("pointerdown",e=>{if(e.target.isContentEditable||e.offsetX>el.clientWidth-15&&e.offsetY>el.clientHeight-15)return;start=[e.clientX,e.clientY,el.offsetLeft,el.offsetTop];el.setPointerCapture(e.pointerId)});el.onpointermove=e=>{if(!start)return;el.style.left=Math.max(0,Math.min(sheet.clientWidth-el.offsetWidth,start[2]+e.clientX-start[0]))/sheet.clientWidth*100+"%";el.style.top=Math.max(0,Math.min(sheet.clientHeight-el.offsetHeight,start[3]+e.clientY-start[1]))/sheet.clientHeight*100+"%"};el.onpointerup=()=>start=null;el.onpointercancel=()=>start=null;return el}
function txt(value,x,y,w,h,size){const t=document.createElement("div");t.contentEditable="true";t.textContent=value;t.style.cssText="font-family:"+$("fontFamily").value+";font-size:"+size+"px;padding:5px;cursor:text";return element(t,x,y,w,h)}
const image=document.createElement("img");image.src=map.toDataURL();image.style.cssText="width:100%;height:100%;object-fit:contain;pointer-events:none";element(image,5,17,90,70);txt($("mapTitle").value||"Mapa de relevo",5,3,90,8,24);txt($("mapCredit").value||terrain.crs,5,89,90,7,13);
function button(label,fn){const b=document.createElement("button");b.textContent=label;b.onclick=fn;bar.append(b)}
button("Adicionar texto",()=>txt("Novo texto",10,10,35,10,16));button("Imagem / logo (.png, .jpg, .jpeg)",()=>{const f=document.createElement("input");f.type="file";f.accept="image/png,image/jpeg";f.onchange=()=>{const reader=new FileReader();reader.onload=()=>{const im=document.createElement("img");im.src=reader.result;im.style.cssText="width:100%;height:100%;object-fit:contain;pointer-events:none";element(im,70,5,20,15)};reader.readAsDataURL(f.files[0])};f.click()});
button("Exportar SVG",()=>{const ns="http://www.w3.org/2000/svg",svg=document.createElementNS(ns,"svg");svg.setAttribute("xmlns",ns);svg.setAttribute("viewBox","0 0 "+sheet.clientWidth+" "+sheet.clientHeight);svg.setAttribute("width","297mm");svg.setAttribute("height","210mm");const bg=document.createElementNS(ns,"rect");bg.setAttribute("width","100%");bg.setAttribute("height","100%");bg.setAttribute("fill",$("paperColor").value);svg.append(bg);for(const el of sheet.children){const child=el.firstElementChild;if(child.tagName==="IMG"){const im=document.createElementNS(ns,"image");for(const [k,v] of Object.entries({x:el.offsetLeft,y:el.offsetTop,width:el.clientWidth,height:el.clientHeight,href:child.src}))im.setAttribute(k,v);svg.append(im)}else{const t=document.createElementNS(ns,"text");t.setAttribute("x",el.offsetLeft+5);t.setAttribute("y",el.offsetTop+parseFloat(child.style.fontSize)+5);t.setAttribute("font-size",child.style.fontSize);t.setAttribute("font-family",child.style.fontFamily);t.setAttribute("fill",$("textColor").value);t.textContent=child.textContent;svg.append(t)}}downloadText("georender-prancha.svg",new XMLSerializer().serializeToString(svg),"image/svg+xml")});button("Fechar",()=>dlg.close());dlg.append(bar,sheet);document.body.append(dlg);dlg.onclose=()=>dlg.remove();dlg.showModal()};

const waterPanel=document.createElement("div");waterPanel.innerHTML='<label class="check"><input id="waterEnabled" type="checkbox"> Plano de água ilustrativo (WebGL)</label><label>Nível relativo (%)</label><input id="waterLevel" type="range" min="0" max="100" value="20"><label>Cor da água</label><input id="waterColor" type="color" value="#397caa"><label>Opacidade da água</label><input id="waterOpacity" type="range" min="10" max="100" value="65"><button id="exportGLB" class="full">Exportar terreno GLB</button>';fx.after(waterPanel);
for(const id of ["waterEnabled","waterLevel","waterColor","waterOpacity"])$(id).oninput=schedule;
$("exportGLB").onclick=async()=>{if(!terrain||!gpu){$("status").textContent="Carregue um terreno e habilite WebGL.";return}const {T}=gpu;let geometry,material;try{const {GLTFExporter}=await import("https://esm.sh/three@0.180.0/examples/jsm/exporters/GLTFExporter.js");const {rows:h,cols:w,elevation:z,bounds:b}=terrain,dx=b[2]-b[0],dy=b[3]-b[1],span=Math.max(dx,dy),mid=(terrain.min+terrain.max)/2,positions=[],colors=[],indices=[],c=new T.Color();for(let i=0;i<z.length;i++){positions.push(((i%w+.5)/w-.5)*dx/span,z[i]===null?0:(z[i]-mid)/span*+$("exag").value,((Math.floor(i/w)+.5)/h-.5)*dy/span);c.setRGB(...color(i).map(v=>Math.max(0,Math.min(1,v/255))),T.SRGBColorSpace);colors.push(c.r,c.g,c.b)}const tri=(a,b,c)=>{if([a,b,c].every(i=>z[i]!==null))indices.push(a,b,c)};for(let r=0;r<h-1;r++)for(let k=0;k<w-1;k++){const a=r*w+k;tri(a,a+w,a+1);tri(a+1,a+w,a+w+1)}geometry=new T.BufferGeometry();geometry.setAttribute("position",new T.Float32BufferAttribute(positions,3));geometry.setAttribute("color",new T.Float32BufferAttribute(colors,3));geometry.setIndex(indices);geometry.computeVertexNormals();material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide});const mesh=new T.Mesh(geometry,material);mesh.userData={crs:terrain.crs,bounds:terrain.bounds,normalized:true,verticalExaggeration:+$("exag").value};const result=await new GLTFExporter().parseAsync(mesh,{binary:true});const url=URL.createObjectURL(new Blob([result],{type:"model/gltf-binary"}));const a=document.createElement("a");a.href=url;a.download="georender-terrain.glb";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)}catch(e){$("status").textContent="GLB: "+e.message}finally{geometry?.dispose();material?.dispose()}};

const layersFX=document.createElement("div");layersFX.innerHTML='<label class="check"><input id="explodeLayers" type="checkbox"> Camadas separadas (ilustração)</label><label>Separação vertical</label><input id="layerGap" type="range" min="5" max="45" value="15">';waterPanel.after(layersFX);$("explodeLayers").oninput=schedule;$("layerGap").oninput=schedule;
const reliefFX=document.createElement("div");reliefFX.innerHTML='<label>Estilos de relevo (aproximações artísticas)</label><button id="swissArt" class="full">Relevo alpino multidirecional</button><button id="redArt" class="full">Relevo vermelho sombreado</button>';importRamp.after(reliefFX);
$("swissArt").onclick=()=>{$("palette").value="alpine";$("overlay").checked=false;$("tinted").checked=true;$("multiLight").checked=true;$("ao").value=50;$("contrast").value=110;$("viewHill").click();refreshRamp();schedule()};
$("redArt").onclick=()=>{$("palette").value="terracotta";$("overlay").checked=false;$("tinted").checked=true;$("multiLight").checked=true;$("ao").value=75;$("contrast").value=125;$("viewHill").click();refreshRamp();schedule()};

const fontNames=["Montserrat","Source Sans 3","Noto Sans","Roboto Condensed","Open Sans","Lato","EB Garamond","Playfair Display","Libre Baskerville","IBM Plex Mono","Arial","Georgia"];
for(const name of fontNames){if([...$("fontFamily").options].some(o=>o.value===name))continue;const o=document.createElement("option");o.value=name;o.textContent=name;o.style.fontFamily=name;$("fontFamily").append(o)}
const fontLink=document.createElement("link");fontLink.rel="stylesheet";fontLink.href="https://fonts.googleapis.com/css2?"+fontNames.slice(0,10).map(n=>"family="+n.replaceAll(" ","+")).join("&")+"&display=swap";document.head.append(fontLink);
$("fontFamily").addEventListener("change",()=>document.fonts.load("16px "+JSON.stringify($("fontFamily").value)).then(schedule).catch(()=>{}));
const materials=document.createElement("div");materials.innerHTML='<label>Material artístico 3D</label><select id="materialPreset"><option value="#e9e4db,90,0">Argila branca</option><option value="#b56e51,85,0">Terracota</option><option value="#92948e,90,0">Granito</option><option value="#b87333,35,85">Cobre</option><option value="#e4d4ae,95,0">Papel</option><option value="#222831,20,10">Obsidiana</option><option value="#a8d9e8,25,0">Gelo opaco</option><option value="#d4af37,30,90">Ouro</option></select><label>Cor do material</label><input id="materialColor" type="color" value="#e9e4db"><label>Rugosidade</label><input id="roughness3d" type="range" min="0" max="100" value="90"><label>Metalicidade</label><input id="metal3d" type="range" min="0" max="100" value="0"><label>Luz ambiente</label><input id="ambient3d" type="range" min="0" max="300" value="150"><label>Luz solar</label><input id="sun3d" type="range" min="0" max="400" value="200">';materialMode.add(new Option("Material personalizado","physical"));materialMode.after(materials);
$("materialPreset").onchange=()=>{const [c,r,m]=$("materialPreset").value.split(",");$("materialColor").value=c;$("roughness3d").value=r;$("metal3d").value=m;materialMode.value="physical";schedule()};for(const id of ["materialColor","roughness3d","metal3d","ambient3d","sun3d"])$(id).oninput=schedule;
const studios=document.createElement("div");studios.className="workspaceControls";for(const [name,id] of [["Scientific Relief","product"],["Map Design 3D","materialPreset"],["Cartographic Layout","fontFamily"]]){const b=document.createElement("button");b.textContent=name;b.onclick=()=>{const el=$(id),side=el.closest("aside");if(side){document.body.classList.remove(side.classList.contains("left")?"hideLeft":"hideRight");const d=el.closest("details");if(d)d.open=true}if(name==="Map Design 3D")setView("3d");el.scrollIntoView({block:"center"});el.focus()};studios.append(b)}controls.before(studios);

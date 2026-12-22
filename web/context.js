"use strict";
const styles=new Set(["positron","liberty","bright","dark","osm"]);
let map=null,raster=null,footprint=null,box=null,style="positron",lastStyle=null,webglFailed=false;
const status=document.getElementById("status"),container=document.getElementById("map");
function addFootprint(){
 if(!map||!map.isStyleLoaded()||!footprint)return;
 if(map.getSource("study")){map.getSource("study").setData(footprint);return}
 map.addSource("study",{type:"geojson",data:footprint});
 map.addLayer({id:"study-fill",type:"fill",source:"study",paint:{"fill-color":"#ef7851","fill-opacity":.12}});
 map.addLayer({id:"study-line",type:"line",source:"study",paint:{"line-color":"#ef7851","line-width":3}});
}
function showRaster(fallback){
 if(map){map.remove();map=null}container.replaceChildren();
 if(raster){raster.remove();raster=null}
 if(!window.L){status.textContent="Mapa raster indisponível. Verifique a conexão.";return}
 raster=L.map(container,{maxZoom:18,minZoom:2,zoomAnimation:false}).setView([-19.95,-44.2],6);
 // Interactive viewport only; no prefetch, export, offline downloads or cache overrides.
 L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png",{maxZoom:18,keepBuffer:0,updateWhenIdle:true,referrerPolicy:"strict-origin-when-cross-origin",attribution:"© OpenStreetMap contributors"}).addTo(raster);
 if(footprint){L.geoJSON(footprint,{style:{color:"#ef7851",weight:3,fillOpacity:.12}}).addTo(raster);raster.fitBounds([[box[1],box[0]],[box[3],box[2]]],{padding:[35,35],maxZoom:15,animate:false})}
 status.textContent=fallback?"WebGL indisponível: mapa OpenStreetMap raster ativo.":"";
}
window.addEventListener("message",event=>{
 if(event.source!==window.parent||event.data?.type!=="georender-context")return;
 const data=event.data;if(!styles.has(data.style))return;style=data.style;
 const bounds=data.footprint?.bounds,ring=data.footprint?.ring;
 if(Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isFinite)&&Array.isArray(ring)&&ring.length===65&&ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))){box=bounds;footprint={type:"Feature",properties:{},geometry:{type:"Polygon",coordinates:[ring]}}}
 if(style==="osm"||webglFailed){if(!raster)showRaster(style!=="osm");else status.textContent=style==="osm"?"":"WebGL indisponível: mapa OpenStreetMap raster ativo.";return}
 try{
  if(raster){raster.remove();raster=null;container.replaceChildren()}
  if(!map){
   if(!window.maplibregl)throw Error("Biblioteca de mapas indisponível.");
   map=new maplibregl.Map({container:"map",style:"https://tiles.openfreemap.org/styles/"+style,center:[-44.2,-19.95],zoom:6,attributionControl:true,maxZoom:18,renderWorldCopies:false});
   lastStyle=style;map.addControl(new maplibregl.NavigationControl(),"top-right");map.on("style.load",()=>{status.textContent="";addFootprint()});map.on("load",()=>{status.textContent="";addFootprint()});map.on("error",()=>{status.textContent="Falha de carregamento do mapa-base. Selecione OpenStreetMap raster."});
   if(footprint)map.fitBounds([[box[0],box[1]],[box[2],box[3]]],{padding:45,maxZoom:15,duration:0});
  }else if(lastStyle!==style){map.setStyle("https://tiles.openfreemap.org/styles/"+style);lastStyle=style}
 }catch(err){webglFailed=true;showRaster(true)}
});

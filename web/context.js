"use strict";
const styles=new Set(["positron","liberty","bright","dark"]);
let map=null,footprint=null,style="positron",lastStyle=null;
const status=document.getElementById("status");
function addFootprint(){
 if(!map||!map.isStyleLoaded()||!footprint)return;
 if(map.getSource("study")){map.getSource("study").setData(footprint);return}
 map.addSource("study",{type:"geojson",data:footprint});
 map.addLayer({id:"study-fill",type:"fill",source:"study",paint:{"fill-color":"#ef7851","fill-opacity":.12}});
 map.addLayer({id:"study-line",type:"line",source:"study",paint:{"line-color":"#ef7851","line-width":3}});
}
window.addEventListener("message",event=>{
 if(event.source!==window.parent||event.data?.type!=="georender-context")return;
 const data=event.data;if(!styles.has(data.style))return;
 style=data.style;
 const bounds=data.footprint?.bounds,ring=data.footprint?.ring;
 if(Array.isArray(bounds)&&bounds.length===4&&bounds.every(Number.isFinite)&&Array.isArray(ring)&&ring.length===65&&ring.every(p=>Array.isArray(p)&&p.length===2&&p.every(Number.isFinite))){
  footprint={type:"Feature",properties:{},geometry:{type:"Polygon",coordinates:[ring]}};
 }
 try{
  if(!map){
   if(!window.maplibregl)throw Error("Biblioteca de mapas indisponível.");
   map=new maplibregl.Map({container:"map",style:"https://tiles.openfreemap.org/styles/"+style,center:[-44.2,-19.95],zoom:6,attributionControl:true,maxZoom:18,renderWorldCopies:false});
   lastStyle=style;map.addControl(new maplibregl.NavigationControl(),"top-right");map.on("style.load",addFootprint);map.on("load",()=>{status.textContent="";addFootprint()});map.on("error",()=>{status.textContent="Falha de carregamento do mapa-base. Verifique a conexão."});
   if(footprint)map.fitBounds([[bounds[0],bounds[1]],[bounds[2],bounds[3]]],{padding:45,maxZoom:15,duration:0});
  }else if(lastStyle!==style){map.setStyle("https://tiles.openfreemap.org/styles/"+style);lastStyle=style}
 }catch(err){status.textContent=err.message}
});

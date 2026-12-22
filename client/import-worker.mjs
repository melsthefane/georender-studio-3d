import {worldFile,parseGeoJSON,geographicFootprint} from "./spatial.mjs";
import {openTiff,prepareBrowser,known,mapPoint} from "./raster.mjs";
async function imageTexture(file){
 if(file.size>100*1024*1024)throw Error("Arquivo maior que 100 MB.");
 const bitmap=await createImageBitmap(file);
 try{
  if(bitmap.width*bitmap.height>25_000_000)throw Error("Textura acima de 25 milhões de pixels.");
  const canvas=new OffscreenCanvas(bitmap.width,bitmap.height),ctx=canvas.getContext("2d",{willReadFrequently:true});
  ctx.drawImage(bitmap,0,0);
  return {w:bitmap.width,h:bitmap.height,bands:4,data:ctx.getImageData(0,0,bitmap.width,bitmap.height).data,crs:null,nodata:null,associated:false,name:file.name};
 }finally{bitmap.close()}
}
self.onmessage=async({data})=>{
 try{
  if(data.action==="footprint"){
   if(!known(data.crs))throw Error("SRC não suportado para localização.");
   self.postMessage({result:geographicFootprint(data.bounds,(x,y)=>mapPoint(data.crs,"EPSG:4326",x,y))});return;
  }
  if(data.action==="vector"){
   if(!known(data.crs))throw Error("SRC do terreno não suportado no navegador.");
   if(!data.file||data.file.size>10*1024*1024)throw Error("GeoJSON: limite de 10 MB.");
   const result=parseGeoJSON(JSON.parse(await data.file.text()),(x,y)=>mapPoint("EPSG:4326",data.crs,x,y));
   self.postMessage({result});return;
  }
  const dem=await openTiff(data.dem,"dem");
  const tex=data.texture?( /\.(tif|tiff)$/i.test(data.texture.name)?await openTiff(data.texture,"texture"):await imageTexture(data.texture)):null;
  if(data.world){
   if(!tex||tex.crs)throw Error("Use world file apenas com uma textura sem georreferenciamento interno.");
   if(data.world.size>4096)throw Error("World file inválido.");
   if(!known(data.textureCRS))throw Error("Informe o EPSG correto da textura.");
   tex.bounds=worldFile(await data.world.text(),tex.w,tex.h);tex.crs=data.textureCRS;
  }
  self.postMessage({result:await prepareBrowser(dem,tex,data.size,data.method,data.assumeExtent)});
 }catch(error){self.postMessage({error:error.message||String(error)})}
};

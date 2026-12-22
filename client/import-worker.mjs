import {openTiff,prepareBrowser} from "./raster.mjs";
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
  const dem=await openTiff(data.dem,"dem");
  const tex=data.texture?( /\.(tif|tiff)$/i.test(data.texture.name)?await openTiff(data.texture,"texture"):await imageTexture(data.texture)):null;
  self.postMessage({result:await prepareBrowser(dem,tex,data.size,data.method,data.assumeExtent)});
 }catch(error){self.postMessage({error:error.message||String(error)})}
};

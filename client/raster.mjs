// Browser-side reprojection for common GIS CRSs. Files never leave the browser.
import {fromArrayBuffer} from "geotiff";
import proj4 from "proj4";
const LIMIT=100*1024*1024, PIXELS=25_000_000;
const WGS="EPSG:4326";
proj4.defs("EPSG:4674","+proj=longlat +ellps=GRS80 +no_defs");
for(let z=1;z<=60;z++){
 proj4.defs("EPSG:"+(32600+z),"+proj=utm +zone="+z+" +datum=WGS84 +units=m +no_defs");
 proj4.defs("EPSG:"+(32700+z),"+proj=utm +zone="+z+" +south +datum=WGS84 +units=m +no_defs");
}
for(let z=18;z<=25;z++)proj4.defs("EPSG:"+(31960+z),"+proj=utm +zone="+z+" +south +ellps=GRS80 +units=m +no_defs");
export const known=e=>!!proj4.defs(e);
function fail(message){throw new Error(message)}
function finiteBounds(b){return b.length===4&&b.every(Number.isFinite)&&b[2]>b[0]&&b[3]>b[1]}
export function mapPoint(from,to,x,y){return from===to?[x,y]:proj4(from,to,[x,y])}
function reprojectBounds(b,from,to){
 if(from===to)return b.slice();
 let xs=[],ys=[];
 for(let i=0;i<=32;i++){let t=i/32;for(const [x,y] of [[b[0]+t*(b[2]-b[0]),b[1]],[b[0]+t*(b[2]-b[0]),b[3]],[b[0],b[1]+t*(b[3]-b[1])],[b[2],b[1]+t*(b[3]-b[1])]]){let q=mapPoint(from,to,x,y);xs.push(q[0]);ys.push(q[1])}}
 let result=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];if(!finiteBounds(result))fail("Extensão inválida após reprojeção.");return result
}
export async function openTiff(file,kind){
 if(file.size>LIMIT)fail("Arquivo maior que 100 MB.");
 const tiff=await fromArrayBuffer(await file.arrayBuffer()),image=await tiff.getImage(),fd=image.getFileDirectory();
 const w=image.getWidth(),h=image.getHeight(),bands=image.getSamplesPerPixel(),keys=image.getGeoKeys()||{};
 if(w<2||h<2||w*h>PIXELS)fail("Limite: 25 milhões de pixels por arquivo (mínimo 2×2).");
 const photo=fd.getValue("PhotometricInterpretation");
 if(kind==="dem"&&(bands!==1||photo===3))fail("MDE deve ser raster numérico de uma banda, não RGB ou paleta.");
 if(kind==="texture"&&(bands<3||bands>4||photo!==2||Array.from(fd.getValue("BitsPerSample")||[]).some(x=>x!==8)))fail("Textura GeoTIFF deve ser RGB/RGBA de 8 bits.");
 if(keys.GTRasterTypeGeoKey===2)fail("GeoTIFF PixelIsPoint: converta para PixelIsArea no QGIS.");
 if(fd.hasTag("ModelTransformation"))fail("GeoTIFF com transformação matricial: reprojete para uma grade norte-acima no QGIS.");
 // Reject separate mask IFDs rather than silently discarding them.
 const n=await tiff.getImageCount();if(n>128)fail("Arquivo TIFF com muitas imagens.");
 for(let i=1;i<n;i++){const sub=(await tiff.getImage(i)).getFileDirectory().getValue("NewSubfileType")||0;if(sub&4)fail("GeoTIFF com máscara interna: exporte como RGBA ou NoData no QGIS.")}
 const code=keys.ProjectedCSTypeGeoKey||keys.GeographicTypeGeoKey,crs=code?"EPSG:"+code:null;
 if(crs&&!known(crs))fail("SRC "+crs+" não suportado no navegador. Reprojete para SIRGAS 2000 / UTM ou WGS 84 no QGIS.");
 let bounds=null;
 if(crs){
  const tie=fd.getValue("ModelTiepoint"),scale=fd.getValue("ModelPixelScale");
  if(!tie||tie.length!==6||!scale||scale[0]<=0||scale[1]<=0)fail("Georreferenciamento ausente ou não suportado.");
  const x0=tie[3]-tie[0]*scale[0],y0=tie[4]+tie[1]*scale[1];
  bounds=[x0,y0-h*scale[1],x0+w*scale[0],y0];
  if(!finiteBounds(bounds))fail("Extensão geográfica inválida.");
 }
 if(kind==="dem"&&!crs)fail("O MDE precisa de SRC válido.");
 const raster=await image.readRasters({interleave:true});
 const nodata=image.getGDALNoData(),extra=fd.getValue("ExtraSamples")||[];
 if(kind==="texture"&&bands===4&&![1,2].includes(extra[0]))fail("A quarta banda não está identificada como alfa.");
 return {w,h,bands,crs,bounds,data:raster,nodata,associated:extra[0]===1,name:file.name};
}
function metricTarget(d){
 if(d.crs!=="EPSG:4326"&&d.crs!=="EPSG:4674"&&d.crs!=="EPSG:3857")return d.crs;
 const b=reprojectBounds(d.bounds,d.crs,WGS);
 if(b[2]-b[0]>12||b[3]-b[1]>12||b[1]<-80||b[3]>84)fail("Área extensa ou polar: exporte o MDE em SRC métrico apropriado pelo QGIS.");
 const lon=(b[0]+b[2])/2,lat=(b[1]+b[3])/2,zone=Math.max(1,Math.min(60,Math.floor((lon+180)/6)+1));
 return "EPSG:"+((lat<0?32700:32600)+zone)
}
function coords(g,x,y){
 if(!Number.isFinite(x)||!Number.isFinite(y)||x<g.bounds[0]||x>=g.bounds[2]||y<=g.bounds[1]||y>g.bounds[3])return null;
 return [(x-g.bounds[0])/(g.bounds[2]-g.bounds[0])*g.w-.5,(g.bounds[3]-y)/(g.bounds[3]-g.bounds[1])*g.h-.5]
}
function neighbors(g,coord,method){
 if(!coord)return [];
 let [x,y]=coord;
 if(method==="nearest")return [[Math.min(g.w-1,Math.max(0,Math.round(x))),Math.min(g.h-1,Math.max(0,Math.round(y))),1]];
 x=Math.max(0,Math.min(g.w-1,x));y=Math.max(0,Math.min(g.h-1,y));
 const x0=Math.floor(x),y0=Math.floor(y),x1=Math.min(g.w-1,x0+1),y1=Math.min(g.h-1,y0+1),fx=x-x0,fy=y-y0;
 return [[x0,y0,(1-fx)*(1-fy)],[x1,y0,fx*(1-fy)],[x0,y1,(1-fx)*fy],[x1,y1,fx*fy]]
}
function sampleDEM(g,p){
 let sum=0,weight=0;
 for(const [x,y,w] of neighbors(g,p,"bilinear")){let v=g.data[y*g.w+x];if(Number.isFinite(v)&&v!==g.nodata){sum+=v*w;weight+=w}}
 return weight>0?sum/weight:null
}
function sampleRGB(g,p,method){
 let out=[0,0,0],a=0;
 for(const [x,y,w] of neighbors(g,p,method)){
  const at=(y*g.w+x)*g.bands,px=g.data.subarray(at,at+g.bands);
  if(g.nodata!==null&&px[0]===g.nodata&&px[1]===g.nodata&&px[2]===g.nodata)continue;
  const alpha=g.bands===4?px[3]/255:1;a+=alpha*w;
  for(let i=0;i<3;i++)out[i]+=px[i]*(g.associated?1:alpha)*w
 }
 return a>0?[...out.map(x=>Math.min(255,Math.round(x/a))),Math.round(a*255)]:[0,0,0,0]
}
export async function prepareBrowser(dem,texture,size=144,method="nearest",assumeExtent=false){
 if(![80,112,144,180].includes(size)||!["nearest","bilinear"].includes(method))fail("Parâmetros inválidos.");
 const crs=metricTarget(dem),bounds=reprojectBounds(dem.bounds,dem.crs,crs),dx=bounds[2]-bounds[0],dy=bounds[3]-bounds[1];
 const factor=Math.min(1,size/Math.max(dem.w,dem.h)),cols=Math.max(2,Math.round(dem.w*factor)),rows=Math.max(2,Math.round(dem.h*factor));
 if(texture&&!texture.crs){if(!assumeExtent)fail("Textura sem SRC: confirme que corresponde exatamente à extensão da prévia.");texture={...texture,crs,bounds}}
 const elevation=[],rgba=texture?[]:null;let min=Infinity,max=-Infinity,valid=0,covered=0;
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const x=bounds[0]+(c+.5)*dx/cols,y=bounds[3]-(r+.5)*dy/rows;
  const p=mapPoint(crs,dem.crs,x,y),v=sampleDEM(dem,coords(dem,...p));elevation.push(v);
  if(v!==null){min=Math.min(min,v);max=Math.max(max,v);valid++}
  if(texture){let a=v===null?[0,0,0,0]:sampleRGB(texture,coords(texture,...mapPoint(crs,texture.crs,x,y)),method);rgba.push(a);if(a[3])covered++}
 }
 if(valid<4)fail("MDE sem elevações válidas suficientes.");
 if(texture&&!covered)fail("Sem sobreposição entre MDE e textura.");
 return {rows,cols,elevation,texture:rgba,bounds,crs,pixel_size:[dx/cols,dy/rows],min,max,coverage:texture?covered/valid:null,source:{name:dem.name,width:dem.w,height:dem.h,crs:dem.crs,bounds:dem.bounds}};
}

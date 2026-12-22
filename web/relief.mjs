// Original, bounded-cost shading for the preview grid, not a physical renderer.
export function relief(grid,{azimuth=315,altitude=45,exaggeration=1,shadow=.5,occlusion=.25,strength=1}={}){
 const {rows,cols,elevation:z,pixel_size:[dx,dy]}=grid;
 const out=new Float32Array(z.length),az=azimuth*Math.PI/180,alt=altitude*Math.PI/180;
 const lx=Math.sin(az),ly=-Math.cos(az),lz=Math.sin(alt),horizontal=Math.cos(alt);
 const sx=lx/dx,sy=ly/dy,rate=Math.max(Math.abs(sx),Math.abs(sy)),step=1/rate;
 function at(r,c,fallback){if(r<0||r>=rows||c<0||c>=cols)return fallback;return z[r*cols+c]??fallback}
 const radius=Math.min(64,Math.max(rows,cols));
 for(let r=0;r<rows;r++)for(let c=0;c<cols;c++){
  const i=r*cols+c,v=z[i];if(v===null)continue;
  const a=at(r-1,c-1,v),b=at(r-1,c,v),d=at(r-1,c+1,v),e=at(r,c-1,v),f=at(r,c+1,v),g=at(r+1,c-1,v),h=at(r+1,c,v),j=at(r+1,c+1,v);
  const gx=(d+2*f+j-a-2*e-g)/(8*dx)*exaggeration,gy=(g+2*h+j-a-2*b-d)/(8*dy)*exaggeration;
  const direct=Math.max(0,(-gx*lx*horizontal-gy*ly*horizontal+lz)/Math.hypot(gx,gy,1));
  let blocked=0,ao=0;
  if(shadow>0)for(let k=1;k<=radius;k++){
   const t=k*step,rr=Math.round(r+sy*t),cc=Math.round(c+sx*t);
   if(rr<0||rr>=rows||cc<0||cc>=cols)break;
   const q=z[rr*cols+cc];
   if(q!==null && (q-v)*exaggeration>t*Math.tan(alt)+.001){blocked=1;break}
  }
  if(occlusion>0){
   for(const [oy,ox] of [[-1,0],[1,0],[0,-1],[0,1],[-1,-1],[-1,1],[1,-1],[1,1]]){
    let horizon=0;for(const k of [1,2,4,8]){const q=at(r+oy*k,c+ox*k,v);horizon=Math.max(horizon,Math.atan2((q-v)*exaggeration,k*Math.hypot(ox*dx,oy*dy)))}
    ao+=Math.max(0,horizon)/(Math.PI/2)/8;
   }
  }
  const lit=(.44+.66*direct*(1-shadow*blocked))*(1-occlusion*ao);
  out[i]=Math.max(.08,Math.min(1.5,1+strength*(lit-1)));
 }
 return out;
}
export function outputDimensions(width,height,edge,aspect){
 const ratio=aspect==="screen"?width/height:Number(aspect.split(":")[0])/Number(aspect.split(":")[1]);
 if(!Number.isFinite(ratio)||ratio<=0)throw Error("Proporção inválida.");
 const long=edge||Math.max(width,height);
 const w=Math.max(1,Math.round(ratio>=1?long:long*ratio)),h=Math.max(1,Math.round(ratio>=1?long/ratio:long));
 if(w>8192||h>8192||w*h>40_000_000)throw Error("Exportação acima de 40 milhões de pixels. Reduza a resolução ou altere o enquadramento.");
 return [w,h];
}
const CRC=Uint32Array.from({length:256},(_,n)=>{for(let i=0;i<8;i++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0});
export function crc32(data){let c=0xffffffff;for(const b of data)c=CRC[(c^b)&255]^(c>>>8);return (c^0xffffffff)>>>0}
export function pngDpi(bytes,dpi){
 if(![72,150,300,600].includes(dpi))throw Error("DPI inválido.");
 if(bytes.length<33||![137,80,78,71,13,10,26,10].every((v,i)=>bytes[i]===v))throw Error("PNG inválido.");
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength),chunk=new Uint8Array(21),dv=new DataView(chunk.buffer);
 dv.setUint32(0,9);chunk.set([112,72,89,115],4);const ppm=Math.round(dpi/.0254);dv.setUint32(8,ppm);dv.setUint32(12,ppm);chunk[16]=1;dv.setUint32(17,crc32(chunk.subarray(4,17)));
 const pieces=[bytes.subarray(0,8)];let end=false;
 for(let p=8;p+12<=bytes.length;){
  const len=view.getUint32(p),next=p+12+len;if(next>bytes.length)throw Error("PNG truncado.");
  const type=String.fromCharCode(...bytes.subarray(p+4,p+8));
  if(type!=="pHYs")pieces.push(bytes.subarray(p,next));
  if(type==="IHDR")pieces.push(chunk);
  if(type==="IEND"){end=true;break}p=next;
 }
 if(!end)throw Error("PNG sem IEND.");
 return new Blob(pieces,{type:"image/png"});
}

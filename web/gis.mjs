// GIS products are derived from the metrically reprojected preview grid, never exaggerated Z.
export function derivatives(g){
 const {rows,cols,elevation:z,pixel_size:[dx,dy]}=g,slope=Array(z.length).fill(null),aspect=Array(z.length).fill(null);
 for(let r=1;r<rows-1;r++)for(let c=1;c<cols-1;c++){
  const i=r*cols+c,ids=[i-cols-1,i-cols,i-cols+1,i-1,i,i+1,i+cols-1,i+cols,i+cols+1];
  if(ids.some(j=>z[j]===null))continue;
  const [a,b,d,e,,f,h,k,l]=ids.map(j=>z[j]);
  const gx=(d+2*f+l-a-2*e-h)/(8*dx),gy=(h+2*k+l-a-2*b-d)/(8*dy);
  const mag=Math.hypot(gx,gy);slope[i]=Math.atan(mag)*180/Math.PI;
  if(mag>1e-12)aspect[i]=(Math.atan2(-gx,gy)*180/Math.PI+360)%360;
 }
 return {slope,aspect};
}
export function slopeClass(degrees){
 if(degrees===null)return -1;
 const percent=Math.tan(degrees*Math.PI/180)*100;
 return [3,8,20,45,75].findIndex(n=>percent<n)===-1?5:[3,8,20,45,75].findIndex(n=>percent<n);
}
export const slopeColors=["#d7e9c1","#a8cc83","#f4d477","#eba35d","#c96547","#883e49"];
export const aspectColors=["#b33b52","#de8854","#e7ce65","#92b970","#438e90","#5279b1","#8777b5","#b8759e"];
export function center(g,i){return [g.bounds[0]+(i%g.cols+.5)*g.pixel_size[0],g.bounds[3]-(Math.floor(i/g.cols)+.5)*g.pixel_size[1]]}
export function elevationAt(g,x,y){
 const col=(x-g.bounds[0])/g.pixel_size[0]-.5,row=(g.bounds[3]-y)/g.pixel_size[1]-.5;
 if(col<-.5||col>g.cols-.5||row<-.5||row>g.rows-.5)return null;
 const c=Math.max(0,Math.min(g.cols-1,col)),r=Math.max(0,Math.min(g.rows-1,row)),a=Math.floor(c),b=Math.floor(r),c1=Math.min(g.cols-1,a+1),r1=Math.min(g.rows-1,b+1);
 const points=[[a,b,(1-(c-a))*(1-(r-b))],[c1,b,(c-a)*(1-(r-b))],[a,r1,(1-(c-a))*(r-b)],[c1,r1,(c-a)*(r-b)]];
 let v=0;for(const [j,k,w] of points){if(w===0)continue;const e=g.elevation[k*g.cols+j];if(e===null)return null;v+=e*w}return v;
}
export function profile(g,a,b){
 const length=Math.hypot(b[0]-a[0],b[1]-a[1]);if(!length)throw Error("Selecione dois pontos distintos.");
 const count=Math.max(2,Math.min(1000,Math.ceil(length/Math.min(...g.pixel_size))+1));
 return Array.from({length:count},(_,i)=>{const t=i/(count-1),x=a[0]+(b[0]-a[0])*t,y=a[1]+(b[1]-a[1])*t;return {distance:length*t,x,y,z:elevationAt(g,x,y)}});
}
export function profileCSV(g,rows){return "distance_m,x_m,y_m,elevation_m,crs\n"+rows.map(p=>[p.distance.toFixed(3),p.x.toFixed(3),p.y.toFixed(3),p.z===null?"":p.z.toFixed(3),g.crs].join(",")).join("\n")+"\n"}
export function contours(g,interval){
 if(!Number.isFinite(interval)||interval<=0)throw Error("Equidistância inválida.");
 if((g.max-g.min)/interval>150)throw Error("Máximo de 150 níveis de curva; aumente a equidistância.");
 const out=[],z=g.elevation;
 function triangle(ids){
  if(ids.some(i=>z[i]===null))return;
  const v=ids.map(i=>z[i]),p=ids.map(i=>center(g,i));let lo=Math.ceil(Math.min(...v)/interval),hi=Math.floor(Math.max(...v)/interval);
  for(let n=lo;n<=hi;n++){
   const level=n*interval,pts=[];
   for(const [a,b] of [[0,1],[1,2],[2,0]]){
    if((v[a]<level)===(v[b]<level))continue;
    const t=(level-v[a])/(v[b]-v[a]);pts.push([p[a][0]+t*(p[b][0]-p[a][0]),p[a][1]+t*(p[b][1]-p[a][1])])
   }
   if(pts.length===2&&Math.hypot(pts[0][0]-pts[1][0],pts[0][1]-pts[1][1])>1e-9)out.push({level,a:pts[0],b:pts[1]});
   if(out.length>250000)throw Error("Muitas curvas; aumente a equidistância.");
  }
 }
 for(let r=0;r<g.rows-1;r++)for(let c=0;c<g.cols-1;c++){const i=r*g.cols+c;triangle([i,i+1,i+g.cols]);triangle([i+1,i+g.cols+1,i+g.cols])}
 return out;
}
export function terrainOBJ(g,exaggeration=1){
 const map=new Int32Array(g.elevation.length),out=["# GeoRender Studio preview mesh; metres, X east, Y north, Z up", "# "+g.crs+"; origin "+g.bounds[0]+" "+g.bounds[1]+" "+g.min+"; vertical exaggeration "+exaggeration],vertices=[];
 for(let i=0;i<map.length;i++){if(g.elevation[i]===null)continue;const [x,y]=center(g,i);map[i]=vertices.length+1;vertices.push("v "+[x-g.bounds[0],y-g.bounds[1],(g.elevation[i]-g.min)*exaggeration].map(v=>v.toFixed(4)).join(" "))}
 out.push(...vertices);
 function face(a,b,c){if(map[a]&&map[b]&&map[c])out.push("f "+[map[a],map[b],map[c]].join(" "))}
 for(let r=0;r<g.rows-1;r++)for(let c=0;c<g.cols-1;c++){const i=r*g.cols+c;face(i,i+g.cols,i+1);face(i+1,i+g.cols,i+g.cols+1)}
 return out.join("\n")+"\n";
}

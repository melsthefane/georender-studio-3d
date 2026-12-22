// World-file coordinates refer to the CENTRE of the upper-left pixel.
export function worldFile(text,w,h){
 const raw=text.trim().split(/\s+/);if(raw.length!==6||raw.some(s=>!/^[-+]?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?$/i.test(s)))throw Error("World file deve conter seis números (A D B E C F).");
 const [a,d,b,e,c,f]=raw.map(Number);if(![a,d,b,e,c,f].every(Number.isFinite)||a<=0||e>=0||Math.abs(b)>1e-12||Math.abs(d)>1e-12)throw Error("World file rotacionado ou invertido: reprojete para norte-acima no QGIS.");
 if(!Number.isInteger(w)||!Number.isInteger(h)||w<1||h<1)throw Error("Dimensões inválidas.");
 const x=c-a/2,y=f-e/2,bounds=[x,y+h*e,x+w*a,y];if(!bounds.every(Number.isFinite))throw Error("Extensão inválida.");return bounds;
}
export function parseGeoJSON(json,project){
 if(!json||typeof json!=="object"||json.crs)throw Error("Use GeoJSON RFC 7946 (WGS84 longitude/latitude, sem CRS legado).");
 const features=json.type==="FeatureCollection"?json.features:json.type==="Feature"?[json]:[{geometry:json}];
 if(!Array.isArray(features)||features.length>10000)throw Error("Limite de 10.000 feições por camada.");
 let count=0;const out=[],bounds=[Infinity,Infinity,-Infinity,-Infinity];
 function point(p){if(!Array.isArray(p)||p.length<2||!Number.isFinite(p[0])||!Number.isFinite(p[1])||Math.abs(p[0])>180||Math.abs(p[1])>90)throw Error("Coordenada GeoJSON inválida; exporte WGS84.");
 if(++count>150000)throw Error("Limite de 150.000 vértices por camada.");const q=project(p[0],p[1]);if(!q.every(Number.isFinite))throw Error("Coordenada fora do domínio do SRC.");bounds[0]=Math.min(bounds[0],q[0]);bounds[1]=Math.min(bounds[1],q[1]);bounds[2]=Math.max(bounds[2],q[0]);bounds[3]=Math.max(bounds[3],q[1]);return q;}
 function line(coords,min=2){if(!Array.isArray(coords)||coords.length<min)throw Error("Geometria inválida.");return coords.map(point)}
 function polygon(coords){if(!Array.isArray(coords)||!coords.length)throw Error("Polígono inválido.");return coords.map(r=>{if(!Array.isArray(r)||r.length<4||r[0][0]!==r.at(-1)[0]||r[0][1]!==r.at(-1)[1])throw Error("Anel de polígono inválido.");return line(r,4)})}
 function geometry(g){if(g===null)return;if(!g||typeof g!=="object")throw Error("Geometria inválida.");const c=g.coordinates;
 switch(g.type){
 case "Point":out.push({type:"point",p:point(c)});break;
 case "MultiPoint":if(!Array.isArray(c))throw Error("Geometria inválida.");c.forEach(p=>geometry({type:"Point",coordinates:p}));break;
 case "LineString":out.push({type:"line",p:line(c)});break;
 case "MultiLineString":if(!Array.isArray(c))throw Error("Geometria inválida.");c.forEach(p=>geometry({type:"LineString",coordinates:p}));break;
 case "Polygon":out.push({type:"polygon",p:polygon(c)});break;
 case "MultiPolygon":if(!Array.isArray(c))throw Error("Geometria inválida.");c.forEach(p=>geometry({type:"Polygon",coordinates:p}));break;
 default:throw Error("Geometria não suportada: "+g.type);
 }}
 for(const f of features){if(!f||f.crs||f.geometry?.crs)throw Error("Use GeoJSON RFC 7946 sem CRS legado.");geometry(f.geometry)}
 if(!out.length)throw Error("Camada sem geometria utilizável.");
 return {geometries:out,features:features.length,vertices:count,bounds};
}
// Transform densely sampled bounds, avoiding a misleading diagonal-only rectangle.
export function geographicFootprint(bounds,project){
 if(!Array.isArray(bounds)||bounds.length!==4||!bounds.every(Number.isFinite)||bounds[0]>=bounds[2]||bounds[1]>=bounds[3])throw Error("Extensão inválida.");
 const [x0,y0,x1,y1]=bounds,n=16,ring=[];
 for(const [a,b] of [[[x0,y0],[x1,y0]],[[x1,y0],[x1,y1]],[[x1,y1],[x0,y1]],[[x0,y1],[x0,y0]]]){
  for(let i=0;i<n;i++){const t=i/n,p=project(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t);if(!p.every(Number.isFinite)||Math.abs(p[0])>180||Math.abs(p[1])>85.05)throw Error("Área fora da projeção Web Mercator.");ring.push(p)}
 }
 ring.push(ring[0]);const xs=ring.map(p=>p[0]),ys=ring.map(p=>p[1]),box=[Math.min(...xs),Math.min(...ys),Math.max(...xs),Math.max(...ys)];
 if(box[2]-box[0]>180)throw Error("Extensão cruza o antimeridiano; use uma área regional.");
 return {ring,bounds:box};
}

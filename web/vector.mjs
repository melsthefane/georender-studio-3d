// Draw projected geometries to any affine 2D view; polygon holes use even-odd fill.
export function drawVectors(ctx,geometries,project,{ink="#d65e42",width=1.5,point=3,fill=.35,glow=false}={}){
 ctx.strokeStyle=ink;ctx.shadowBlur=glow?Math.max(4,width*4):0;ctx.shadowColor=ink;ctx.fillStyle=ink;ctx.lineWidth=width;ctx.lineJoin="round";ctx.lineCap="round";
 function path(coords,close=false){coords.forEach((p,i)=>{const [x,y]=project(p);if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y)});if(close)ctx.closePath()}
 for(const g of geometries){
  if(g.type==="point"){const [x,y]=project(g.p);ctx.beginPath();ctx.arc(x,y,point,0,Math.PI*2);ctx.fill()}
  else if(g.type==="line"){ctx.beginPath();path(g.p);ctx.stroke()}
  else{ctx.beginPath();for(const ring of g.p)path(ring,true);const alpha=ctx.globalAlpha;ctx.globalAlpha=alpha*fill;ctx.fill("evenodd");ctx.globalAlpha=alpha;ctx.stroke()}
 }
 ctx.shadowBlur=0;
}
export function vectorRaster(layer,terrain,canvas){
 canvas.width=terrain.cols;canvas.height=terrain.rows;const ctx=canvas.getContext("2d",{willReadFrequently:true});const [xmin,, ,ymax]=terrain.bounds,[dx,dy]=terrain.pixel_size;
 drawVectors(ctx,layer.geometries,([x,y])=>[(x-xmin)/dx,(ymax-y)/dy],{ink:layer.ink,width:1.25,point:1.8,fill:.28});
 return ctx.getImageData(0,0,terrain.cols,terrain.rows).data;
}

// Original cartographic blend operators on sRGB channels (visual, not scientific).
export function mixColor(base,over,alpha,mode="normal"){
 alpha=Math.max(0,Math.min(1,alpha));
 return base.map((v,i)=>{
  const a=Math.max(0,Math.min(1,v/255)),b=Math.max(0,Math.min(1,over[i]/255));let c=b;
  if(mode==="multiply")c=a*b;
  else if(mode==="screen")c=1-(1-a)*(1-b);
  else if(mode==="overlay")c=a<=.5?2*a*b:1-2*(1-a)*(1-b);
  else if(mode==="softlight"){const d=a<=.25?((16*a-12)*a+4)*a:Math.sqrt(a);c=b<=.5?a-(1-2*b)*a*(1-a):a+(2*b-1)*(d-a)}
  return Math.max(0,Math.min(255,255*(a+(c-a)*alpha)));
 });
}
export function tintRelief(rgb,light,amount=1){
 const s=Math.max(.05,Math.min(1.5,light)),t=Math.max(0,Math.min(1,amount));
 return rgb.map(v=>Math.max(0,Math.min(255,v*(1+t*(s-1)))));
}

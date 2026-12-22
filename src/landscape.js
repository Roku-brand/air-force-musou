'use strict';
function rand(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
function polygon(c,pts,fill,stroke,width=1){
  c.beginPath();
  pts.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));
  c.closePath();
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
}
function gradient(c,x,y,u,v,...colors){
  const g=c.createLinearGradient(x,y,u,v);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  return g;
}
function glow(c,x,y,r,...colors){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  colors.forEach((color,i)=>g.addColorStop(i/(colors.length-1),color));
  c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
const palettes=[
  ['#103661','#4888b6','#e6b394','#ffbc6c','#ffe8b3','#526985','#102e4b'],
  ['#062c60','#237ec0','#87c9e6','#d5edef','#cbecfc','#287799','#03345b'],
  ['#1b1b49','#605c94','#ac91b4','#f1b2a2','#ffdec5','#66628a','#243654']
];

import {chromium} from 'playwright-core';
import {writeFileSync} from 'node:fs';
import {sites} from '../src/sites.js';

// Bake a deterministic shaded relief so the phone only decodes one texture.
function render(sites){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d');
  const w=canvas.width=2400,h=canvas.height=1440,k=w/1000;
  let seed=148;
  const rand=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
  const grid=Float32Array.from({length:65536},()=>rand()*2-1);
  const {sin,abs,min,max,exp,hypot}=Math;
  const mix=(a,b,t)=>a+(b-a)*t,clip=x=>max(0,min(1,x));
  function noise(x,y){
    let i=Math.floor(x),j=Math.floor(y);
    x-=i;y-=j;x*=x*(3-2*x);y*=y*(3-2*y);
    const p=(i+256*j)&65535;
    return mix(mix(grid[p],grid[p+1&65535],x),mix(grid[p+256&65535],grid[p+257&65535],x),y);
  }
  const hill=new Float32Array(w*h),image=c.createImageData(w,h);
  const bell=x=>exp(-x*x);
  for(let i=0;i<w;i++){
    const x=i/k;
    const north=81+17*sin(x/30)+46*bell((x-347)/35)+17*bell((x-512)/40);
    const south=499+16*sin(x/32)-34*bell((x-643)/37);
    for(let j=0;j<h;j++){
      const y=j/k,p=j*w+i;
      let f=0,ridge=0;
      for(let d=90;d>0.55;d*=.5){
        const n=noise(x/d,y/d);
        f+=d**.73*n;
        ridge+=(1-abs(n))*d**.68;
      }
      let coast=min(y-north,south-y)+f*.95;
      coast=min(coast,y-106+abs(x-347)*.75,474-y+abs(x-643)*.68,482-y+abs(x-816)*.42);
      for(const [cx,cy,r] of [[816,529,37],[727,561,14],[891,550,12],[222,56,16],[372,45,9],[573,538,12]]){
        if(abs(x-cx)<75)coast=max(coast,r-hypot(x-cx,(y-cy)*1.6)+f*.47);
      }
      // Keep the two inner harbours and the island runway on land.
      coast=max(coast,10-hypot(x-347,y-112),10-hypot(x-643,y-479),18-hypot(x-816,y-529));
      const axis=x+f*1.7+35*sin(y/64);
      const chain=bell((axis-207)/107)+bell((axis-805)/104)+.57*bell((axis-675)/64)+.45*bell((axis-337)/86);
      const valley=1-.81*bell((y-300-21*sin(x/93))/36);
      hill[p]=coast<=0?coast:clip(coast/36)*(.5+max(0,ridge-17)*(.07+chain*valley));
    }
  }
  for(let p=0;p<w*h;p++){
    const z=hill[p],i=p%w,j=p/w|0,f=rand()*7;
    let rgb;
    if(z<=0){
      const depth=clip(-z/85),a=exp(z/10);
      rgb=[27-15*depth+51*a,108-57*depth+68*a,139-47*depth+39*a];
    }else{
      const dx=(hill[p-1]??z)-(hill[p+1]??z),dy=(hill[p-w]??z)-(hill[p+w]??z);
      const light=.88+.48*(dx+dy+.4)/hypot(dx,dy,1.6);
      const low=clip(z/9),high=clip((z-13)/16),snow=clip((z-30)/8);
      rgb=[181-109*low+79*high,184-65*low+21*high,129-40*low+30*high].map(v=>mix(v,234,snow)*light);
    }
    rgb.forEach((v,n)=>image.data[p*4+n]=v+f);
    image.data[p*4+3]=255;
  }
  c.putImageData(image,0,0);c.scale(k,k);c.lineJoin='round';
  const line=(path,color,width)=>{c.strokeStyle=color;c.lineWidth=width;c.stroke(new Path2D(path))};
  const river='M510 55 C570 140 469 174 509 246 S474 318 495 376 S456 427 510 524';
  for(const path of ['M139 323 Q244 284 268 302 T366 316 T490 319','M807 291 Q733 315 695 339 T590 360 T496 375']){
    line(path,'#367c96',2.5);
  }
  for(const [i,{x,y,branch}] of sites.entries()){
    c.save();c.translate(x,y);c.rotate(i%2?.4:-.25);
    for(let j=0;j<(i?390:2450);j++){
      const r=(i?24:46)*rand(),a=rand()*6.28,dx=Math.round(r*sin(a)*1.35/3)*3,dy=Math.round(r*Math.cos(a)/2)*2;
      if(hill[Math.round((y+dy)*k)*w+Math.round((x+dx)*k)]>0){
        c.fillStyle=rand()<.6?'#e5dec5ad':'#79776daf';c.fillRect(dx,dy,2.6,1.6);
      }
    }
    if(branch==='air'){c.fillStyle='#464e50';c.fillRect(-17,-2,34,4);c.fillStyle='white';c.fillRect(-16,0,32,.6)}
    c.restore();
  }
  c.save();
  c.beginPath();
  for(let j=0;j<h;j++){
    let start=-1;
    for(let i=1000;i<1400;i++){
      if(hill[j*w+i]>0){if(start===-1)start=i}
      else if(start!==-1){c.rect(start/k,j/k,(i-start)/k,1.1/k);start=-1}
    }
    if(start!==-1)c.rect(start/k,j/k,(1400-start)/k,1.1/k);
  }
  c.clip();
  line(river,'#c3cfac',10);line(river,'#29738f',8);line(river,'#469ab3',5);
  line('M493 452 Q455 480 453 520 M520 149 Q480 122 488 76','#347f98',4);
  c.restore();
  for(const path of ['M0 304 L74 292 134 313 191 316 254 284 329 281 385 301 481 292 540 306 634 321 701 312 786 300 856 268 910 298 1000 287',
    'M347 112 L375 180 341 237 329 281 322 420 399 442 492 456 565 460 643 479 707 417 786 300 696 160 526 156 469 179 375 180',
    'M526 156 L474 210 481 292 507 377 492 456 M322 420 L394 375 507 377 634 321 696 160 M191 316 L242 366 322 420']){
    line(path,'#584e40aa',3);line(path,'#f0d598',1.6);
  }
  for(const [x,y,s] of [[347,112,-1],[643,479,1],[492,456,1]]){
    for(let i=-2;i<=2;i++)line('M'+(x+i*5)+' '+y+'v'+s*(13+rand()*9),'#d5cdbb',2);
  }
  return canvas.toDataURL('image/jpeg',.91).split(',')[1];
}
const browser=await chromium.launch({channel:'chrome'});
try{
  const page=await browser.newPage();
  writeFileSync('art/relief.jpg',Buffer.from(await page.evaluate(render,sites),'base64'));
}finally{await browser.close()}

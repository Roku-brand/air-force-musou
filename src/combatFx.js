import {abs,cos,sin,PI,clamp,min,max} from './math.ts';
import {noise} from './terrain.ts';
import {glow} from './landscape.js';

// Bake a few ragged density fields once. Each moving lobe uses the same
// field for incandescent gas and its cooler, drifting smoke.
const atlas=[];
function texture(index,hot){
  const key=index*2+Number(hot);
  if(atlas[key])return atlas[key];
  const el=document.createElement('canvas');el.width=el.height=80;
  const c=el.getContext('2d'),img=c.createImageData(80,80),data=img.data;
  for(let y=0;y<80;y++)for(let x=0;x<80;x++){
    const dx=(x-40)/40,dy=(y-40)/40;
    let n=0;
    for(let f=3;f<=24;f*=2)n+=(noise(20+index*4+dx*f,30+dy*f)-.5)*3/f;
    const d=clamp(1-Math.hypot(dx,dy)+n*.56,0,1),i=(y*80+x)*4;
    const v=49+n*62-d*23;
    data[i]=hot?145+215*d:v+7;
    data[i+1]=hot?20+235*d*d:v+3;
    data[i+2]=hot?6+174*d**4:v;
    data[i+3]=255*clamp((d-.065)*2.4,0,1)*clamp((1-Math.hypot(dx,dy))*6,0,1);
  }
  c.putImageData(img,0,0);
  return atlas[key]=el;
}
export function fireball(c,t,r,seed){
  c.save();
  const swell=1-Math.exp(-9*t);
  for(let i=0;i<9;i++){
    const a=i*2.4+seed,spread=r*swell*(.24+i%4*.117);
    const x=cos(a)*spread,y=sin(a)*spread*.81-t*r*(.32+i%3*.24);
    const size=r*(.34+.11*(i%3))*swell*(1+t*.52);
    c.globalAlpha=clamp(t*8,0,1)*(1-t)*.88;
    c.drawImage(texture(i%3,false),x-size,y-size,size*2,size*2);
    const flame=size*max(0,1.38-1.64*t);
    if(flame>.5){
      c.globalAlpha=clamp(1.6-t*2,0,1);
      c.drawImage(texture(i%3,true),x-flame,y-flame,flame*2,flame*2);
    }
  }
  c.restore();
}
export function streak(c,a,b,bright,ciws){
  const width=clamp(b.s*.075,.66,ciws?2.6:2);
  c.save();c.lineCap='round';
  const line=c.createLinearGradient(a.x,a.y,b.x,b.y);
  line.addColorStop(0,'#ff6a0000');line.addColorStop(.75,bright?'#ffbb44':'#ff6329');line.addColorStop(1,'#fffde3');
  c.strokeStyle=line;c.beginPath();c.moveTo(a.x,a.y);c.lineTo(b.x,b.y);
  c.globalAlpha=.21;c.lineWidth=width*3.5;c.stroke();
  c.globalAlpha=.97;c.lineWidth=width;c.stroke();
  glow(c,b.x,b.y,width*2.4,'#fff','#ffb73099','#ff750000');
  c.restore();
}
export function warning(c,g,shot,range,w,h,cx,cy){
  const impact=g.strike;
  if(!shot&&!impact)return;
  const urgency=clamp(1-range/1200,0,1);
  const bearing=impact?impact.bearing:Math.atan2(shot.pos.x-g.player.x,shot.pos.z-g.player.z)-g.player.yaw;
  const fade=impact?1-impact.age/1.12:1;
  const dx=sin(bearing),dy=-cos(bearing);
  const edge=min(w*.5/max(.001,abs(dx)),h*.5/max(.001,abs(dy)));
  c.save();
  c.globalAlpha=fade*(impact?1:.32+.4*urgency+.2*sin(g.time*(10+urgency*14)));
  const size=h*(impact?.95:.24+.35*urgency);
  glow(c,w*.5+dx*edge,h*.5+dy*edge,size,impact?'#ffb04bdf':'#ff302cb3','#f517003b','#f9000000');
  c.translate(cx,cy);c.rotate(bearing);
  const radius=min(w,h)*.245;
  c.lineWidth=impact?7:2+urgency*2;c.strokeStyle=impact?'#ffba65':'#ff4c2b';
  c.beginPath();c.arc(0,0,radius,-PI*.5-.32,-PI*.5+.32);c.stroke();
  if(!impact){
    c.beginPath();c.moveTo(-7,-radius-5);c.lineTo(0,-radius-13);c.lineTo(7,-radius-5);c.stroke();
  }
  c.restore();
}

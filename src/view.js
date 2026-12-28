import {gameRect} from './viewport.ts';
import {fireball,streak,warning} from './combatFx.js';
import {sin,cos,atan2,hypot,abs,min,max,PI,add,clamp,sub,vec,len,dot,aimAngle,wrap,forward} from './math.ts';
import {rand,noise} from './terrain.ts';
import {gradient,glow,polygon,palettes} from './landscape.js';
import {southern,missions,rules,powerLevel} from './sortie.ts';
import {axes,worldPoint,initWorld} from './world.ts';
import {falcon} from './aircraft.js';
const canvas=document.querySelector('#sky'),ctx=canvas.getContext('2d');
const worldCanvas=document.querySelector('#world'),skyCtx=document.querySelector('#horizon').getContext('2d');
let renderWorld;
function prepareWorld(){
  try{renderWorld=initWorld(worldCanvas)}
  catch(error){console.warn('3D rendering unavailable',error);renderWorld=null}
}
worldCanvas.addEventListener('webglcontextlost',e=>{e.preventDefault()});
prepareWorld();
let width,height,density,quality=1;
const hud={left:0,top:0,right:0,bottom:0,controls:[]};
function measureHud(){
  const bounds=gameRect(document.getElementById('flight'));
  hud.left=bounds.left;hud.top=bounds.top;
  hud.right=width-bounds.right;hud.bottom=height-bounds.bottom;
  hud.controls=Array.from(document.querySelectorAll('#flight button,#stick'),el=>gameRect(el)).filter(rect=>rect.width&&rect.height);
}
const skies=['coast','harbor','summit'].map(name=>{
  const image=new Image();
  image.src='art/'+name+'-sky.png';
  return image;
});
function setQuality(scale){
  if(scale===quality)return;
  quality=scale;
  worldCanvas.width=Math.round(canvas.width*quality);worldCanvas.height=Math.round(canvas.height*quality);
}
function resize(){
  width=canvas.clientWidth;height=canvas.clientHeight;
  density=min(devicePixelRatio,1.75,2050/width);
  canvas.width=width*density;canvas.height=height*density;
  worldCanvas.width=Math.round(canvas.width*quality);worldCanvas.height=Math.round(canvas.height*quality);
  skyCtx.canvas.width=canvas.width;skyCtx.canvas.height=canvas.height;
  skyCtx.setTransform(density,0,0,density,0,0);
  ctx.setTransform(density,0,0,density,0,0);
}
resize();
function camera(g){
  const p=g.player,orbit=g.orbit;
  const yaw=orbit?orbit.yaw:g.camYaw,pitch=orbit?orbit.pitch:g.camPitch,roll=orbit?0:g.camRoll;
  const basis=axes(yaw,pitch,roll),[r,u,f]=basis;
  const thrust=powerLevel(g);
  const shake=(g.kick*1.22+g.boost*.39+max(0,g.flash)*6+(g.strike?9*Math.exp(-g.strike.age*8):0));
  const size=g.plane.size;
  const eye=orbit?worldPoint(p,basis,0,0,-orbit.distance):worldPoint(p,basis,-p.roll*2.1*size,(9.2+g.boost*1.7-abs(p.roll)*.85)*size,(-38.5-g.boost*5)*size);
  eye.y=max(eye.y,g.heightAt(eye.x,eye.z)+2.5);
  const zoom=orbit?min(width*.88,height*1.53):min(width*.91,height*1.16)*(1.05-thrust*.19-g.boost*.09);
  // Centre the straight-ahead gun line at effective range for every chase distance.
  const ahead=sub(add(g.muzzle(),f,rules.gunRange),eye);
  const scale=zoom/max(1,dot(ahead,f));
  const cx=orbit?width/2:width/2-dot(ahead,r)*scale+sin(g.time*89)*shake;
  const cy=orbit?height*.505:height*.49+dot(ahead,u)*scale+cos(g.time*78)*shake;
  function project(pt){
    const d=sub(pt,eye),z=dot(d,f),x=dot(d,r),y=-dot(d,u);
    const s=zoom/max(z,1);
    return {x:cx+s*x,y:cy+s*y,z,s};
  }
  return {zoom,cx,cy,project,eye,basis,yaw,pitch,roll};
}
function terrain(g){
  const land=g.terrain.tiles.map(tile=>({type:'land',x:tile.x,y:0,z:tile.z,size:tile.w,tile}));
  for(const b of g.boxes)land.push({type:'port',...b,tall:b.y,y:0});
  return land;
}
// Extend the panoramic horizon with high cirrus for steep climbs.
function cirrusLayer(){
  const layer=document.createElement('canvas'),w=768,h=512;
  layer.width=w;layer.height=h;
  const brush=layer.getContext('2d'),pixels=brush.createImageData(w,h);
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
    const x=i/w*5,y=j/h*7+x*.37;
    let haze=0;
    for(let f=1;f<=64;f*=2)haze+=(noise(x*f,y*f*1.7)-.48)/f**.68;
    const alpha=clamp((haze+.05)*1.6,0,1)*min(1,(h-j)/74,j/58);
    const pos=4*(i+j*w);
    pixels.data.set([242,234,229,alpha*113],pos);
  }
  brush.putImageData(pixels,0,0);
  return layer;
}
const cirrus=cirrusLayer();
function horizonView(g,cam){
  const c=skyCtx,{cx,cy,zoom}=cam,w=width,h=height;
  const pal=palettes[g.sky];
  const horizon=zoom*Math.tan(cam.pitch);
  const span=hypot(w,h)*1.35;
  c.save();c.translate(cx,cy);c.rotate(-cam.roll);
  c.fillStyle=gradient(c,0,horizon-h*1.5,0,horizon,pal[0],pal[3]);
  c.fillRect(-span,-span,2*span,2*span);
  c.fillStyle=gradient(c,0,horizon,0,horizon+h*.7,pal[5],pal[6]);
  c.fillRect(-span,horizon,2*span,2*span);
  const sw=max(w*1.82,h*3.52)*(1-g.boost*.1),sh=sw/3;
  const offset=(-wrap(cam.yaw)/PI-(g.sky===0?.115:0))*sw;
  const bg=skies[g.sky];
  for(let i=-2;bg.naturalWidth&&i<=2;i++){
    const x=offset+i*sw;
    if(abs(x)>sw*.5+span*.55)continue;
    c.save();c.translate(x,horizon);
    if(i%2)c.scale(-1,1);
    c.drawImage(bg,-sw*.5,-sh*.5,sw+1,sh);
    c.restore();
  }
  c.fillStyle=gradient(c,0,horizon+sh*.4,0,horizon+sh*.499,'#07152800','#071528');
  c.fillRect(-span,horizon+sh*.4,2*span,2*span);
  const high=horizon-sh*.35,top=horizon-sh*.49;
  c.fillStyle=gradient(c,0,high,0,top,pal[0]+'00',pal[0]);
  c.fillRect(-span,high,2*span,top-high);
  c.fillStyle=gradient(c,0,top,0,top-h*2.5,pal[0],'#071733');
  c.fillRect(-span,top,2*span,-span*3);
  if(g.cloud!==false&&cam.pitch>-.24){
    const ceiling=high-h*2.75;
    for(let i=-2;i<=2;i++){
      const x=offset+i*sw;
      if(abs(x)>sw*.5+span*.55)continue;
      c.save();c.translate(x,ceiling);
      if(i%2)c.scale(-1,1);
      c.drawImage(cirrus,-sw*.5,0,sw+1,h*2.75);
      c.restore();
    }
  }
  c.restore();
}
function fallbackScene(g,cam){
  const c=ctx,{project}=cam,w=width,h=height;
  const rnd=rand(195),p=g.player;
  c.fillStyle='#b4edff52';
  for(let i=0;i<540;i++){
    const water=vec(p.x+((rnd()*3200-p.x)%3200+4800)%3200-1600,0,p.z+((rnd()*3200-p.z)%3200+4800)%3200-1600);
    const q=project(water);
    if(q.z>30&&q.y<h&&q.x>=0&&q.x<w)c.fillRect(q.x,q.y,12*q.s,clamp(q.s,.6,3));
  }
  g.land??=terrain(g);
  const list=[];
  for(const e of [...g.land,...g.units]){
    const q=project(e);
    if(q.z>8&&q.z<6200&&q.x>-q.s*650&&q.x<w+q.s*650)list.push({e,q});
  }
  list.sort((a,b)=>Number(!!a.e.hp)-Number(!!b.e.hp)||b.q.z-a.q.z);
  for(const {e,q} of list){
    c.save();c.translate(q.x,q.y);c.rotate(-g.camRoll);c.scale(q.s,q.s);
    c.globalAlpha=clamp(1-max(0,q.z-1400)/5500,.15,1);
    const box=(x,y,w,h,color)=>{
      c.fillStyle=color;c.fillRect(x,y,w,h);
      c.fillStyle='#192d41aa';c.fillRect(x+w*.72,y,w*.28,h);
      polygon(c,[[x,y],[x+w*.72,y+2],[x+w,y],[x+w*.4,y-3]],'#c6c6be');
    };
    if(e.type==='land'){
      c.restore();
      drawIsland(g,cam,e,q);
      continue;
    }else if(e.type==='port'){
      box(-e.rx,-e.tall,e.rx*2,e.tall,e.tall<12?'#515e65':'#788592');
      if(e.tall>30)box(-e.rx,-e.tall+4,e.rx*2,4,'#29374b');
    }else if(e.type==='jet'){
      if(e.hp){
        c.rotate(sin(e.yaw-p.yaw)*.57);
        c.scale(1,.5);
        polygon(c,[[-32,5],[-7,-4],[-4,-20],[0,-26],[5,-17],[7,-4],[32,5],[29,9],[7,6],[10,14],[-10,14],[-7,6],[-29,9]],'#344659','#142233',2);
        polygon(c,[[-11,3],[-15,-13],[-9,-13],[0,6],[9,-13],[15,-13],[11,3]],e.ally?'#4ec8fe':'#d04b33');
        glow(c,0,10,8,'#ffeea9','#ff470000');
      }
    }else if(e.type==='ship'){
      if(e.hp){
        if(!e.primary)c.scale(.7,.7);
        for(let i=0;i<7;i++){
          const t=(g.time*28+i*31)%226;
          polygon(c,[[-134+t,17],[-86+t,16],[-107+t,18+i%4]],'#e6f8ffb8');
        }
        polygon(c,[[-113,-3],[119,-9],[95,16],[-96,16]],'#203a50');
        polygon(c,[[-113,-3],[-77,-10],[119,-9],[80,-2]],'#97aab1');
        polygon(c,[[-99,7],[102,6],[100,12],[-97,13]],'#101f32');
        polygon(c,[[-97,13],[100,12],[95,16],[-96,16]],'#963d26');
        box(-52,-20,108,15,'#6c7886');box(-31,-32,50,15,'#8b96a2');
        box(-14,-48,18,20,'#46586d');box(-7,-75,3,32,'#303b49');
        box(-24,-59,35,2,'#384050');
        box(53,-16,20,10,'#657084');box(62,-19,30,3,'#405260');
        box(-93,-13,22,9,'#394c5c');box(-103,-16,21,3,'#405260');
        box(-19,-40,30,4,'#182c40');
        for(let i=0;i<10;i++)box(-47+i*10,-17,6,3,'#1f3044');
        glow(c,-6,-75,5,'#fff','#ff4a29','#ff000000');
      }
    }else{

      if(e.hp&&e.primary){
        box(-85,-38,164,55,'#526074');box(-36,-68,74,37,'#818595');
        box(-46,-62,89,9,'#243042');box(-16,-9,34,27,'#273243');
        for(const x of [-100,85]){
          box(x,-20,24,43,'#3f4554');box(x+9,-52,7,35,'#2d3449');
          c.save();c.translate(x+12,-52);c.rotate(.5*sin(g.time*2));
          c.fillStyle='#a7a6a8';c.beginPath();c.arc(0,0,17,0,PI);c.fill();
          c.restore();
        }
        box(21,-105,5,40,'#253951');box(-72,-84,7,52,'#263746');
        glow(c,24,-106,8+3*sin(g.time*5),'#fff','#ff4a29','#ff000000');
        for(let i=0;i<10;i++)box(-72+14*i,-26,8,5,'#ffba5b');
      }else if(e.hp){
        box(-23,-3,46,15,'#43524b');
        c.rotate(-.59);box(-10,-13,36,8,'#546454');box(-12,-21,36,7,'#7d8477');
      }
    }
    if(e.hit>0)glow(c,0,0,72,'#fffeda','#ff882200');
    c.restore();
  }
}
function scene(g,cam){
  const c=ctx,{cx,cy,zoom,project}=cam,w=width,h=height,p=g.player;
  c.clearRect(0,0,w,h);
  horizonView(g,cam);
  const webgl=renderWorld?.(g,cam);
  if(!webgl)fallbackScene(g,cam);
  if(g.orbit){
    if(webgl&&dot(sub(p,cam.eye),forward(p.yaw,p.pitch))>9)flightEffects(g,cam,true);
    return;
  }
  for(const puff of g.smoke){
    const q=project(puff.pos);
    if(q.z<9||q.x< -100||q.y< -100||q.x>w+100||q.y>h+100)continue;
    const t=puff.age/puff.life,r=clamp(q.s*puff.size*(.7+t*2.8),1.6,108);
    c.globalAlpha=(1-t)*.84;
    glow(c,q.x,q.y,r,'#0f1014','#25252bea','#34353b00');
    glow(c,q.x+r*puff.drift,q.y-r*.31,r*.79,'#191b1f','#31323aa6','#42444900');
  }
  c.globalAlpha=1;
  if(g.fx!==false)for(const ship of g.ships){
    if(ship.sunkAt==null)continue;
    const age=g.time-ship.sunkAt;
    if(age>13)continue;
    const q=project(vec(ship.x,1,ship.z));
    if(q.z<40)continue;
    c.save();c.strokeStyle='#c8f6ff';c.lineWidth=clamp(q.s*3,1,7);
    for(let i=0;i<3;i++){
      const radius=q.s*(24+age*6+i*11);
      c.globalAlpha=(1-age/13)*(.56-i*.14);
      c.beginPath();c.ellipse(q.x,q.y,radius,radius*clamp(cam.eye.y/q.z,.05,1),0,0,PI*2);c.stroke();
    }
    c.restore();
  }
  for(const w of g.wrecks){
    const q=project(w);
    if(q.z<16)continue;
    if(g.fx!==false&&w.y<85&&w.age<1.7&&g.heightAt(w.x,w.z)<=0){
      const water=project(vec(w.x,0,w.z));
      c.save();c.translate(water.x,water.y);c.globalCompositeOperation='lighter';
      c.fillStyle='#ff983e';
      for(let i=0;i<17;i++){
        const k=sin(i*47+g.time*16),r=(20+8*k-i*.8)*water.s;
        c.globalAlpha=(1-w.age/1.7)*(.55-i*.03);
        c.fillRect(-r+6*k*water.s,i*2*water.s,2*r,max(.65,water.s));
      }
      c.restore();
    }
    c.save();c.translate(q.x,q.y);
    if(w.type==='jet'){
      c.rotate(w.age*6);c.scale(q.s,q.s);
      polygon(c,[[-24,0],[0,-7],[24,0],[0,6]],'#192337');
    }
    const r=w.type==='jet'?15:24*q.s;
    if(g.fx!==false)fireball(c,clamp(w.age/1.7,.03,1),r,w.x*.02);
    else glow(c,0,0,r,'#fff','#ffcc4a','#ff450000');
    c.restore();
  }
  for(const s of g.trails){
    const q=project(s.pos);
    if(q.z<=15)continue;
    const r=min(12,(2.9-s.life*2.8)*q.s);
    c.globalAlpha=s.life*.46;
    if(s.prev){
      const a=project(s.prev);
      if(a.z>15){
        if(g.fx!==false){
          c.globalAlpha=s.life*.23;
          glow(c,q.x,q.y,r*1.6,'#f5f4ed','#edeceba0','#c5cbd200');
          c.globalAlpha=s.life*.46;
        }
        c.strokeStyle=s.mine?'#fffdf3':'#d7d6ce';
        c.lineWidth=max(1,r*.6);
        c.beginPath();c.moveTo(a.x,a.y);c.lineTo(q.x,q.y);c.stroke();
      }
    }
  }
  c.globalAlpha=1;
  for(const d of g.decoys){
    const q=project(d),tail=project(add(d,d.v,-.095));
    if(q.z<6)continue;
    c.globalAlpha=min(1,d.life*2);
    const r=clamp(q.s*.94,4,22);
    if(tail.z>5){
      c.lineWidth=r*.27;c.strokeStyle='#ffc467bb';
      c.beginPath();c.moveTo(tail.x,tail.y);c.lineTo(q.x,q.y);c.stroke();
    }
    glow(c,q.x,q.y,r*1.6,'#fff','#ffb946bd','#ff601000');
    glow(c,q.x,q.y,r*.6,'#fff','#ffffc9','#ffbb5000');
  }
  c.globalAlpha=1;
  for(const s of g.shots){
    const tracer=s.kind==='cannon'||s.kind==='gun';
    const tail=tracer?-min((s.age||0)*s.speed,s.ciws?43:18):-2.1;
    const q=project(s.pos),a=project(add(s.pos,s.dir,tail));
    if(q.z<=6||a.z<=5)continue;
    if(tracer){
      streak(c,a,q,s.ally||s.kind==='cannon',s.ciws);
      continue;
    }
    // The 3D missile coasts after motor cutoff. Only the launch flash is emissive.
    if(!webgl||q.z>600){
      c.save();c.translate(q.x,q.y);c.rotate(atan2(q.y-a.y,q.x-a.x));
      const scale=clamp(q.s*.22,.36,2.5);
      c.scale(scale,scale);
      polygon(c,[[11,0],[6,-1.5],[-3,-1.5],[-8,-4],[-8,4],[-3,1.5],[6,1.5]],'#e8eff6','#293649',.7);
      c.restore();
    }
    if(s.target===p&&q.z<640){
      const halo=clamp(q.s*.88,2,12);
      glow(c,q.x,q.y,halo,'#fff','#fff5b870','#fff90000');
    }
    const burn=1-(s.age||0)/rules.burnTime;
    if(burn>0){
      c.globalAlpha=burn;
      glow(c,a.x,a.y,clamp(a.s*1.15,2,15),'#fff','#ffae49bd','#ff681700');
      c.globalAlpha=1;
    }
  }
  // A brief hot core and an expanding pressure front stay at the contact
  // point. The aircraft can fly on independently of the detonation.
  for(const hit of g.impacts){
    const q=project(hit.pos),t=hit.age/.82;
    if(t>=1||q.z<=6||q.x< -100||q.x>w+100||q.y< -100||q.y>h+100)continue;
    if(!g.visible(cam.eye,add(hit.pos,sub(cam.eye,hit.pos),min(.45,3/max(q.z,1)))))continue;
    const water=hit.kind==='water',r=clamp(q.s*(hit.kind==='kill'?33:17),hit.mine?17:6,128);
    const f=Math.sqrt(t);
    c.save();c.translate(q.x,q.y);
    if(!water&&g.fx!==false)fireball(c,t,r,hit.pos.x);
    c.globalAlpha=(1-t)**4;
    glow(c,0,0,r*(.65+f),'#fff',water?'#8ee5ffd0':'#ff9a2cde',water?'#39cfff00':'#ff410000');
    glow(c,0,0,r*(1-t)*.76,'white','#fffedbcc','#ffffff00');
    c.lineWidth=2.6*(1-t)+.6;c.strokeStyle=water?'#d7fcff':'#ffdf89';
    c.beginPath();c.ellipse(0,0,r*f,r*f*(water?.27:.93),0,0,PI*2);c.stroke();
    c.globalAlpha=(1-t)**1.5;
    if(!water){
      // Hot fragments radiate from the first point of contact.
      c.lineCap='round';c.lineWidth=1.9*(1-t)+.45;
      for(let i=0;i<17;i++){
        const angle=i*2.4,reach=r*f*(.8+(i*7%11)*.091);
        const x=cos(angle)*reach,y=sin(angle)*reach+t*t*r*.45;
        c.strokeStyle=i%3?'#ffc55d':'#fff9d4';
        c.beginPath();c.moveTo(x*(.52+t*.4),y*(.52+t*.4));c.lineTo(x,y);c.stroke();
      }
    }else{
      for(let i=-3;i<=3;i++){
        const x=i*r*f*.17,y=-r*(1-Math.abs(i)*.18)*Math.sin(t*PI);
        glow(c,x,y,r*.28,'#fff','#b9ecffcc','#9fecff00');
      }
    }
    c.restore();
  }
  if(g.fx!==false)for(const s of g.sparks){
    const q=project(s.pos);
    if(q.z<=8)continue;
    c.globalAlpha=min(1,s.life*2);
    const r=clamp(q.s*s.size*.32,1,32);
    if(s.color!=='#343841'){
      const end=project(add(s.pos,s.v,-3.2));
      if(end.z>5){c.strokeStyle='#ffc275';c.lineWidth=clamp(r*.14,.6,2.5);c.beginPath();c.moveTo(end.x,end.y);c.lineTo(q.x,q.y);c.stroke()}
    }
    if(s.color==='#343841'){
      c.save();c.translate(q.x,q.y);c.rotate(s.life*14+s.size);
      polygon(c,[[-r,0],[r*.3,-r*.42],[r,r*.3]],s.color);c.restore();
    }else glow(c,q.x,q.y,r,'#ffffaf',s.color,s.color+'00');
  }
  c.globalAlpha=1;
  const sc=min(w/1510,h/1580);
  if(!webgl&&p.hp&&g.plane.id!=='falcon')silhouette(c,g.plane,cx,cy+zoom*.3,min(w*.004,h*.005),p.roll*.7);
  else if(!webgl&&p.hp)falcon(c,cx,cy+zoom*.28,sc,p.roll,(g.camYaw-p.yaw)*1.35,powerLevel(g),g.time);
  if(p.hp&&g.fx!==false)flightEffects(g,cam,webgl);
  if(!p.hp)glow(c,cx,cy+zoom*.28,h*.32,'#fffbc1','#ff6800cc','#ff320000');
  if(g.weather||g.hour===4||g.hour===1){
    c.save();
    c.fillStyle=g.hour===4?'#00113c88':g.weather?'#6a82994a':'#ffd28b23';c.fillRect(0,0,w,h);
    if(g.weather===2){
      c.strokeStyle='#e4f3ff77';c.beginPath();
      for(let i=0;i<130;i++){
        const x=(i*257.6+g.time*40)%w,y=(i*193.3+g.time*700)%h;
        c.moveTo(x,y);c.lineTo(x+2,y+13);
      }
      c.stroke();
    }
    c.restore();
  }
  // Keep instruments sharp by applying speed and low-lift effects before the HUD.
  if(g.cloud!==false){
    const x=p.x-g.time*9,z=p.z;
    const fog=clamp(1-abs(p.y-580-60*sin(z*.002))/100,0,1)*clamp(.45+.42*sin(x*.006)+.34*cos(z*.008),0,1);
    if(fog>.01){
      c.save();c.globalAlpha=fog*.74;
      c.fillStyle=gradient(c,0,0,0,h,'#ffffff','#bdd6e9');c.fillRect(0,0,w,h);
      for(let i=0;i<5;i++)glow(c,w*(.5+.55*sin(x*.004+i*4)),h*(.5+.55*cos(z*.005+i)),h*.62,'#ffffffcc','#ffffff00');
      c.restore();
    }
  }
  const darken=clamp(.13*g.boost+.83*g.strain+.39*g.stall,0,.91);
  if(darken>.015){
    const mask=c.createRadialGradient(cx,cy,h*.23,cx,cy,hypot(w,h)*.54);
    mask.addColorStop(0,'rgba(2,9,18,0)');
    mask.addColorStop(1,'rgba(2,9,18,'+darken+')');
    c.fillStyle=mask;c.fillRect(0,0,w,h);
  }
  if(g.flash>0){
    const edge=c.createRadialGradient(cx,cy,h*.22,cx,cy,w*.67);
    edge.addColorStop(0,'#ff240000');edge.addColorStop(1,'rgba(255,35,5,'+g.flash*2+')');
    c.fillStyle=edge;c.fillRect(0,0,w,h);
  }
}
function instruments(g,cam,touch,mouse){
  const c=ctx,p=g.player,w=width,h=height,{cx,cy,project}=cam;
  const small=h<550||w<600,unit=small?11:14,compact=touch&&w>520;
  const ink='#edfff6',lime='#67ffb7',red='#ff694f',gold='#ffd362';
  c.save();
  c.shadowColor='#031019';c.shadowBlur=3;c.shadowOffsetY=1;
  function label(text,x,y,color=ink,size=unit,align='center'){
    c.textAlign=align;c.fillStyle=color;c.font='bold '+size+'px "Noto Sans JP",sans-serif';
    c.fillText(text,x,y);
  }
  function ring(x,y,r,color){
    c.beginPath();c.arc(x,y,r,0,PI*2);c.strokeStyle=color;c.stroke();
  }
  const safeW=w-hud.left-hud.right,safeH=h-hud.top-hud.bottom;
  const radarR=touch?(compact?clamp(min(safeH*.17,safeW*.11),48,94):min(safeW*.175,76)):(small?57:100);
  const rx=hud.left+radarR+12,ry=hud.top+radarR+12;
  function contactFits(x,y,r){
    return x-r>=hud.left&&x+r<=w-hud.right&&y>=hud.top+16&&y<h-hud.bottom-8&&
      (x-r>rx+radarR||y>ry+radarR+15)&&
      (x+r<w-hud.right-225||y>hud.top+64)&&
      !hud.controls.some(rect=>x+r>rect.left&&x-r<rect.right&&y>rect.top-4&&y<rect.bottom+16);
  }
  const portrait=safeW<540,decked=g.deck==='parked'||g.deck==='landed'||g.deck==='launch';
  c.fillStyle='#031d2bbf';c.lineWidth=1;
  ring(rx,ry,radarR,ink);c.fill();ring(rx,ry,radarR*.52,'#c5ffeb75');
  c.strokeStyle='#b5e6ff40';c.lineWidth=1;
  c.beginPath();c.moveTo(rx-radarR,ry);c.lineTo(rx+radarR,ry);
  c.moveTo(rx,ry-radarR);c.lineTo(rx,ry+radarR);c.stroke();
  polygon(c,[[rx,ry],[rx-radarR*.63,ry-radarR*.76],[rx+radarR*.63,ry-radarR*.76]],'#5ce7d524');
  polygon(c,[[rx,ry-6],[rx+4,ry+4],[rx,ry+2],[rx-4,ry+4]],lime);
  const live=g.entities.filter(e=>e.hp);
  const remaining=g.objectives.filter(e=>e.hp);
  const next=remaining.reduce((a,b)=>len(sub(a,p))<len(sub(b,p))?a:b,remaining[0]);
  const blue='#62e2ff';
  function marker(e,threat=false){
    const d=sub(e,p),range=len(d),angle=aimAngle(p,e)-p.yaw;
    if(g.level===5&&!threat&&!e.primary&&!e.required&&e.type!=='jet'&&range>1750)return;
    const r=max(12,.9*min(1,range/(g.level>=5?4600:g.level>=3?3600:2650))**.86*radarR);
    const color=e.ally?blue:threat?red:e===g.target?lime:e.primary||e.required?gold:'#ff967b';
    const a=rx+sin(angle)*r,b=ry-cos(angle)*r;
    c.fillStyle=color;
    if(e.type==='jet'){
      c.save();c.translate(a,b);c.rotate(e.yaw-p.yaw);
      if(!small)c.scale(1.18,1.18);
      polygon(c,[[0,-6],[5,4],[-5,4]],e.ally?blue:'#ff7563','#061525',1);
      c.restore();
      if(e===g.target)ring(a,b,7,lime);
    }else c.fillRect(a-2.5,b-2.5,5,5);
    if(e.primary||e.required||threat)ring(a,b,6,color);
    if(g.level===6&&e!==g.target&&!e.primary&&!e.required&&!threat&&
        (range>(e.type==='ship'?1570:1250)||e.ally&&e.type==='hq'))return;
    if(g.lockedBy.includes(e))ring(a,b,8+sin(g.time*12)*2,red);
    if(decked&&!threat)return;
    if(g.level>=5&&range>1900&&!e.primary&&!e.required&&!threat)return;
    // Keep radar contacts, but never project a marker through solid geometry.
    if(!g.visible(cam.eye,e))return;
    const q=project(e);
    const x=q.x,y=q.y;
    if(e.ally){
      if(q.z>28&&x>15&&x<w-15&&y>70&&y<h-45){
        const top=y-clamp(q.s*(e.type==='ship'?54:5),10,64);
        polygon(c,[[x-6,top-5],[x,top],[x+6,top-5]],null,blue,2);
        if((e.primary||range<370)&&contactFits(x,top-10,e.name.length*unit/2))
          label(e.name,x,top-10,blue,unit-1);
      }
      return;
    }
    c.lineWidth=1.8;
    if(q.z>0&&x>26&&x<w-26&&y>46&&y<h-46){
      const l=e===g.target?18:e.primary?12:7;
      polygon(c,[[x-l,y],[x,y-l],[x+l,y],[x,y+l]],null,color,2);
      if(e===g.target||threat||(!g.target&&(g.level>=5?e===next:e.primary))){
        if(e===g.target){
          c.strokeStyle=color;c.strokeRect(x-23,y-23,46,46);
        }
        const tx=clamp(x,hud.left+78,w-hud.right-78);
        if(!contactFits(tx,y-31,75)||!contactFits(tx,y+39,35))return;
        label(threat?'警戒':(e===g.target?'LOCK  ':'')+e.name,tx,y-31,color);
        label(Math.round(range)+' m',tx,y+39,color);
        if(e.maxHp>1){
          c.fillStyle='#132539';c.fillRect(tx-30,y+44,60,4);
          c.fillStyle=gold;c.fillRect(tx-30,y+44,60*e.hp/e.maxHp,4);
        }
      }
    }else if(e===next||threat||e===g.target){
      const dir=q.z<0?atan2(-d.y/max(1,range),sin(angle)||.01):atan2(y-cy,x-cx);
      const px=cx+cos(dir)*w*.38,py=cy+sin(dir)*h*.31;
      c.save();c.translate(px,py);c.rotate(dir);
      polygon(c,[[12,0],[-7,-7],[-3,0],[-7,7]],color);c.restore();
      if(!threat&&contactFits(px,py+23,35))label(Math.round(range)+' m',px,py+23,color);
    }
  }
  g.allies.filter(e=>e.hp).forEach(e=>marker(e));
  // Keep aircraft headings legible when a ship or SAM lies on the same bearing.
  for(const e of live)if(e!==g.target&&e.type!=='jet')marker(e);
  for(const e of live)if(e!==g.target&&e.type==='jet')marker(e);
  if(g.target)marker(g.target);
  const missiles=g.shots.filter(s=>(s.kind==='sam'||s.kind==='airMissile')&&s.target===p&&len(sub(p,s.pos))<1200);
  let incoming=null,range=Infinity;
  for(const s of missiles){
    marker(s.pos,true);
    const distance=len(sub(p,s.pos));
    if(distance<range){range=distance;incoming=s}
  }
  warning(c,g,incoming,range,w,h,cx,cy);
  const home=g.objectivesMet&&!g.result?g.returnPoint:null;
  const yellow='#ffed38';
  const homeRange=home?hypot(home.x-p.x,home.z-p.z):0;
  if(home){
    // Project the return beacon in world space, above the flight deck on carrier missions.
    const q=project(g.carrier?vec(home.x-6,home.y+55,home.z):home);
    const r=clamp(q.s*48,small?9:12,small?23:36);
    const inView=q.z>1&&q.x>hud.left+r&&q.x<w-hud.right-r&&q.y>hud.top+r&&q.y<h-hud.bottom-r;
    c.save();
    if(inView){
      c.translate(q.x,q.y);
      const ball=c.createRadialGradient(-r*.33,-r*.42,0,0,0,r);
      ball.addColorStop(0,'#fffffa');ball.addColorStop(.38,'#fff73fd9');
      ball.addColorStop(.84,'#ffb90055');ball.addColorStop(1,'#ffea30cf');
      c.shadowColor='#ffbd00';c.shadowBlur=10;
      c.fillStyle=ball;c.beginPath();c.arc(0,0,r,0,2*PI);c.fill();
      c.shadowBlur=0;c.lineWidth=2;ring(0,0,r,'#fff59a');
      c.lineWidth=1.5;ring(0,0,r+4+2*sin(g.time*4),yellow);
      c.shadowColor='#091724';c.shadowBlur=4;
      if(contactFits(q.x,q.y-r-10,40))label(g.carrier?'帰還・母艦':'帰還地点',0,-r-10,yellow);
    }else{
      // Behind the camera the horizontal bearing is more useful than a mirrored projection.
      const bearing=wrap(aimAngle(p,home)-cam.yaw);
      const a=q.z<=1?(bearing<0?PI:0):atan2(q.y-cy,q.x-cx);
      const x=hud.left+safeW*(.5+cos(a)*(touch?.28:.38));
      const y=hud.top+safeH*(.5+sin(a)*(touch?.24:.32));
      c.translate(x,y);
      c.save();c.rotate(a);
      polygon(c,[[21,0],[4,-9],[8,0],[4,9]],yellow,'#563d00',1.5);
      c.restore();
      label('帰還',cos(a)>0?-14:14,4,yellow,unit);
    }
    c.restore();
    const angle=aimAngle(p,home)-p.yaw;
    const radius=clamp(.9*(homeRange/(g.level>=5?4600:g.level>=3?3600:2650))**.86*radarR,12,radarR-8);
    c.save();c.translate(rx+sin(angle)*radius,ry-cos(angle)*radius);
    c.strokeStyle=yellow;c.lineWidth=2.5;c.strokeRect(-6,-6,12,12);
    c.fillStyle=yellow;c.fillRect(-2,-2,4,4);c.restore();
  }
  if(!decked){
  const solution=g.aim(),ret=project(solution.point);
  const bore=project(add(solution.from,forward(p.yaw,p.pitch),rules.gunRange));
  const radius=small?9:12,colour=solution.assisted?lime:ink;
  c.lineWidth=1.7;
  if(hypot(bore.x-ret.x,bore.y-ret.y)>radius*1.5){
    c.fillStyle=ink;c.fillRect(bore.x-2,bore.y-2,4,4);
    c.save();c.setLineDash([3,6]);c.strokeStyle='#e3fff88a';c.lineWidth=1;
    c.beginPath();c.moveTo(bore.x,bore.y);c.lineTo(ret.x,ret.y);c.stroke();c.restore();
  }
  if(abs(p.pitch)>.005||g.precision||abs(g.pitchRate)>.01){
    label((p.pitch>0?'+':'')+Math.round(p.pitch*180/PI)+'°',bore.x-40,bore.y+5,ink,unit-1);
  }
  if(solution.intercept){
    label('機銃迎撃',ret.x,ret.y-radius-11,blue,unit);
    ring(ret.x,ret.y,radius+4,blue);
  }
  ring(ret.x,ret.y,radius,colour);
  c.fillStyle=colour;c.fillRect(ret.x-1.6,ret.y-1.6,3.2,3.2);
  for(const s of [-1,1])c.fillRect(ret.x+(radius+3)*s,ret.y,9*s,2);
  }
  const impact=g.impacts.findLast(hit=>hit.mine);
  if(impact){
    const kind=impact.kind,confirmed=kind==='hit'||kind==='kill';
    const colour=kind==='intercept'?(impact.lost?red:blue):kind==='kill'?gold:confirmed?lime:ink;
    const result={hit:'命中',kill:'撃破',ground:'地表着弾',water:'着水'}[kind];
    c.save();c.globalAlpha=clamp((.86-impact.age)*4,0,1);
    label(kind==='intercept'?(impact.lost?'自弾が迎撃された':'ミサイル迎撃'):'ミサイル  '+result,cx,cy+(small?72:96),colour,unit+2);
    if(confirmed&&impact.age<.42&&g.visible(cam.eye,impact.pos)){
      const q=project(impact.pos);
      if(q.z>6){
        const k=9+max(0,.21-impact.age)*108;
        c.lineWidth=2.6;c.strokeStyle=kind==='kill'?gold:'#fff';c.beginPath();
        for(const dx of [-1,1])for(const dy of [-1,1]){
          c.moveTo(q.x+dx*k,q.y+dy*k);c.lineTo(q.x+dx*(k+7),q.y+dy*(k+7));
        }
        c.stroke();
      }
    }
    c.restore();
  }
  const left=portrait?hud.left+14:rx+radarR+13,top=portrait?ry+radarR+21:hud.top+27;
  label(g.trial?'試験飛行':g.level===southern.level?'本番　'+southern.title:'0'+(g.level+1)+'   '+missions[g.level][0],left,top,gold,unit+2,'left');
  const goal=g.level===southern.level?'侵犯艦撃沈 '+(3-remaining.length)+' / 3　'+(next?.name??'領海確保'):g.level===6?'撃沈 '+(3-remaining.length)+' / 3　'+(next?.name??'海峡確保'):g.level===5?'基地施設  '+(3-remaining.length)+' / 3　'+(next?.name??'制圧完了'):
    g.boss?missions[g.level][1]:'残り '+live.length+' 目標';
  if(home){
    label('目標達成　'+(g.carrier?'手動着艦':'帰還点')+' '+Math.round(homeRange)+' m',left,top+19,yellow,unit,'left');
  }else label(goal,left,top+19,ink,unit,'left');
  if(g.carrier)label('味方空母  '+Math.ceil(100*g.carrier.hp/g.carrier.maxHp)+'%',left,top+38,blue,unit,'left');
  if(g.level===4)label('残り '+remaining.length+' 目標',left,top+38,gold,unit,'left');
  const row=top+(g.carrier||g.level===4?59:40);
  if(touch||small){
    label('SPD '+Math.round(p.speed*3.6)+'    ALT '+Math.round(p.y)+' m',left,row,ink,unit,'left');
    if(g.precision)label('精密照準',left,row+17,gold,unit,'left');
  }else{
    label('HDG   '+String(Math.round((p.yaw*180/PI%360+360)%360)).padStart(3,'0')+'°',cx,hud.top+26);
    label('SPD  '+Math.round(p.speed*3.6)+' km/h',left,row,ink,unit,'left');
    label('ALT  '+Math.round(p.y)+' m',left,row+20,ink,unit,'left');
    if(g.precision)label('精密照準',left,row+40,gold,unit,'left');
  }
  if(!decked&&g.clearance<100)label('対地 '+Math.round(g.clearance)+' m',left,row+(touch||small?34:60),g.warning>0?red:gold,unit,'left');
  const messageY=portrait?max(row+30,h*.34):max(h*.21,hud.top+(small?110:142));
  if(g.result)label(g.result==='win'?'帰還成功':(g.reason||'機体喪失'),cx,messageY,gold,unit+8);
  else if(g.strike)label('ミサイル被弾',cx,messageY,'#ff8556',unit+6);
  else if(decked){
    const text=g.deck==='parked'?'発艦待機　加速で出撃':g.deck==='launch'?'カタパルト発艦':
      (p.hp<g.plane.hp||p.ammo<g.capacity?'修理・補給中':'整備完了　再発艦可能');
    label(text,cx,messageY,gold,unit+3);
  }
  else if(g.warning>0)label('▲ 上昇せよ  PULL UP',cx,messageY+8,'#ff663e',unit+7);
  else if(g.stall>.04)label('失速注意  加速せよ',cx,messageY+5,gold,unit+5);
  else if(missiles.length)label('ミサイル接近　'+Math.round(range)+' m',cx,messageY,red,unit+(range<320?7:4));
  else if(g.lockedBy.length)label('被ロック  BREAK',cx,messageY,red,unit+5);
  else if(home&&g.carrier&&homeRange<1250){
    const offset=Math.round(home.x-6-p.x);
    const cue=p.z>=home.z-35||cos(p.yaw)<.7?'艦尾から進入':
      abs(offset)>=14?(offset>0?'右へ ':'左へ ')+abs(offset)+' m':'中心線上';
    label(cue+'　414 km/h 以下　高度 24〜30 m',cx,messageY,yellow,unit+1);
  }
  else if(g.deck)label(g.deck==='final'?'着艦進入中':'母艦へ自動帰投中',cx,messageY,blue,unit+2);
  else if(g.enemyCarrier?.hp&&g.time-g.enemyCarrier.lastLaunch<1.9)label('敵空母から増援',cx,messageY,red,unit+2);
  else if(g.carrier?.hp&&g.time-g.carrier.lastLaunch<1.9)label('僚機が発艦',cx,messageY,blue,unit+2);
  else if(g.flareActive>0)label('フレア展開',cx,messageY,blue,unit+3);
  else if(p.y>=850)label('高度上限  850 m',cx,messageY,gold,unit);
  else if(g.time-g.last<2)label(g.combo>1?g.combo+' 連撃！':'目標撃破',cx,messageY,gold,unit+8);
  else if(g.time<3.5&&w>920&&!touch)label('SPACE  ミサイル     F  機関銃     C  フレア',cx,messageY);
  // Armour is the only status beside pause. Touch weapons already show
  // ammunition, heat and countermeasure cooldown on their controls.
  const barWidth=portrait?min(135,safeW-radarR*2-97):small?153:192;
  c.save();c.translate(-hud.right,hud.top);
  const start=w-69-barWidth,integrity=clamp(p.hp/g.plane.hp,0,1);
  const healthColor=integrity<=.3?red:integrity<=.55?gold:lime;
  c.fillStyle='#061828c9';c.fillRect(start,12,barWidth,38);
  label('耐久',start+9,36,ink,unit,'left');
  c.fillStyle='#506074';c.fillRect(start+38,26,barWidth-86,10);
  c.fillStyle=healthColor;c.fillRect(start+38,26,(barWidth-86)*integrity,10);
  label(Math.ceil(integrity*100)+'%',w-76,36,healthColor,unit,'right');
  if(g.limited){
    c.fillStyle='#061828d9';c.fillRect(start,52,barWidth,24);
    label('ミサイル '+p.ammo,start+6,68,p.ammo<=2?gold:ink,unit,'left');
    label('機銃 '+g.gunAmmo,start+barWidth-6,68,g.gunAmmo<=80?gold:ink,unit,'right');
  }
  c.restore();
  if(!touch){
    const sx=w-hud.right-106,sy=h-hud.bottom-22;
    c.fillStyle='#061828bd';c.fillRect(sx-92,sy-66,186,76);
    label('ミサイル   '+p.ammo+' / '+g.capacity,sx,sy-44,p.ammo?ink:gold);
    label(g.hot?'冷却中':'機関銃',sx-80,sy-23,g.hot?red:ink,unit,'left');
    c.fillStyle='#5a6978';c.fillRect(sx-24,sy-32,104,7);
    c.fillStyle=g.hot?red:g.heat>.7?gold:lime;c.fillRect(sx-24,sy-32,104*(1-g.heat),7);
    const status=g.flareCooldown>0?Math.ceil(g.flareCooldown)+' s':'READY';
    label('C  フレア  '+status,sx,sy-2,g.flareCooldown>0?gold:blue,unit);
  }
  if(mouse)label('マウス操縦  ON',cx,h-96,lime);
  c.restore();
}
function drawIsland(g,cam,e,q){
  const c=ctx,high=g.level===2;
  if(!e.mesh){
    const {width,depth,at}=e.tile;
    const n=e.tile.fort?38:12;
    const points=Array.from({length:n+1},(_,i)=>Array.from({length:n+1},(_,j)=>{
      const x=e.x+(i/n-.5)*width,z=e.z+(j/n-.5)*depth;
      return vec(x,at(x,z),z);
    }));
    const faces=[];
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const a=points[i],b=points[i+1];
      for(const pts of [[a[j],a[j+1],b[j]],[b[j],a[j+1],b[j+1]]]){
        if(pts.every(p=>p.y===0))continue;
        const l=clamp(.72+(pts[1].y-pts[0].y)*.006,.45,1.2);
        const color=high?(pts[0].y>190?[178,170,191]:[105,103,142]):pts[0].y<6?[165,151,111]:[72,124,96];
        faces.push({pts,color:'rgb('+color.map(v=>Math.round(v*l)).join(',')+')'});
      }
    }
    e.mesh=faces;
  }
  if(q.z<-e.size)return;
  c.save();c.globalAlpha=clamp(1-max(0,q.z-1900)/5200,.13,1);
  const faces=e.mesh.map(f=>{
    const pts=f.pts.map(cam.project);
    return {pts,color:f.color,z:pts[0].z+pts[1].z+pts[2].z};
  });
  faces.sort((a,b)=>b.z-a.z);
  for(const f of faces){
    if(f.pts.some(p=>p.z<20))continue;
    polygon(c,f.pts.map(p=>[p.x,p.y]),f.color,f.color,.55);
  }
  c.restore();
}
function flightEffects(g,cam,webgl){
  const c=ctx,p=g.player,body=axes(p.yaw,p.pitch,p.roll);
  const point=(x,y,z)=>cam.project(worldPoint(p,body,x,y,z));
  c.save();
  if(webgl){
    c.globalCompositeOperation='lighter';
    const {engines,exhaust,tip}=g.plane;
    if(p.speed>0)for(const x of engines){
      const nozzle=point(x,0,exhaust);
      const r=nozzle.s*.64;
      const flame=point(x,0,exhaust-1.5-g.boost*6-p.speed*.009+sin(g.time*65)*.34);
      for(let j=1;j<=10;j++){
        const t=j/10;
        c.globalAlpha=.55*(1-t);
        glow(c,nozzle.x+(flame.x-nozzle.x)*t,nozzle.y+(flame.y-nozzle.y)*t,r*(1.42-.58*t),
          t<.5?'#ffe6a8':'#93b7ff',t<.6?'#ff87365e':'#574fff58','#8045ff00');
      }
      c.globalAlpha=1;
      glow(c,nozzle.x,nozzle.y,r*2.05,'#fffdda','#ff702a9a','#ff5c0000');
    }
    if(!g.orbit&&(g.boost>.1||abs(p.roll)>.25||g.strain>.08)){
      for(const side of [-1,1]){
        const wing=point(side*tip[0],0,tip[1]),tail=point(side*tip[0],0,tip[1]-18*g.plane.size);
        if(wing.z<1||tail.z<1)continue;
        c.globalAlpha=.53*max(g.boost,abs(p.roll),g.strain);
        c.fillStyle=gradient(c,wing.x,wing.y,tail.x,tail.y,'#e7faff','#bdecff00');
        const curl=side*wing.s*(.3+g.strain*.8)*sin(g.time*6),r=tail.s*(.2+g.strain);
        c.beginPath();c.moveTo(wing.x,wing.y);
        c.quadraticCurveTo(wing.x+curl,(wing.y+tail.y)/2,tail.x-r,tail.y);
        c.lineTo(tail.x+r,tail.y);c.closePath();c.fill();c.stroke();
        c.globalAlpha=1;
      }
    }
  }
  if(g.orbit||p.speed===0){c.restore();return}
  if(p.y<42&&!g.deck&&p.speed>85&&g.heightAt(p.x,p.z)<=0){
    c.save();c.strokeStyle='#cef6ff';
    const spray=clamp((42-p.y)/36,0,1)*clamp((p.speed-85)/65,0,1);
    for(const side of [-1,1])for(let i=0;i<22;i++){
      const t=(g.time*2+i/22)%1;
      const a=worldPoint(p,body,side*(2+t*10),0,-5-t*20);
      a.y=.5+spray*(2+sin(i*15))*sin(t*PI);
      const q=cam.project(a),b=cam.project(add(a,forward(p.yaw),-2));
      if(min(q.z,b.z)<5)continue;
      c.globalAlpha=spray*.45*sin(t*PI);c.lineWidth=clamp(q.s*.26,1,7);
      c.beginPath();c.moveTo(q.x,q.y);c.lineTo(b.x,b.y);c.stroke();
    }
    c.restore();
  }
  if(g.kick>.25){
    const muzzle=cam.project(g.muzzle());
    const radius=clamp(muzzle.s*1.6,5,44)*g.kick;
    glow(c,muzzle.x,muzzle.y,radius,'#fff','#ffb331cc','#ff820000');
    c.save();c.translate(muzzle.x,muzzle.y);c.rotate(g.rounds[0]*2.4);
    for(let i=0;i<5;i++){
      c.rotate(PI*.4);polygon(c,[[-2,0],[0,-radius*(.48+i*.12)],[2,0]],'#ffed9db0');
    }
    c.restore();
  }
  // Peripheral vapour streaks expand outward from the vanishing point.
  const speed=powerLevel(g),rnd=rand(725);
  for(let i=0;i<84;i++){
    const a=rnd()*2*PI,progress=(rnd()+g.time*(.38+speed*.79))%1;
    const k=.25+progress**2*.65,d=.012+speed*.035+g.boost*.065;
    const x=cos(a)*width,y=sin(a)*height;
    c.globalAlpha=sin(progress*PI)*(.035+speed*.14+g.boost*.23);
    c.strokeStyle='#fbffff';c.lineWidth=.7+rnd()*1.1;
    c.beginPath();c.moveTo(cam.cx+x*k,cam.cy+y*k);c.lineTo(cam.cx+x*(k+d),cam.cy+y*(k+d));c.stroke();
  }
  c.restore();
}
function silhouette(c,plane,x,y,scale,bank=0){
  c.save();c.translate(x,y);c.rotate(bank);c.scale(scale,scale*(bank ? .53 : 1));
  const shape=new Path2D(plane.shape);
  c.fillStyle=gradient(c,-42,-32,47,26,'#5d7794','#e7f2f7','#728ca9');
  c.fill(shape);c.strokeStyle='#2f4256';c.lineWidth=.6;c.stroke(shape);
  c.restore();
}
export {measureHud,renderWorld,width,height,ctx,skyCtx,resize,setQuality,camera,instruments,scene,silhouette};

import type {Sortie} from './sortie.ts';
import type {Vec,Shot,Unit} from './types.ts';
import {PI,abs,add,aimAngle,clamp,cos,dot,forward,hypot,len,max,min,norm,sin,sqrt,sub,vec,wrap} from './math.ts';

export const guided=(s:Shot)=>s.kind!=='gun'&&s.kind!=='cannon';
const friendly=(s:Shot)=>!!s.ally||s.kind==='fox'||s.kind==='cannon';

// Closing speed determines where the gun must aim, even on crossing tracks.
function lead(from:Vec,s:Shot,speed:number){
  const d=sub(s.pos,from),v=add(vec(),s.dir,s.speed);
  const dv=dot(d,v),vv=speed*speed-dot(v,v);
  const t=(dv+sqrt(dv*dv+vv*dot(d,d)))/vv;
  return add(s.pos,v,t);
}
export function gunSolution(g:Sortie,from:Vec,axis:Vec,speed:number,range:number){
  let best=cos((g.precision?9:6)*PI/180),point:Vec|undefined;
  for(const s of g.shots){
    if(!guided(s)||friendly(s)||s.life<=0)continue;
    const q=lead(from,s,speed),d=sub(q,from),r=len(d);
    const alignment=dot(d,axis)/r;
    if(r>range||alignment<=best||!g.visible(from,q))continue;
    point=q;best=alignment;
  }
  return point;
}

// A gun round and a missile must meet at the same time, not just cross
// the same point on different ticks. One tracer can only kill one round.
export function intercept(g:Sortie,dt:number){
  if(!g.shots.some(s=>!guided(s)))return;
  const missiles=g.shots.filter(guided);
  for(const bullet of g.shots){
    if(guided(bullet)||bullet.life<=0)continue;
    let first=Infinity,victim:Shot|undefined;
    for(const m of missiles){
      if(m.life<=0||friendly(m)===friendly(bullet))continue;
      const offset=sub(m.pos,bullet.pos);
      if(abs(offset.z)>20||abs(offset.x)>20||abs(offset.y)>20)continue;
      const v=add(add(vec(),bullet.dir,bullet.speed),m.dir,-m.speed);
      const t=clamp(dot(offset,v)/dot(v,v),0,min(dt,bullet.life,m.life));
      if(t<first&&len(add(offset,v,-t))<=2.25){first=t;victim=m}
    }
    if(!victim)continue;
    const pos=add(victim.pos,victim.dir,victim.speed*first);
    victim.life=bullet.life=0;
    g.burst(pos,10,7,'#ffb54b');
    g.impacts.push({pos,kind:'intercept',age:0,mine:bullet.kind==='cannon'||victim.kind==='fox',
      lost:victim.kind==='fox'});
    if(bullet.kind==='cannon'){g.intercepts++;g.sound('hit')}
    else g.sound('distantHit',1,pos);
  }
}

export function carrierSpeed(level:number,time:number){
  if(level===3)return time<54?10:0;
  if(level===5)return time<90?4:0;
  return time<110?7:0;
}

// Air defence and surface strikes have independent fire-control clocks.
function guard(g:Sortie,e:Unit,i:number){
  if(g.time<(e.scan??0))return;
  e.scan=g.time+.1;
  let threat:Shot|undefined,nearest=650;
  for(const s of g.shots){
    if(!guided(s)||s.life<=0||friendly(s)===!!e.ally)continue;
    const d=sub(e,s.pos),dist=len(d);
    if(dist>nearest||dot(s.dir,d)<dist*.79)continue;
    if(s.target!==e&&len(add(d,s.dir,-dot(d,s.dir)))>85)continue;
    nearest=dist;threat=s;
  }
  if(!threat)return;
  e.dodge=g.time+2.4;
  if(nearest>440)return;
  if(e.defending!==threat&&g.time<(e.gunReady??0))return;
  if(e.defending!==threat){
    e.defending=threat;e.rounds=4;e.gunReady=g.time+7+i%4;
    g.sound('shipGun',1,e);
  }
  const mount=add(e,forward(e.yaw),e.primary?85:52);
  mount.y=e.primary?27:19;
  const point=lead(mount,threat,1150);
  const dir=norm(sub(point,mount));
  g.shots.push({pos:mount,dir,kind:'gun',ally:!!e.ally,ciws:true,speed:1150,life:.48,smoke:0});
  e.rounds=(e.rounds??1)-1;
  e.scan=g.time+.045;
  // Leave a window for a follow-up salvo even when the first shot hits.
  if(!e.rounds)e.defending=undefined;
}

// Project both oriented waterlines on each hull's longitudinal and
// transverse axes. This permits close parallel passes in a crowded channel.
function clearWater(g:Sortie,e:Unit,x:number,z:number,yaw:number){
  const sx=sin(yaw),cz=cos(yaw),l=e.primary?153:108,w=e.primary?37:16;
  for(const o of g.ships){
    if(o===e||!o.hp)continue;
    const dx=o.x-x,dz=o.z-z;
    if(abs(dx)>325||abs(dz)>325)continue;
    const ol=o.primary?153:108,ow=o.primary?37:16;
    const a=abs(cos(o.yaw-yaw)),b=abs(sin(o.yaw-yaw));
    if(abs(dx*sx+dz*cz)>l+ol*a+ow*b||abs(dx*cz-dz*sx)>w+ol*b+ow*a)continue;
    const u=sin(o.yaw),v=cos(o.yaw);
    if(abs(dx*u+dz*v)>ol+l*a+w*b||abs(dx*v-dz*u)>ow+l*b+w*a)continue;
    return false;
  }
  return true;
}

function navigate(g:Sortie,e:Unit,i:number,dt:number){
  if(e.moored)return;
  if(e.primary&&g.carrier){
    const vz=carrierSpeed(g.level,g.time)*(e.ally?1:-1);
    const speed=clearWater(g,e,e.x,e.z+vz*dt,e.yaw)?vz:0;
    e.velocity=vec(0,0,speed);e.z+=speed*dt;
    return;
  }
  if(g.time>=(e.helm??0)){
    e.helm=g.time+.25;
    e.origin??=vec(e.x,e.y,e.z);
    const dir=e.ally?1:-1;
    const strait=g.level===6;
    const mid=strait?1800:g.level===3?1880:e.origin.z;
    const span=strait?825+(i%3)*120:g.level===3?700:300;
    if(e.z>mid+span)e.course=-1;
    else if(e.z<mid-span)e.course=1;
    const sign=e.course??dir;
    const lane=e.lane??e.origin.x;
    const targetX=lane+sign*(strait?92:75)+sin(g.time*.13+i*2.2)*55;
    let heading=aimAngle(e,vec(targetX,0,e.z+sign*280));
    if((e.dodge??0)>g.time)heading+=i%2?.51:-.51;
    const ahead=add(e,forward(e.yaw),180);
    if(g.heightAt(ahead.x,ahead.z)>0||g.heightAt(ahead.x+52,ahead.z)>0||g.heightAt(ahead.x-52,ahead.z)>0){
      // Commit to the turn until clear of the headland instead of
      // alternating between the patrol heading and the shore every scan.
      e.escapeYaw=aimAngle(e,e.origin);
      if(hypot(e.x-e.origin.x,e.z-e.origin.z)<170)e.escapeYaw=e.yaw+1.6;
      e.breakUntil=g.time+8;
    }
    if(e.escapeYaw!==undefined&&g.time<(e.breakUntil??0)){
      heading=e.escapeYaw;
    }
    let brake=false;
    for(const other of g.ships){
      if(other===e||!other.hp)continue;
      const gap=hypot(other.x-e.x,other.z-e.z);
      if(gap>(other.primary?360:295))continue;
      const bearing=wrap(aimAngle(e,other)-e.yaw);
      if(abs(bearing)>(other.primary&&gap<170?1.65:1.16))continue;
      heading=e.yaw+(bearing>.02?-1:1)*.92;
      brake=gap<220;
    }
    e.heading=heading;
    e.cruise=brake?5:strait?21+i%6:12+i%4;
  }
  const turn=wrap((e.heading??e.yaw)-e.yaw);
  const yaw=e.yaw+clamp(turn,-.17*dt,.17*dt);
  const speed=(e.cruise??12)*max(.35,cos(turn))*(e.hp<e.maxHp*.35?.66:1);
  e.speed=(e.speed??speed)+(speed-(e.speed??speed))*dt*1.8;
  const v=add(vec(),forward(yaw),e.speed);
  const bow=add(e,forward(yaw),e.primary?160:112);
  const x=e.x+v.x*dt,z=e.z+v.z*dt;
  if(g.heightAt(bow.x,bow.z)>0||g.heightAt(x,z)>0||!clearWater(g,e,x,z,yaw)){
    e.velocity=vec();
    if(clearWater(g,e,e.x,e.z,yaw))e.yaw=yaw;
    else if(!g.heightAt(x,z)&&!g.heightAt(bow.x,bow.z)&&clearWater(g,e,x,z,e.yaw)){e.x=x;e.z=z;e.velocity=v}
    return;
  }
  e.yaw=yaw;e.velocity=v;e.x=x;e.z=z;
}

export function navalActions(g:Sortie,e:Unit,i:number,dt:number){
  const coastal=e.site==='battery';
  if(!coastal){
    navigate(g,e,i,dt);
    guard(g,e,i);
  }
  if(!g.carrier||e.moored)return;
  e.salvo=(e.salvo??(coastal?10+i%4*3:3+i%4*1.45))-dt;
  if(e.salvo>0)return;
  const fleet=g.ships.filter(o=>o.hp&&!!o.ally!==!!e.ally);
  const flagship=e.ally?g.enemyCarrier:g.carrier;
  const escorts=fleet.filter(o=>!o.primary);
  const n=e.volley??0;
  let target:Unit|undefined;
  if(g.level===6){
    const active=escorts.length?escorts:fleet;
    const nearby=active.filter(o=>len(sub(o,e))<4000).sort((a,b)=>len(sub(a,e))-len(sub(b,e)));
    if(nearby.length)target=nearby[(i+n)%min(5,nearby.length)];
  }else if(g.level===5)target=escorts.length?escorts[(i+n)%escorts.length]:flagship;
  else target=n%2===1&&flagship?.hp?flagship:fleet[i%fleet.length];
  if(e.ally&&g.fleetOrder==='集中攻撃')target=g.objectives.find(o=>o.hp&&o.type==='ship')??target;
  if(e.ally&&g.fleetOrder==='母艦護衛'){
    const base=g.carrier;
    target=fleet.sort((a,b)=>len(sub(a,base))-len(sub(b,base)))[0];
  }
  if(e.ally&&g.focus?.hp&&g.focus.type==='ship')target=g.focus;
  if(target?.hp){
    g.sound('salvo',1,e);
    const pos=vec(e.x,e.y+18,e.z);
    g.shots.push({pos,dir:norm(sub(target,pos)),kind:'naval',ally:!!e.ally,
      target,speed:205,life:22,smoke:0});
  }
  e.volley=n+1;
  e.salvo=(coastal?(g.level===6?13:25):g.level===6?9:11)+i%3;
}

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
    e.defending=threat;e.rounds=4;e.gunReady=g.time+10+i%4;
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

// Hold a moving station. The advance line passes through the channel;
// the rear line stays between the carrier and the fighting.
function station(g:Sortie,e:Unit,dir:number){
  const base=e.ally?g.carrier:g.enemyCarrier;
  if(!base?.hp)return;
  const escort=e.ally&&g.fleetOrder==='母艦護衛';
  const strait=g.level===6;
  const advance=strait&&e.screen&&!escort;
  const start=e.origin!;
  const lane=e.lane??start.x;
  const x=lane+dir*(strait?96:48);
  const offset=strait?Math.abs(lane)/435:Math.abs(lane-base.x)/500;
  const depth=strait?(escort?(e.screen?1250:660):1320)-offset*115:780-offset*225;
  const z=advance?1800+dir*(min(930,g.time*24-475)-offset*72):
    base.z+dir*(escort?depth*.78:depth);
  const rate=advance?(g.time<59?24:0):carrierSpeed(g.level,g.time);
  const error=(z-e.z)*dir;
  if(escort&&error< -160)return {speed:16,heading:aimAngle(e,vec(x,0,z))};
  // Reduce way near the assigned station instead of circling the flagship.
  const speed=clamp(rate+error*.066,0,advance?26:17);
  const heading=aimAngle(e,vec(x,0,e.z+dir*max(170,speed*15)));
  // Once on station, patrol across the screen instead of stopping dead.
  if(rate===0&&error<145){
    const phase=(g.time-(advance?59:g.level===3?54:g.level===5?90:110))*.052;
    const sweep=sin(phase)*dir;
    const point=vec(x+175*sweep,0,z+dir*88*cos(phase));
    return {speed:clamp(hypot(point.x-e.x,point.z-e.z)*.095,4,12),heading:aimAngle(e,point)};
  }
  return {speed,heading};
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
    const mid=g.level===7?1680:strait?1800:g.level===3?1880:e.origin.z;
    const span=g.level===7?620:strait?825+(i%3)*120:g.level===3?700:300;
    if(e.z>mid+span)e.course=-1;
    else if(e.z<mid-span)e.course=1;
    const sign=e.course??dir;
    const lane=e.lane??e.origin.x;
    const targetX=lane+sign*(strait?92:75)+sin(g.time*.13+i*2.2)*55;
    let heading=aimAngle(e,vec(targetX,0,e.z+sign*280));
    const slot=station(g,e,dir);
    if(slot)heading=slot.heading;
    else if(g.level===7&&e.hp>e.maxHp*.35){
      const leader=g.ships.find(v=>v.ally===e.ally&&v.hp>v.maxHp*.35);
      if(leader&&leader!==e&&Math.abs(leader.z-e.z)>430)
        heading=aimAngle(e,vec(lane,0,leader.z-dir*270));
    }
    const dodging=(e.dodge??0)>g.time;
    if(dodging)heading+=i%2?.51:-.51;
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
    let brake=false,avoiding=false,closest=Infinity;
    for(const other of g.ships){
      if(other===e||!other.hp)continue;
      const gap=hypot(other.x-e.x,other.z-e.z);
      if(gap>closest||gap>(other.primary?405:340))continue;
      const bearing=wrap(aimAngle(e,other)-e.yaw);
      if(abs(bearing)>(other.primary&&gap<170?1.65:1.16))continue;
      closest=gap;avoiding=true;
      // Both give way to starboard in a head-on encounter.
      const headOn=abs(bearing)<.32&&cos(other.yaw-e.yaw)<-.7;
      heading=e.yaw+(headOn||bearing<0?1:-1)*.78;
      brake=gap<245;
    }
    e.heading=heading;
    e.cruise=brake?4:avoiding||dodging||g.time<(e.breakUntil??0)?12:slot?.speed??(strait?19:12+i%4);
  }
  const turn=wrap((e.heading??e.yaw)-e.yaw);
  const yaw=e.yaw+clamp(turn,-.17*dt,.17*dt);
  const speed=(e.cruise??12)*max(.35,cos(turn))*(e.hp<e.maxHp*.35?.66:1);
  e.speed=(e.speed??speed)+(speed-(e.speed??speed))*dt*.42;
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
  if((!g.carrier&&g.level!==7)||e.moored||(e.type==='ship'&&e.equipment===4))return;
  e.salvo=(e.salvo??(coastal?13+i%4*4:4+i%4*1.6))-dt;
  if(e.salvo>0)return;
  const n=e.volley??0;
  if(n>=18)return;
  const opponents=e.ally?g.entities:g.allies;
  const base=e.ally?g.carrier:g.enemyCarrier;
  const guardBase=e.ally&&g.fleetOrder==='母艦護衛'&&base?.hp;
  const focus=e.ally?g.focus:null;
  const order=e.ally&&g.fleetOrder==='集中攻撃';
  // Rotate fire missions between the sea and the coast. Keep a shared
  // target clock so nearby ships don't all expend a salvo on one contact.
  const shoreTurn=!coastal&&!guardBase&&(i+n)%3===0;
  let target:Unit|undefined,best=Infinity;
  for(const o of opponents){
    if(!o.hp||o.type==='jet'||(coastal&&o.type!=='ship'))continue;
    const land=o.type!=='ship';
    const explicit=focus===o;
    if(land&&!explicit&&o.site!=='fortress'&&o.site!=='battery'&&o.type!=='sam')continue;
    if((o.nextStrike??0)>g.time)continue;
    const range=len(sub(o,e));
    if(range>3950||range<210)continue;
    let score=guardBase?len(sub(o,base!)):range;
    if(shoreTurn!==land)score+=4400;
    if(land&&o.type==='sam'&&!o.site)score+=840;
    if(o.primary&&!guardBase)score+=n%3===1?-1550:950;
    if(o.commandShip&&n%3===2)score-=1400;
    if(order&&g.objectives.includes(o))score-=6000;
    if(explicit)score-=12000;
    if(score<best){best=score;target=o}
  }
  if(!target){e.salvo=1.5+i%4*.4;return}
  target.nextStrike=g.time+(target===focus||order?3:coastal?6:4.5);
  g.sound('salvo',1,e);
  const pos=vec(e.x,e.y+18,e.z);
  const direction=sub(target,pos);
  if(target.type!=='ship')direction.y+=min(260,len(direction)*.26);
  g.shots.push({pos,dir:norm(direction),kind:'naval',ally:!!e.ally,
    target,speed:205,life:22,smoke:0});
  e.volley=n+1;
  e.salvo=(coastal?29:e.primary?32:g.level===6?17:16)+(i+n)%5;
  if(e.equipment!==undefined)e.salvo*=coastal?(e.equipment===3?.83:1.06):[1.3,.8,.94,1.12,1][e.equipment];
}

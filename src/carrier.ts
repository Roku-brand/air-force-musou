import {carrierSpeed} from './naval.ts';
import {abs,add,aimAngle,clamp,cos,forward,hypot,max,min,sin,vec,wrap,PI} from './math.ts';
import {approach} from './physics.ts';
import type {Sortie} from './sortie.ts';
import type {PilotInput,Unit} from './types.ts';

export type DeckPhase='parked'|'launch'|'return'|'final'|'landed'|null;
const center=-6,deckY=24;
export function park(g:Sortie){
  const a=g.carrier!,p=g.player;
  g.deck='parked';g.deckTime=0;
  g.turn=g.pitchRate=g.boost=g.stall=g.warning=0;
  Object.assign(p,{x:a.x+center,y:deckY,z:a.z-102,yaw:0,pitch:0,roll:0,speed:0});
  g.camYaw=g.camPitch=g.camRoll=0;
  g.clearance=deckY-21;
}
function touchdown(g:Sortie){
  const p=g.player;
  g.deck='landed';g.deckTime=0;g.turn=g.pitchRate=g.stall=g.warning=0;
  p.yaw=0;g.camYaw=wrap(g.camYaw);
}
export function tryLanding(g:Sortie){
  const a=g.carrier,p=g.player;
  if(!a?.hp||g.deck)return;
  if(abs(p.x-a.x-center)<14&&p.z-a.z>=-157&&p.z-a.z<-35&&p.y>=21&&p.y<=30&&
     abs(p.roll)<.35&&abs(wrap(p.yaw))<.32&&p.pitch>=-.29&&p.pitch<.085&&p.speed<=115){
    touchdown(g);
  }
}
// Player carriers sail north. The localizer intercept is behind the stern,
// leaving a full approach leg to line up and descend. L toggles the assist.
export function deckFlight(g:Sortie,dt:number,input:PilotInput){
  const a=g.carrier!,p=g.player;
  const command=!!input.deck&&!g.deckHeld;
  g.deckHeld=!!input.deck;
  const previous=g.deckTime;
  g.deckTime+=dt;
  if(command){
    if(!g.deck&&!g.objectivesMet){g.deck='return';g.deckTime=0}
    else if(g.deck==='return'||g.deck==='final'){g.deck=null;g.pitchRate=g.turn=0;g.camYaw=p.yaw}
  }
  if(!g.deck)return;
  const x=a.x+center,drift=a.velocity?.z??carrierSpeed(g.level,g.time);
  g.stall=g.warning=g.turn=g.pitchRate=0;
  g.boost=approach(dt,g.boost,g.deck==='launch'?1:0,4);
  g.precision=false;
  if(g.deck==='parked'||g.deck==='landed'){
    if(g.deck==='landed'){
      p.hp=min(g.plane.hp,p.hp+dt*g.plane.hp/6);
      if(!g.limited)p.ammo=min(g.capacity,p.ammo+Math.floor(g.deckTime*6)-Math.floor(previous*6));
      g.hot=false;g.heat=0;g.flareCooldown=0;
    }
    // Arrest on the aft deck without snapping back to the catapult.
    p.speed=max(0,p.speed-105*dt);
    p.x=approach(dt,p.x,x,5);p.y=approach(dt,p.y,deckY,7);
    p.roll=approach(dt,p.roll,0,6);p.pitch=approach(dt,p.pitch,0,6);
    // Before the first launch the simulation clock and carrier are frozen.
    if(g.deck==='landed'||command||input.thrust>0)p.z+=(p.speed+drift)*dt;
    g.clearance=p.y-21;
    if(command||input.thrust>0){g.deck='launch';g.deckTime=p.speed/40}
    return forward(0);
  }
  if(g.deck==='launch'){
    p.x=approach(dt,p.x,x,5);p.roll=approach(dt,p.roll,0,6);
    const t=g.deckTime;
    p.speed=min(max(102,g.plane.cruise),t*40);
    p.pitch=clamp((p.z-a.z-12)/280,0,.29)*clamp((318-p.z+a.z)/98,0,1);
    p.z+=(p.speed*cos(p.pitch)+drift)*dt;p.y+=p.speed*sin(p.pitch)*dt;
    g.clearance=p.y-(p.z-a.z<151?21:0);
    if(p.z-a.z>=318){g.deck=null;g.boost=0}
    return forward(0,p.pitch);
  }
  const returning=g.deck==='return';
  const goal=vec(x,150,a.z-(returning?1020:85));
  const distance=hypot(goal.x-p.x,goal.z-p.z);
  const remaining=a.z-p.z;
  const heading=returning?aimAngle(p,goal):Math.atan2(x-p.x,max(45,min(180,remaining-85)));
  const rate=clamp(wrap(heading-p.yaw)*3,-.89,.89);
  p.yaw+=rate*dt;
  p.roll=approach(dt,p.roll,rate*.85,4);
  const speed=returning?clamp(distance*.5,83,g.plane.fast):max(65,g.plane.slow);
  p.speed=approach(dt,p.speed,speed,2);
  const desiredY=returning?(distance>1500?235:150):clamp(25+(remaining-103)*.144,25,150);
  const pitch=clamp(Math.atan2(desiredY-p.y,max(35,p.speed*.77)),-.53,.55);
  p.pitch=approach(dt,p.pitch,pitch,4.5);
  const dir=forward(p.yaw,p.pitch);
  Object.assign(p,add(p,dir,p.speed*dt));
  if(g.carrier&&returning&&distance<160){g.deck='final';g.deckTime=0}
  if(!returning&&remaining<151&&abs(p.x-x)<14&&p.y<32)touchdown(g);
  else if(!returning&&(remaining<85||g.deckTime>32)){g.deck='return';g.deckTime=0}
  return dir;
}

// A deck cycles aircraft indefinitely, up to the number of active slots.
export function launchInterval(g:Sortie,carrier:Unit){
  const count=(list:Unit[])=>list.filter(j=>j.type==='jet'&&j.hp>0&&!j.retreat).length;
  const pressure=count(g.entities)-count(g.allies);
  const vulnerable=g.player.hp/g.plane.hp<=.4;
  const delay=(g.level>=5?9:12)+clamp(pressure-1,-2,3)*1.5+(vulnerable?5:0);
  return carrier.ally?clamp(19-delay,6,14):clamp(delay,7,20);
}
export function manageCarrier(g:Sortie,carrier:Unit){
  if(!carrier.hp)return;
  const squad=carrier.ally?g.allies:g.entities;
  if(carrier.ally&&g.wingOrders){
    const alive=squad.filter(j=>j.type==='jet'&&j.hp).length;
    const mode=g.wingOrders.reinforce;
    if(alive>=g.wingStrength)g.replacing=false;
    if(mode==='補充なし'||(g.wingReserve!==undefined&&alive>=g.wingStrength))return;
    if(mode==='半数損失時'){
      if(alive*2<=g.wingStrength)g.replacing=true;
      if(!g.replacing)return;
    }
  }
  const due=squad.find(j=>j.type==='jet'&&!j.hp&&g.time-(j.damagedAt??0)>=4&&
    (!carrier.ally||g.wingReserve===undefined||j.damagedAt===undefined));
  if(!due||g.time<(carrier.nextLaunch??0))return;
  if(carrier.ally&&g.deck&&g.deck!=='return'&&g.deck!=='landed')return;
  carrier.nextLaunch=g.time+launchInterval(g,carrier);
  if(carrier.ally&&g.wingReserve!==undefined)g.wingReserve--;
  carrier.lastLaunch=g.time;
  const dir=carrier.ally?1:-1;
  // While the player is being serviced, launch from the forward catapult.
  const offset=carrier.ally&&g.deck==='landed'?55:-75;
  Object.assign(due,{retreat:0,missiles:8,bullets:160,endurance:210,hp:due.maxHp,x:carrier.x-dir*6,y:25,z:carrier.z+dir*offset,
    yaw:carrier.ally?0:PI,pitch:0,bank:0,speed:46,turnRate:0,breakUntil:0,hit:0,tracking:0,
    tracked:undefined,gunTarget:undefined,escapeYaw:undefined,rounds:0,velocity:vec(),cd:6,gunWait:5,launchTime:0,damagedAt:undefined});
  g.missileReady.delete(due);
  for(const s of g.shots)if(s.target===due)s.target=null;
}
export function launchWing(e:Unit,dt:number){
  const t=e.launchTime!+dt;
  e.launchTime=t;e.speed=min(138,46+39*t);
  e.pitch=clamp((t-1.25)*.28,0,.32);
  const dir=forward(e.yaw,e.pitch);
  Object.assign(e,add(e,dir,e.speed*dt));
  e.velocity=add(vec(),dir,e.speed);
  if(t>=4)e.launchTime=undefined;
}

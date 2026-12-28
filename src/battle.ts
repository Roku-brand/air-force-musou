import type {Sortie} from './sortie.ts';
import type {Unit,Target} from './types.ts';
import {add,forward,len,sub,vec} from './math.ts';

// Pairs break formation when engaging a nearby target.
export function coordinate(g:Sortie,e:Unit,target:Target|null,range:number){
  if(!g.wingOrders||g.command||range<850)return target;
  if(e.ally&&g.player.hp&&(e.slot??0)<2){
    const threat=g.lockedBy[0]??g.entities.find(j=>j.hp&&j.type==='jet'&&j.tracked===g.player);
    if(threat&&len(sub(e,threat))<1850)return threat;
  }
  const lead=e.lead;
  if(!lead?.hp||lead.retreat||lead.launchTime!==undefined)return target;
  if(lead.tracked?.hp&&len(sub(e,lead.tracked))<1500)return lead.tracked;
  if(target&&range<1570)return target;
  const pos=add(add(lead,forward(lead.yaw),-195),forward(lead.yaw+Math.PI/2),225);
  pos.y+=45;
  return pos;
}
export function reserveFlight(g:Sortie,e:Unit,i:number,dt:number){
  e.endurance=(e.endurance??(190+(i%5)*12))-dt*(.75+(e.speed??100)/420);
  const low=e.endurance<=0||(e.missiles===0&&e.bullets===0)||e.hp/e.maxHp<=.31;
  if(!low&&!e.retreat)return false;
  if(g.objectives.includes(e))return false;
  e.retreat=(e.retreat??0)+dt;
  const home=e.ally?g.carrier:g.enemyCarrier;
  const point=home?.hp?vec(home.x,170,home.z):vec((i%2?1:-1)*640,320,e.ally?-2600:5600);
  if(len(sub(e,point))<230||e.retreat>48){
    e.withdrawn=(e.withdrawn??0)+1;
    e.hp=0;e.damagedAt=g.time;e.tracked=undefined;
    for(const shot of g.shots)if(shot.target===e)shot.target=null;
    return true;
  }
  if(e.retreat===dt){e.breakUntil=0;e.tracked=undefined}
  g.maneuver(e,i,point,Infinity,dt);
  return true;
}

import type {Aircraft,Player,Unit,Vec} from './types.ts';
import {axes,add,clamp,dot,forward,len,min,sub,vec} from './math.ts';

// Stations are local to the aircraft, including roll and pitch.
export function station(plane:Aircraft,slot:number){
  const side=slot%2?1:-1,index=Math.floor(slot/2);
  if(plane.id==='b2')return vec(side*2.4,-1.45,.35);
  const span=plane.tip[0];
  return vec(side*span*(.43+index*.135),plane.id==='zero'?-.78:-.88,
    plane.tip[1]*(.21+index*.11));
}
export function mounted(p:Player,offset:Vec){
  const [r,u,f]=axes(p.yaw,p.pitch,p.roll);
  return add(add(add(p,r,offset.x),u,offset.y),f,offset.z);
}
export function rackSize(count:number){return count>20?6:count>12?4:2}

// Arcade pursuit: follow the tail on crossing passes, converge on the
// airframe at close range. Never extrapolate the next aircraft position.
export function chasePoint(pos:Vec,jet:Unit){
  const facing=forward(jet.yaw,jet.pitch),d=sub(jet,pos),range=len(d);
  const side=clamp((dot(d,facing)/(range||1)+.88)*2.8,0,1);
  const trail=min(82,range*.105)*side*clamp((range-55)/360,0,1);
  return add(jet,facing,-trail);
}

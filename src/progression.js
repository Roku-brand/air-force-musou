import {spend} from './treasury.js';
// Real-time timers survive closing the page. The next refill keeps its deadline
// when another flight starts while the tank is already below capacity.
export const interval=15*60*1000;
export const thresholds=[0,55,125,210,315,465,655,900,1220,1650,2200,2900,3800,4950,6450,8400,10900,14100,18200];
export const highestGrade=a=>Math.max(0,thresholds.findLastIndex(x=>x<=a.xp));
export function progress(a){
  const grade=highestGrade(a),span=thresholds[grade+1]-thresholds[grade]||1;
  return {grade,span,value:grade===18?1:a.xp-thresholds[grade]};
}
export function migrateGrade(a){
  if(a.gradeCurve)return;
  const old=Math.min(18,Math.floor(a.xp/500));
  const next=thresholds[old+1]??thresholds[old]+500;
  a.xp=thresholds[old]+Math.floor((a.xp-500*old)*(next-thresholds[old])/500);
  a.gradeCurve=1;
}
export function clock(ms){
  const n=Math.ceil(Math.max(0,ms)/1000);
  return Math.floor(n/60)+':'+String(n%60).padStart(2,'0');
}
export function fuelStatus(a,now=Date.now()){
  const f=a.fuel??={value:5,at:0};
  if(f.value<5&&now>=f.at){
    const steps=1+Math.floor((now-f.at)/interval);
    f.value=Math.min(5,f.value+steps);
    f.at=f.value===5?0:f.at+steps*interval;
  }
  return {value:f.value,wait:f.at?Math.max(0,f.at-now):0,free:!!(a.cheats&&a.unlimitedFuel)};
}
export function consume(a,now=Date.now()){
  const f=fuelStatus(a,now);
  if(f.free)return true;
  if(!f.value)return false;
  if(f.value===5)a.fuel.at=now+interval;
  a.fuel.value--;
  return true;
}
export function serviceStatus(a,id,now=Date.now()){
  const entry=a.maintenance?.[id];
  return {uses:entry?.uses||0,wait:Math.max(0,(entry?.until||0)-now)};
}
export function startDuty(a,g){
  if(!g.limited)return;
  const dispatched={};
  for(const e of g.allies){
    if(!e.hp||e.unitId==null)continue;
    dispatched[e.unitId]=(dispatched[e.unitId]||0)+1;
  }
  a.duty={id:g.plane.id,dispatched};
}
// Count each launch once, including an abandoned operation on the next load.
export function finishDuty(a,now=Date.now(),battle){
  if(!a.duty)return 0;
  const {id,dispatched}=a.duty;
  delete a.duty;
  let serviced=0;
  function fly(item,lost=false){
    const overhaul=++item.uses>=5;
    if(overhaul)item.uses=0;
    if(overhaul||lost){
      item.until=now+(overhaul?interval:0)+(lost?300000:0);
      serviced++;
    }
  }
  fly((a.maintenance??={})[id]??={uses:0},battle?.player.hp===0);
  const pools=a.forces.service??={};
  for(const [unit,n] of Object.entries(dispatched)){
    let losses=battle?.allies.filter(e=>e.unitId===+unit&&e.losses).length??0;
    const pool=pools[unit]??=[];
    for(let i=0,left=n;left>0;i++){
      const item=pool[i]??={uses:0};
      if(item.until>now)continue;
      fly(item,losses-- > 0);left--;
    }
  }
  return serviced;
}
export function servicing(f,id,now=Date.now()){
  return (f.service?.[id]??[]).filter(o=>o.until>now);
}
export const repairPrice=100000000;
export function expedite(a,items,now=Date.now(),branch='air'){
  const due=items.filter(o=>o?.until>now);
  const cost=due.length*repairPrice;
  if(!spend(a,branch,cost))return false;
  for(const o of due)o.until=0;
  return true;
}

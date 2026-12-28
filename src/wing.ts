import type {Sortie} from './sortie.ts';
import type {Unit,Target} from './types.ts';
import {add,forward,len,sub} from './math.ts';

export function assignedTarget(g:Sortie,e:Unit,contact:Target|null,range:number){
  const {shape,mission,stance}=g.wingOrders!;
  const threshold=stance==='慎重'?890:stance==='積極'?1980:1370;
  const p=g.player;
  if(mission==='対地攻撃'&&range>560){
    let best:Unit|undefined,score=Infinity;
    for(const o of g.entities){
      if(!o.hp||o.type==='jet')continue;
      const d=len(sub(o,e))-(o.primary||o.required?900:0);
      if(d<score){best=o;score=d}
    }
    if(best)return best;
  }
  if(mission==='護衛'){
    let best:Unit|undefined,score=threshold;
    for(const o of g.entities){
      if(!o.hp||o.type!=='jet')continue;
      const d=len(sub(o,p));
      if(d<score){best=o;score=d}
    }
    if(best)return best;
  }else if(mission==='制空'&&contact)return contact;
  else if(range<threshold||shape==='分散')return contact;
  const i=e.slot??0,row=1+Math.floor(i/2),side=i%2?1:-1;
  const lateral=shape==='縦隊'?0:side*row*(shape==='分散'?320:165);
  const trail=shape==='横隊'?0:shape==='縦隊'?(i+1)*180:row*155;
  const point=add(add(p,forward(p.yaw),-trail+150),forward(p.yaw+Math.PI/2),lateral);
  point.y=Math.max(120,p.y+25+row*12);
  return point;
}

// Positions use the same metres as the tactical chart.
export function recordTrack(g:Sortie){
  if(!g.wingOrders||g.time<g.nextSample)return;
  g.nextSample=g.time+5;
  const points:number[][]=[];
  for(const o of g.allies){
    if(!o.hp||!(o.type==='jet'||o.type==='ship'))continue;
    points.push([o.primary?15:o.unitId??0,Math.round(o.x),Math.round(o.z)]);
  }
  g.track.push([Math.round(g.time),...points]);
  if(g.track.length>120)g.track.shift();
}

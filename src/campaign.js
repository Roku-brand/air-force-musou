import {aircraft,missions,missionAt,Sortie} from './sortie.ts';
const $=id=>document.getElementById(id);
const percentage=(a,b)=>b?Math.round(a/b*100)+'%':'—';
export const defaults={difficulty:1,weather:0,hour:2,axisX:100,axisY:100,dead:10.5,invert:0,swap:0,stickSize:100,keySize:100,opacity:100,
  engineVol:100,weaponVol:100,impactVol:100,radioVol:100,uiVol:100,shadow:1,reflection:1,cloud:1,fx:1,range:100,resolution:100,fps:60,vibration:0};
export const recommendation=[1,2,4,1,2,4,1];
export function archive(a,g,old,rank,ranks){
  const s=a.stats,w=g.result==='win',grade=w?g.player.hp>=g.plane.hp*.9?'S':g.player.hp>=g.plane.hp*.6?'A':g.player.hp>=g.plane.hp*.3?'B':'C':'—';
  if(w){
    const r=a.records[g.level];
    if(!r.grade||'SABC'.indexOf(grade)<'SABC'.indexOf(r.grade))r.grade=grade;
  }
  const sec=Math.round(g.time);
  s.time=(s.time||0)+sec;s.combo=Math.max(s.combo||0,g.best);
  const history=a.log??=[];
  history.unshift({i:g.level,grade,plane:g.plane.id,time:sec,kills:g.kills,promotion:rank>old?ranks[rank]:'',date:new Date().toLocaleDateString('ja-JP')});
  history.length=Math.min(history.length,40);
  if(rank>old)(a.promotions??=[]).push(history[0]);
  const by=a.byPlane??={};
  const record=by[g.plane.id]??={jets:0,ships:0,time:0};
  record.jets+=g.aircraftKills;record.ships+=g.shipKills;record.time+=sec;
  for(const key of ['rounds','hits']){
    s[key]??=[0,0];
    g[key].forEach((n,i)=>s[key][i]+=n);
  }
  const team=a.team;
  team.damage=g.allies.filter(o=>o.hp<o.maxHp&&(!o.name.includes('艦載機')||o.damagedAt!==undefined)).map(o=>({name:o.name,hp:o.hp,max:o.maxHp}));
  team.morale=Math.min(100,Math.max(0,team.morale+(w?8:-6)-team.damage.length));
  team.skill+=g.assists+(w?3:1);
  team.xp[team.pilot]+=g.assists+(w?3:1);
}
export function logbook(a,ranks,rank){
  const s=a.stats;
  const ratio=i=>percentage(s.hits?.[i],s.rounds?.[i]);
  const grid=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>';
  return '<div class="columns log"><section><h3>飛行記録　／　'+ranks[rank]+'</h3>'+grid('飛行時間',Math.floor((s.time||0)/60)+'分 '+(s.time||0)%60+'秒')+grid('最大連続撃破',s.combo||0)+grid('機銃命中率',ratio(0))+grid('ミサイル命中率',ratio(1))+'<h3>機種別　撃墜 ／ 撃沈</h3>'+aircraft.map(p=>{
    const r=a.byPlane?.[p.id];return grid(p.name,(r?.jets||0)+' 機　／　'+(r?.ships||0)+' 隻');
  }).join('')+'</section><section><h3>昇進履歴</h3>'+((a.promotions||[]).map(o=>grid(o.date,o.promotion)).join('')||'昇進記録なし')+'<h3>戦闘履歴　直近40件</h3>'+((a.log||[]).map(o=>grid(o.grade+'　'+missionAt(o.i)[0],aircraft.find(p=>p.id===o.plane).name+' ／ '+o.kills+' 撃破 ／ '+o.time+'秒')).join('')||'出撃記録なし')+'</section></div>';
}
export function campaignPlan(i,plan,save){
  const g=new Sortie(i),p=plan.routes??={},r=p[i]??={points:[],priority:-1};
  const box=document.createElement('section');box.className='route-editor';
  box.innerHTML='<h3>進行ルート　／　地図をタップして僚機の経由地を指定</h3><svg viewBox="0 0 400 200"></svg><div><select aria-label="優先目標"></select><button>ルート消去</button><button class="primary">作戦保存</button></div>';
  $('info').append(box);
  const svg=box.querySelector('svg'),sel=box.querySelector('select'),[clear,commit]=box.querySelectorAll('button');
  sel.add(new Option('優先目標　自動',-1));
  g.objectives.forEach((o,j)=>sel.add(new Option(o.name,j)));
  sel.value=r.priority;
  const points=r.points.slice();
  const far=Math.max(4400,...g.entities.map(o=>o.z+500)),span=Math.max(2500,...g.entities.map(o=>Math.abs(o.x)+250));
  const xy=o=>[200+o.x/span*200,185-o.z/far*180];
  function render(){
    svg.innerHTML='<polyline points="'+[g.player,...points].map(xy).join(' ')+'" stroke="#ffac34" fill="none" stroke-width="2"/>'+[g.player,...points,...g.objectives].map((o,k)=>{
      const [x,y]=xy(o);return '<circle cx="'+x+'" cy="'+y+'" r="'+(o===g.objectives[+sel.value]?7:4)+'" fill="'+(k>points.length?'#ff665c':'#fff')+'"/>';
    }).join('');
    commit.textContent='作戦保存';
  }
  svg.onclick=e=>{
    const q=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse());
    if(points.length<8&&q.x>=0&&q.x<=400&&q.y>0&&q.y<185)points.push({x:(q.x-200)*span/200,y:350,z:(185-q.y)*far/180});render();
  };
  clear.onclick=()=>{points.length=0;render()};sel.onchange=render;
  commit.onclick=()=>{p[i]={points:points.slice(),priority:+sel.value};save();commit.textContent='保存済み'};render();
}

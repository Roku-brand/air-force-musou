import {aircraft,missions,Sortie} from './sortie.ts';
const $=id=>document.getElementById(id);
const percentage=(a,b)=>b?Math.round(a/b*100)+'%':'—';
export const defaults={difficulty:1,weather:0,hour:2,axisX:100,axisY:100,dead:10.5,invert:0,swap:0,stickSize:100,keySize:100,opacity:100,
  engineVol:100,weaponVol:100,impactVol:100,radioVol:100,uiVol:100,shadow:1,reflection:1,cloud:1,fx:1,range:100,resolution:100,fps:60,vibration:0};
export const recommendation=[1,2,4,1,2,4,1];
export function spec(p,m){
  const weight=(m.armor?.025:0)+(m.part===3?.025:0)+Math.max(0,(m.ammo||20)-20)*.003+(m.missile===2?.02:0);
  return {...p,hp:p.hp+Number(!!m.armor)+Number(m.part===3),turn:p.turn*(1+(m.wing?.1:0)-weight),
    fast:p.fast*(1+(m.engine?.1:0)-weight*.65),weight};
}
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
  }).join('')+'</section><section><h3>昇進履歴</h3>'+((a.promotions||[]).map(o=>grid(o.date,o.promotion)).join('')||'昇進記録なし')+'<h3>戦闘履歴　直近40件</h3>'+((a.log||[]).map(o=>grid(o.grade+'　'+missions[o.i][0],aircraft.find(p=>p.id===o.plane).name+' ／ '+o.kills+' 撃破 ／ '+o.time+'秒')).join('')||'出撃記録なし')+'</section></div>';
}
export function roster(a,save){
  const t=a.team,box=document.createElement('section');
  box.className='personnel';
  $('info').append(box);
  function draw(){
    box.innerHTML='<h3>航空隊長を任命　／　熟練度 '+t.skill+'　士気 '+t.morale+'%</h3><div class="pilots">'+t.order.map(i=>
      '<button data-pilot="'+i+'" aria-pressed="'+(i===t.pilot)+'"><i style="background-position:'+i*100/3+'% 50%"></i><span>'+['HAWK','IRIS','ATLAS','RAY'][i]+'<small>'+['少佐','大尉','中佐','大尉'][i]+'　'+t.xp[i]+' XP</small></span></button>').join('')+'</div><p>タップで任命・ドラッグで序列を入れ替え。隊長の経験と士気が僚機の攻撃間隔に反映されます。</p><h3>前回の損害</h3>';
    for(const o of t.damage){
      const p=document.createElement('p');p.textContent=o.name+'　'+(o.hp?'損傷 '+Math.ceil(o.hp/o.max*100)+'%':'喪失');box.append(p);
    }
    const repair=document.createElement('button');repair.textContent=t.damage.length?'修理・補充して士気を回復':'全隊出撃可能';
    repair.disabled=!t.damage.length;
    repair.onclick=()=>{t.damage=[];t.morale=Math.min(100,t.morale+10);save();draw()};box.append(repair);
    box.querySelectorAll('[data-pilot]').forEach(b=>{
      const i=+b.dataset.pilot;
      b.onclick=()=>{t.pilot=i;save();draw()};
      b.onpointerdown=e=>b.setPointerCapture(e.pointerId);
      b.onpointerup=e=>{
        const dest=document.elementFromPoint(e.clientX,e.clientY)?.closest('[data-pilot]');
        if(!dest||dest===b)return;
        const j=t.order.indexOf(+dest.dataset.pilot),k=t.order.indexOf(i);
        [t.order[j],t.order[k]]=[t.order[k],t.order[j]];save();draw();
      };
    });
  }
  draw();
}
export function zoomMap(visit,select,home){
  const map=document.querySelector('.theater'),wrap=document.createElement('div');
  wrap.className='map-window';map.replaceWith(wrap);wrap.append(map);
  const controls=document.createElement('div');controls.className='map-buttons';
  controls.innerHTML='<button>−</button><button>＋</button><button>全域</button><select aria-label="表示部隊"><option>全戦力</option><option>航空隊</option><option>艦隊</option><option>基地</option></select>';
  wrap.after(controls);
  const units=['jet','ship','base'];
  const layers=[...map.querySelectorAll('button')].map((b,i)=>{
    const g=new Sortie(i),tag=document.createElement('small');b.append(tag);
    return k=>{
      const counts=units.map(type=>g.entities.filter(o=>o.hp&&(type==='base'?!['jet','ship'].includes(o.type):o.type===type)).length);
      tag.textContent=k?counts[k-1]+['',' 機',' 隻',' 基'][k]:'';
      b.style.opacity=k&&!counts[k-1]?.42:1;
    };
  });
  controls.querySelector('select').onchange=e=>layers.forEach(fn=>fn(e.target.selectedIndex));
  let z=1,x=0,y=0,d=0,drag=false;
  function draw(){
    x=Math.max(-map.offsetWidth*(z-1),Math.min(0,x));y=Math.max(-map.offsetHeight*(z-1),Math.min(0,y));
    map.style.transform='translate('+x+'px,'+y+'px) scale('+z+')';map.style.setProperty('--scale',1/z);
  }
  function zoom(next){
    next=Math.min(4,Math.max(1,next));
    x=(x-wrap.clientWidth/2)*next/z+wrap.clientWidth/2;y=(y-wrap.clientHeight/2)*next/z+wrap.clientHeight/2;z=next;draw();
  }
  controls.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>zoom([z/1.4,z*1.4,1][i]));
  const fingers=new Map();
  const dist=()=>{const [a,b]=fingers.values();return b?Math.hypot(a.x-b.x,a.y-b.y):0};
  map.onpointerdown=e=>{if(!fingers.size)drag=false;fingers.set(e.pointerId,e);e.target.setPointerCapture(e.pointerId);d=dist()};
  map.onpointermove=e=>{
    const p=fingers.get(e.pointerId);if(!p)return;
    if(!drag&&Math.hypot(e.x-p.x,e.y-p.y)<4)return;
    drag=true;fingers.set(e.pointerId,e);
    if(d)zoom(z*dist()/d);else{x+=e.x-p.x;y+=e.y-p.y;draw()}d=dist();
  };
  map.onlostpointercapture=map.onpointerup=map.onpointercancel=e=>{fingers.delete(e.pointerId);d=dist()};
  map.addEventListener('click',e=>{if(drag)e.stopPropagation()},true);
  map.onwheel=e=>{e.preventDefault();zoom(z*(e.deltaY<0?1.15:.87))};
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

import {arms} from './personnel.js';
import {units} from './organization.js';
import {missionAt} from './sortie.ts';
const rate=(hits,n)=>n?Math.min(100,Math.round(hits*100/n))+'%':'—';
const score=(title,n)=>'<div><small>'+title+'</small><b>'+n+'</b></div>';

// A carrier can reuse a slot after a loss. Count every launch, not just the
// number of objects left in the scene. Unused reserves never flew.
export function strengthReport(g){
  const rows=new Map();
  for(const e of g.allies){
    const lost=e.losses||0,back=(e.withdrawn||0)+Number(e.hp>0);
    if(!lost&&!back)continue;
    const label=units[e.unitId]?.name??(e.primary?'母艦':e.type==='ship'?'護衛艦隊':e.type==='jet'?'支援航空隊':'基地防衛隊');
    const row=rows.get(label)??{label,id:e.unitId,lost:0,back:0,damaged:0,suffix:e.type==='ship'?'隻':e.type==='jet'?'機':'基'};
    row.lost+=lost;row.back+=back;row.damaged+=Number(e.hp>0&&e.hp<e.maxHp);
    rows.set(label,row);
  }
  return [...rows.values()];
}
export function debrief(g){
  const s=g.summary,rows=strengthReport(g);
  const back=rows.reduce((n,r)=>n+r.back,0),lost=rows.reduce((n,r)=>n+r.lost,0);
  const win=g.result==='win';
  const medal=g.newMedals.length?'<div class="decorations" aria-label="勲章授与">'+g.newMedals.map((title,i)=>'<span style="--delay:'+i*.14+'s"><i aria-hidden="true">★</i>'+title+'</span>').join('')+'</div>':'';
  const overview='<div class="report-overview">'+
    (win?'<div class="flypast"><canvas id="return-view" width="400" height="240" aria-label="帰還した機体"></canvas><small>帰還確認　'+g.plane.name+'</small></div>':'')+
    '<div><div class="report-top"><div class="rating"><small>作戦評価</small><b>'+s.rating+'</b></div><div><strong>'+missionAt(g.level)[0]+'</strong><p>'+g.plane.name+'　／　'+g.time.toFixed(1)+' 秒</p></div></div>'+
    '<div class="report-pay"><b>追加予算　+'+s.pay+(g.limited?'':'（練習40%）')+(s.bonus?'　<small>初回報酬含む</small>':'')+'</b><strong>功績　+'+s.xp+'</strong></div>'+
    '<div class="report-progress">'+s.rank+'<progress max="'+s.span+'" value="'+s.value+'"></progress>'+(s.next?s.next+'まで '+(s.span-s.value):'最高階級')+'</div></div></div>'+
    (g.commission||'')+medal+
    (g.unlocks?.length?'<div class="citations">搭乗解放　'+g.unlocks.join('・')+'</div>':'')+
    (s.xp?'<div class="grant-line">'+g.grants.map((v,i)=>['空軍','海軍','陸軍'][i]+' ＋'+v).join('　')+'</div>':'')+(g.serviced?'<div class="repair-result">整備入り '+g.serviced+'件　整備工場・部隊詳細で確認</div>':'');
  const detail='<div class="report-stats">'+score('敵機撃墜',g.aircraftKills+'機')+score('敵艦撃沈',g.shipKills+'隻')+score('地上目標',g.kills-g.aircraftKills-g.shipKills)+score('味方の戦果',g.assists)+
    score('残存耐久',rate(g.player.hp,g.plane.hp))+score('味方生存率',rate(back,back+lost))+score('ミサイル迎撃',g.intercepts)+score('最大連撃',g.best)+'</div>'+
    '<div class="weapon-results">'+[1,0].map(i=>'<span>'+['機関銃','ミサイル'][i]+'　'+g.hits[i]+' / '+g.rounds[i]+' 命中　<b>'+rate(g.hits[i],g.rounds[i])+'</b></span>').join('')+'</div>';
  const team='<table class="losses"><thead><tr><th>部隊</th><th>出撃</th><th>生存</th><th>うち損傷</th><th>損失</th></tr></thead><tbody>'+
    rows.map(r=>'<tr><td>'+arms(r.suffix==='機'?'air':r.suffix==='隻'?'sea':'land',r.id)+r.label+'</td><td>'+(r.lost+r.back)+r.suffix+'</td><td>'+r.back+'</td><td>'+r.damaged+'</td><td>'+r.lost+'</td></tr>').join('')+
    '</tbody></table><small>自機を除く。補充を含む延べ数。離脱機は生存に含みます。</small>';
  return '<div id="report-tabs">'+['作戦結果','戦闘詳細','部隊別損害'].map((name,i)=>'<button aria-pressed="'+(!i)+'">'+name+'</button>').join('')+'</div>'+
    [overview,detail,team].map((body,i)=>'<section class="report-page" '+(i?'hidden':'')+'>'+body+'</section>').join('');
}
export function bindReport(cue){
  const tabs=document.querySelectorAll('#report-tabs button');
  const pages=document.querySelectorAll('.report-page');
  tabs.forEach((tab,i)=>tab.onclick=()=>{
    cue('switch');
    tabs.forEach((t,j)=>t.setAttribute('aria-pressed',String(i===j)));
    pages.forEach((p,j)=>p.hidden=i!==j);
  });
}

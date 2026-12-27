import {defaults,spec,archive,logbook,roster,zoomMap,campaignPlan,recommendation} from './campaign.js';
import {preferences} from './options.js';
import {aircraft,missions,Sortie} from './sortie.ts';

const $=id=>document.getElementById(id);
const ranks='二等兵 一等兵 上等兵 兵長 伍長 軍曹 曹長 准尉 少尉 中尉 大尉 少佐 中佐 大佐 准将 少将 中将 大将 元帥'.split(' ');
const account={xp:0,cash:0,records:{},kits:{},last:null};
try{Object.assign(account,JSON.parse(localStorage.getItem('sky.base.v1')))}catch{}
export const config=account.preferences??={
  pilot:'第07飛行隊',site:0,time:2,quality:1,volume:80,ambient:45,layout:0,
  squad:'第07飛行隊',leader:0,size:0,position:0,reserve:0
};
config.inset??=0;
for(const [k,v] of Object.entries(defaults))config[k]??=v;
account.team??={morale:90,skill:0,damage:[],pilot:0,xp:[0,0,0,0],order:[0,1,2,3]};
account.favorites??=[];
account.owned??=['falcon'];
export const gradeAt=i=>account.records[i]?.grade??(account.records[i]?'CLEAR':'—');
export const firstBonus=i=>account.records[i]?0:1000*(i+1);
const stats=account.stats??={flights:0,returns:0,jets:0,ships:0};
export const training=account.training??={};
export const plan=account.plan??={airOrder:'自由交戦',fleetOrder:'自由交戦'};
const rank=()=>Math.min(18,Math.floor(account.xp/500));
const funds=()=>account.cash.toLocaleString('ja-JP')+' CR';
const openAccess=true;
const costs=[0,38000,60000,12000,98000];
const required=[0,6,10,2,14];
export const supplies=['標準装備','追加ミサイル ＋6発','放熱器・機銃冷却強化','追加装甲 ＋1'];
const prices=[0,3000,5000,8000];
export const kit=id=>account.kits[id]??={paint:0,part:0};
const commandLevels=[3,6];
export const canCommand=i=>commandLevels.includes(i)&&(openAccess||rank()>=14);
export function refresh(){
  $('rank').textContent=ranks[rank()];
  $('progress').value=rank()===18?500:account.xp%500;
  $('money').textContent=funds();
  try{localStorage.setItem('sky.base.v1',JSON.stringify(account))}catch{}
}
export function equip(g,override){
  const mod={...training[g.plane.id],...kit(g.plane.id),...override};
  const {part,paint}=mod;
  g.paint=paint;g.decoration=mod;
  g.plane=spec(g.plane,mod);
  g.player.hp=g.plane.hp;
  g.difficulty=[.72,1,1.32][config.difficulty];
  g.wingSkill=.9+Math.min(.4,account.team.xp[account.team.pilot]*.01)+account.team.morale/900;
  g.missileType=mod.missile||0;g.cannonType=mod.gun||0;g.radar=mod.radar?1.25:1;
  g.detail=config.range/100;g.shadows=!!config.shadow;g.reflection=!!config.reflection;g.cloud=!!config.cloud;g.fx=!!config.fx;
  g.weather=config.weather;g.hour=config.hour;
  if(g.hour===2)g.sky=1;else if(g.hour)g.sky=0;
  for(const e of g.entities)if(e.hp&&config.difficulty!==1)e.hp=e.maxHp=Math.max(1,Math.round(e.maxHp*(config.difficulty===2?1.25:.78)));
  const route=plan.routes?.[g.level];
  g.route=route?.points.slice()||[];
  g.focus=g.objectives[route?.priority]||null;
  g.priority=g.focus;
  const members=g.allies.filter(o=>o.type==='jet'&&o.hp);
  const leader=members[config.leader]||members[0];
  if(leader){
    if(config.leader)leader.cd=.5;
    leader.name+='（隊長）';
    const squad=[leader,...members.filter(o=>o!==leader)];
    leader.name+=' '+['HAWK','IRIS','ATLAS','RAY'][account.team.pilot];
    if(config.size){
      const bench=squad.slice(config.size);
      g.allies=g.allies.filter(o=>!bench.includes(o));
      g.units=g.units.filter(o=>!bench.includes(o));
    }
    for(const o of g.allies)if(o.hp&&o.type==='jet'){
      o.x+=config.position*380;
      o.name=config.squad+' '+o.name;
    }
    for(let i=0;i<config.reserve;i++){
      const jet={...leader,x:(i?1:-1)*650,y:360+i*60,z:-140,cd:3+i,name:config.squad+' 増援 '+(i+1)};
      g.units.push(jet);g.allies.push(jet);
    }
  }
  Object.assign(g,plan);
  g.player.ammo=g.capacity=(mod.ammo||20)+(part===1?6:0);
  if(part===2)g.cooling=1.65;

}
export function reward(g){
  const win=g.result==='win',old=rank();
  const xp=win?150+g.kills*15+g.intercepts*5+(g.carrier?50:0):0;
  const bonus=win?firstBonus(g.level):0;
  const pay=Math.round(xp*20*[.75,1,1.5][config.difficulty])+bonus;
  stats.flights++;stats.returns+=Number(win);
  stats.jets+=g.aircraftKills;stats.ships+=g.shipKills;
  account.xp+=xp;
  account.cash+=pay;
  const previous=account.records[g.level];
  if(win)account.records[g.level]={...previous,wins:(previous?.wins||0)+1,best:Math.min(previous?.best??Infinity,Math.ceil(g.time))};
  archive(account,g,old,rank(),ranks);
  account.last=missions[g.level][0]+(win?'　帰還成功':'　作戦失敗')+'　+'+pay+' CR';
  refresh();
  return '+'+pay+' CR'+(bonus?'（初回 '+bonus+' 含む）':'')+'　+'+xp+' 評価'+(rank()>old?'　昇進 '+ranks[rank()]:'');
}
export function setupBase({show,home,select,current,plane,visit,orders,sensitivityControl,apply,start,trial}){
  function facility(title,content,actions=[]){
    show('基地司令部　 /　'+funds(),title,content,actions);
  }
  const record=i=>account.records[i]?.wins?account.records[i].wins+'勝　最短 '+account.records[i].best+'秒':'未攻略';
  const line=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>';
  const photo=i=>$('art').children[i].src;
  const cleared=()=>Object.keys(account.records).length;
  const briefing=i=>()=>visit('briefing',i);
  const headline=(i,text)=>'<div class="intel-cover" style="background-image:linear-gradient(0deg,#041827ed,transparent),url('+photo(i)+')"><small>OPERATION　0'+(i+1)+'</small><strong>'+missions[i][0]+'</strong><span>'+text+'</span></div>';
  function fields(rows,target=$('info')){
    for(const [name,key,values] of rows){
      const row=document.createElement('label');
      row.className='row setting';row.textContent=name;
      const box=document.createElement(values instanceof Array?'select':'input');
      if(values instanceof Array){
        for(const opt of values)box.add(new Option(...(Array.isArray(opt)?opt:[opt,box.length])));
      }else if(values==='range'){
        box.type='range';box.min=0;box.max=100;
      }else box.maxLength=10;
      box.setAttribute('aria-label',name);
      box.value=config[key];
      box.oninput=()=>{
        config[key]=box.type==='text'?box.value.trim().slice(0,10):Number(box.value);
        refresh();apply();
      };
      row.append(box);
      if(values==='range'){
        const output=document.createElement('output');
        output.textContent=box.value+'%';
        box.addEventListener('input',()=>output.textContent=box.value+'%');
        row.append(output);
      }
      target.append(row);
    }
  }
  function settings(){preferences(config,fields,refresh,apply,facility,sensitivityControl)}
  function records(){
    const awards=[['初帰還',stats.returns,1],['エース',stats.jets,5],['海上撃破章',stats.ships,3],['全域制覇',cleared(),7]];
    facility('戦績','<div class="metrics">'+[['出撃完了',stats.flights+' 回'],['生還率',stats.flights?Math.round(stats.returns/stats.flights*100)+'%':'—'],['撃墜',stats.jets+' 機'],['撃沈',stats.ships+' 隻']].map(([label,value])=>'<div>'+label+'<strong>'+value+'</strong></div>').join('')+'</div>'+
      '<div class="columns"><section><h3>作戦別の戦績</h3>'+missions.map(([title],j)=>'<button class="route-link" data-record="'+j+'">'+title+'<span>'+record(j)+' ›</span></button>').join('')+'</section>'+
      '<section><h3>勲章</h3>'+awards.map(([title,n,max])=>'<div class="award '+(n>=max?'earned':'')+'"><i>★</i><span>'+title+'<progress max="'+max+'" value="'+Math.min(n,max)+'"></progress></span><b>'+(n>=max?'獲得済み':n+' / '+max)+'</b></div>').join('')+'</section></div>');
    $('info').insertAdjacentHTML('beforeend',logbook(account,ranks,rank()));
    document.querySelectorAll('[data-record]').forEach(b=>b.onclick=briefing(+b.dataset.record));
  }
  function notice(){
    const next=missions.findIndex((_,i)=>!account.records[i]),i=next<0?current():next;
    facility('作戦通知','<div class="columns">'+headline(i,missions[i][1])+'<section><h3>最新の戦果</h3><p>'+(account.last||'出撃記録はまだありません。')+'</p>'+line('確保した地域',cleared()+' / 7')+line('次の目標',next<0?'全域確保':missions[i][0])+'</section></div>',[['作戦詳細を見る',briefing(i)]]);
  }
  function details(i){
    const g=new Sortie(i);
    equip(g);
    const strength=list=>list.reduce((sum,o)=>sum+o.hp,0);
    const count=list=>list.filter(o=>o.hp&&o.type==='jet').length+'機 / '+list.filter(o=>o.hp&&o.type==='ship').length+'隻';
    facility('作戦詳細','<div class="columns">'+headline(i,missions[i][1])+'<section><h3>出撃計画</h3>'+
      line('搭乗機',plane().name+' ／ '+supplies[kit(plane().id).part])+line('出撃',i===5?'空母甲板':'作戦空域')+line('帰還先',g.carrier?.name??'南方の帰還ポイント')+
      line('味方（自機を除く）',count(g.allies))+line('敵',count(g.entities))+line('耐久合計　味方 / 敵',(strength(g.allies)+g.player.hp)+' / '+strength(g.entities))+line('戦績',record(i))+'</section></div>',
      [['この作戦を選択',()=>{select(i);home(true)}],['直接出撃',()=>start(i)],['情勢マップ',()=>visit('map')],...(canCommand(i)?[['指揮監督',()=>visit('command',i)]]:[])]);
  }
  function map(){
    const points=[[35,65],[67,36],[15,21],[68,78],[49,28],[84,19],[49,55]];
    const borders=points.map(([x,y],i)=>points.map(([a,b],j)=>{
      if(i>=j||!!account.records[i]===!!account.records[j]||Math.hypot(x-a,y-b)>39)return '';
      const u=(x+a)/2,v=(y+b)/2,dx=(y-b)*.22,dy=(a-x)*.22;
      return '<line x1="'+(u-dx)*4+'" y1="'+(v-dy)*2.6+'" x2="'+(u+dx)*4+'" y2="'+(v+dy)*2.6+'" stroke="#ffcb46" stroke-width="3" stroke-dasharray="5 3"/>';
    }).join('')).join('');
    const tiles=points.map(([x,y],i)=>'<button data-site="'+i+'" style="left:'+x+'%;top:'+y+'%" class="'+(account.records[i]?'secured':'')+'" aria-label="'+missions[i][0]+'">0'+(i+1)+'</button>').join('');
    facility('情勢マップ','<div class="columns atlas"><section><div class="theater"><svg viewBox="0 0 400 260" preserveAspectRatio="none"><path d="M376 35v-22l-6 12 6-3 6 3-6-12" fill="#daefff" stroke="white"/>'+borders+'</svg>'+tiles+'</div><p>水色は確保済み、赤は敵支配地域。点線は両陣営の境界です。</p></section><section><h3>確保地域　'+cleared()+' / 7</h3>'+missions.map(([title],i)=>'<button class="route-link" data-region="'+i+'">0'+(i+1)+'　'+title+'<span>'+(account.records[i]?'確保済':'未攻略')+' ›</span></button>').join('')+'</section></div>');
    zoomMap();
    $('info').querySelector('.atlas h3').textContent+='　制圧率 '+Math.round(cleared()/7*100)+'%';
    document.querySelectorAll('[data-site],[data-region]').forEach(b=>b.onclick=briefing(Number(b.dataset.site??b.dataset.region)));
  }
  function product(i){
    const a=aircraft[i]||aircraft[0];
    facility(a.name+'　'+a.title,'<div class="columns"><div class="studio"><img src="art/'+a.id+'.webp" alt="'+a.name+'"></div><section><h3>'+a.role+'</h3><p>'+a.info+'</p>'+line('巡航速度',Math.round(a.cruise*3.6)+' km/h')+line('最高速度',Math.round(a.fast*3.6)+' km/h')+line('旋回速度',Math.round(a.turn*180/Math.PI)+'°/秒')+line('耐久',a.hp)+line('機体価格',costs[i].toLocaleString()+' CR')+'</section></div>',
      [['整備工場で見る',()=>visit('hangar',i)],['試験飛行',()=>trial(a)],['ショップ',()=>visit('shop')]]);
  }
  function shop(){
    const shape=a=>'<img src="art/'+a.id+'.webp" alt="">';
    const cards=aircraft.map((a,i)=>'<button class="model-card" data-model="'+i+'">'+shape(a)+'<span>'+a.name+'</span></button>').join('');
    const parts=supplies.slice(1).map((name,i)=>'<button class="goods" data-item="'+(aircraft.length+i)+'"><span>'+name+'<small>'+ranks[i+1]+'　'+prices[i+1].toLocaleString()+' CR</small></span>試す ›</button>').join('');
    facility('ショップ','<div class="catalog"><section><h3>機体を比較</h3><div class="models">'+cards+'</div><h3>追加装備</h3>'+parts+'</section><section id="comparison"></section></div><p class="hint">全機種を無料で試用できます。購入はゲーム内資金を使用します。</p>');
    const filter=document.createElement('select');
    filter.ariaLabel='絞り込み';
    for(const n of ['全機種','戦闘機','爆撃機','ステルス','お気に入り','価格順','最高速度順'])filter.add(new Option(n));
    $('info').querySelector('h3').append(filter);
    const models=[...document.querySelectorAll('[data-model]')];
    filter.onchange=()=>{
      const k=filter.selectedIndex;
      models.forEach((b,i)=>{
        const a=aircraft[i];b.hidden=![true,i!==2,i===2,!!a.signature,account.favorites.includes(a.id),true,true][k];
        b.style.order=k===5?costs[i]:k===6?-a.fast:i;
      });
      const visible=models.find(b=>!b.hidden);
      if(visible)compare(+visible.dataset.model);
      else $('comparison').textContent='お気に入りは未登録です。全機種から星を選択してください。';
    };
    function compare(i){
      const a=aircraft[i],own=plane();
      const gauge=(name,calc,max,suffix)=>{
        const value=calc(a),diff=value-calc(own);
        return '<div class="spec"><span>'+name+'</span><progress max="'+max+'" value="'+value+'"></progress><b>'+value+suffix+'</b><em>'+(diff>0?'+':'')+diff+'</em></div>';
      };
      $('comparison').innerHTML='<div class="blueprint">'+shape(a)+'<div><small>'+a.role+'</small><strong>'+a.name+'</strong>'+a.title+'</div></div><p>'+a.info+'</p>'+
        '<h3>'+own.name+' との比較（標準仕様）</h3>'+gauge('最高速度',p=>Math.round(p.fast*3.6),900,' km/h')+gauge('旋回',p=>Math.round(p.turn*180/Math.PI),60,'°/秒')+gauge('耐久',p=>p.hp,5,'')+
        line(ranks[required[i]],costs[i].toLocaleString()+' CR')+'<button class="primary fit">整備工場で試す　›</button>';
      const fav=account.favorites.includes(a.id);
      $('comparison').querySelector('button').onclick=()=>visit('hangar',i);
      $('comparison').querySelector('.blueprint').insertAdjacentHTML('beforeend','<button id="star" aria-label="お気に入り">'+(fav?'★':'☆')+'</button>');
      $('star').onclick=()=>{account.favorites=fav?account.favorites.filter(id=>id!==a.id):[...account.favorites,a.id];refresh();if(filter.selectedIndex===4)filter.onchange();else compare(i)};
      const card=$('comparison').querySelector('.blueprint div');
      card.insertAdjacentHTML('beforeend','<small>'+('★'.repeat([3,4,5,3,5][i]))+'　'+(plane()===a?'装備中':account.owned.includes(a.id)?'所有済み':'無料試用')+'</small>');
      const test=document.createElement('button');test.className='try-flight';test.textContent='試験飛行';test.onclick=()=>trial(a);
      const more=document.createElement('button');more.textContent='詳細';more.onclick=()=>visit('product',i);
      $('comparison').append(test,more);
      if(!account.owned.includes(a.id)){
        const buy=document.createElement('button');buy.textContent='購入 '+costs[i].toLocaleString()+' CR';
        buy.disabled=account.cash<costs[i];buy.onclick=()=>{
          if(account.owned.includes(a.id)||account.cash<costs[i])return;
          account.cash-=costs[i];account.owned.push(a.id);refresh();compare(i);
          $('base-profile').textContent=ranks[rank()]+'　'+funds();
        };$('comparison').append(buy);
      }
      document.querySelectorAll('[data-model]').forEach(b=>b.setAttribute('aria-pressed',+b.dataset.model===i));
    }
    document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>compare(+b.dataset.model));
    compare(aircraft.indexOf(plane()));
    document.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>{
      visit('hangar',aircraft.indexOf(plane()));
      $('part').value=Number(b.dataset.item)-aircraft.length+1;
      $('part').dispatchEvent(new Event('change'));
    });
  }
  function formation(target){
    const output=document.createElement('div');
    output.className='formation';
    const refreshWing=()=>{
      const g=new Sortie(current());equip(g);
      const jets=g.allies.filter(o=>o.hp&&o.type==='jet');
      const icon=(x,y,color)=>'<path fill="'+color+'" transform="translate('+x+' '+y+')" d="M0-7L7 4 2 3 0 7-2 3-7 4Z"/>';
      output.innerHTML='<svg viewBox="0 0 300 94"><path d="M100 0V94M200 0V94" stroke="#7ebbd955" stroke-dasharray="4 3"/>'+icon(150,72,'#fff')+
        jets.map((o,i)=>icon(i>=jets.length-config.reserve?(o.x<0?30:270):150+config.position*96+((i%5)-Math.min(4,jets.length-1)/2)*17,
          i>=jets.length-config.reserve?74:18+Math.floor(i/5)*20,o.name.includes('（隊長）')?'#ffcb46':'#78dcff')).join('')+
        '</svg><span>自機 1　／　僚機 '+jets.length+'　／　隊長は金色</span>';
    };
    $(target).append(output);
    $(target).oninput=refreshWing;
    refreshWing();
  }
  function org(){
    const g=new Sortie(current());
    const group=type=>g.allies.filter(o=>o.hp&&o.type===type).map(o=>o.name);
    const branches=[['飛行隊',[plane().name+'（自機）',...group('jet')]],['機動艦隊',group('ship')],['基地防衛隊',[...group('hq'),...group('sam')]]];
    facility('組織図','<p>'+missions[current()][0]+'　配属可能な部隊</p><div class="columns"><section class="tree"><strong>統合司令部</strong>'+branches.map(([name,list])=>'<details open><summary>'+name+'</summary>'+ (list.join(' ／ ')||'配属なし')+'</details>').join('')+'</section><section id="roster-edit"><h3>飛行隊を編成</h3></section></div>',[['参謀本部へ',()=>visit('staff')]]);
    const names=group('jet');
    fields([['部隊名','squad'],['隊長', 'leader',names],['僚機数','size',['全機',...names.map((_,i)=>(i+1)+' 機')]]],$('roster-edit'));
    $('info').querySelectorAll('select').forEach(box=>{if(box.selectedIndex<0)box.selectedIndex=0});
    formation('roster-edit');roster(account,refresh);
  }
  function staff(){
    const i=current(),next=missions.findIndex((_,j)=>!account.records[j]);
    facility('参謀本部','<div class="columns"><section>'+headline(i,missions[i][1])+line('階級',ranks[rank()])+line('次の昇進',rank()===18?'最高階級':ranks[rank()+1]+'まで '+(500-account.xp%500))+
      line('作戦成功',Object.keys(account.records).length+' / 7')+'<p>'+ (account.last??'出撃記録なし')+'</p><p>指揮監督モード　准将以上・現在は全階級で利用可能</p></section><section id="deployment"><h3>出撃時の配置</h3></section></div>',
      [['推奨作戦　'+missions[next<0?i:next][0],briefing(next<0?i:next)],...commandLevels.filter(canCommand).map(j=>['指揮　'+missions[j][0],()=>visit('command',j)])]);
    fields([['初期配置','position',[['左翼',-1],['中央',0],['右翼',1]]],['増援要請','reserve',['なし','1機','2機']]],$('deployment'));
    formation('deployment');campaignPlan(i,plan,refresh);
    if(new Sortie(i).carrier){
      const bar=document.createElement('div');bar.id='plan';$('deployment').append(bar);
      orders(plan,bar);bar.onchange=refresh;
    }
  }
  function career(){
    facility('階級と任務評価','<div class="metrics"><div>現在の階級<strong>'+ranks[rank()]+'</strong></div><div>累計評価<strong>'+account.xp+'</strong></div><div>次の昇進まで<strong>'+(rank()===18?'最高階級':500-account.xp%500)+'</strong></div><div>資金<strong>'+funds()+'</strong></div></div><div class="ranks">'+ranks.map((name,i)=>'<div class="'+(rank()===i?'current':'')+'">'+line((rank()===i?'★ ':'')+name,i*500+' 評価')+'</div>').join('')+'</div>');
  }
  $('part').innerHTML=supplies.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('');
  refresh();
  function stages(n){
    const deck=$('missions');
    $('stage-options')?.remove();
    deck.insertAdjacentHTML('afterend','<div id="stage-options"></div>');
    const options=$('stage-options');
    fields([['難易度','difficulty',['初級','標準','上級']],['天候','weather',['晴天','曇天','雨天']],['時刻','hour',['作戦標準','朝','昼','夕','夜']]],options);
    options.insertAdjacentHTML('beforeend','<button class="primary">作戦詳細 ›</button>');
    for(const [j,b] of [...deck.children].entries()){
      b.querySelector('small')?.remove();
      b.insertAdjacentHTML('beforeend','<small>'+gradeAt(j)+'　推奨 '+aircraft[recommendation[j]].name+'　初回 ＋'+firstBonus(j)+' CR</small>');
    }
    const distance=b=>Math.abs(b.offsetLeft+b.offsetWidth/2-deck.scrollLeft-deck.clientWidth/2);
    const nearest=()=>[...deck.children].sort((a,b)=>distance(a)-distance(b))[0];
    options.querySelector('button').onclick=()=>visit('briefing',[...deck.children].indexOf(nearest()));
    requestAnimationFrame(()=>deck.children[n].scrollIntoView({inline:'center',block:'nearest'}));
  }
  return {product,stages,shop,org,map,staff,career,settings,notice,history:records,briefing:details};
}

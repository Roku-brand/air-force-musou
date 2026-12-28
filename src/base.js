import {organization,posting,deploy,holdings} from './organization.js';
import {decorateRank} from './deck.js';
import {yen,baseServices} from './quartermaster.js';
import {defaults,archive,logbook,zoomMap,recommendation} from './campaign.js';
import {preferences} from './options.js';
import {aircraft,missions,Sortie} from './sortie.ts';

const $=id=>document.getElementById(id);
const ranks='二等兵 一等兵 上等兵 兵長 伍長 軍曹 曹長 准尉 少尉 中尉 大尉 少佐 中佐 大佐 准将 少将 中将 大将 元帥'.split(' ');
const account={xp:0,cash:0,records:{},kits:{},last:null};
try{Object.assign(account,JSON.parse(localStorage.getItem('sky.base.v1')))}catch{}
// Convert saves from the original arcade price scale once.
const fundingScale=100_000;
if(!account.procurementYen){
  account.cash*=fundingScale;
  account.procurementYen=true;
}
export const config=account.preferences??={
  pilot:'第07飛行隊',site:0,time:2,quality:1,volume:80,ambient:45,layout:0,
  squad:'第07飛行隊',leader:0,size:0,position:0,reserve:0
};
config.inset??=0;
for(const [k,v] of Object.entries(defaults))config[k]??=v;
account.team??={morale:90,skill:0,damage:[],pilot:0,xp:[0,0,0,0],order:[0,1,2,3]};
if(account.last)account.last=account.last.replace(/\s*CR/g,'円');
account.owned??=['falcon'];
export const gradeAt=i=>account.records[i]?.grade??(account.records[i]?'CLEAR':'—');
export const firstBonus=i=>account.records[i]?0:1000*fundingScale*(i+1);
const stats=account.stats??={flights:0,returns:0,jets:0,ships:0};
export const stock=account.stock??={missiles:0,bullets:0};
holdings(account);
export const owned=id=>account.owned.includes(id);
export const kit=id=>account.kits[id]??={paint:0};
// These are gameplay limits, independent of training ammunition.
export const capacity={
  falcon:{ammo:20,bullets:1000},f35:{ammo:16,bullets:600},b2:{ammo:26,bullets:800},
  zero:{ammo:6,bullets:400},shade:{ammo:22,bullets:1200}
};
export const loadout=id=>{
  const m=kit(id);
  return {paint:m.paint||0,ammo:m.loaded||0,bullets:m.bullets||0};
};
export function allocate(id,key,value,save=true){
  const field=key==='ammo'?'loaded':'bullets',pool=key==='ammo'?'missiles':'bullets';
  const m=kit(id),current=m[field]||0;
  if(!Number.isSafeInteger(value)||value<0||value>capacity[id][key]||value-current>stock[pool])return false;
  stock[pool]+=current-value;
  m[field]=value;
  if(save)refresh();
  return true;
}
// The previous save stored requested counts, not reservations. Allocate once,
// prioritising the current aircraft and never spending the same round twice.
if(!account.reserved){
  let selected;
  try{selected=localStorage.getItem('sky.plane')}catch{}
  for(const {id} of [...aircraft].sort((a,b)=>Number(b.id===selected)-Number(a.id===selected))){
    const m=loadout(id);
    kit(id).loaded=kit(id).bullets=0;
    allocate(id,'ammo',Math.min(stock.missiles,m.ammo,capacity[id].ammo),false);
    allocate(id,'bullets',Math.min(stock.bullets,m.bullets,capacity[id].bullets),false);
  }
  account.reserved=true;
}
export function issue(g){
  const id=g.plane.id;
  if(!owned(id)||g.limited)return false;
  const m=loadout(id);
  kit(id).loaded=kit(id).bullets=0;
  g.limited=true;g.player.ammo=g.capacity=m.ammo;g.gunAmmo=m.bullets;
  refresh();return true;
}
export const plan=account.plan??={airOrder:'自由交戦',fleetOrder:'自由交戦'};
const highest=()=>Math.min(ranks.length-1,Math.floor(account.xp/500));
const rank=()=>Number.isInteger(account.selectedGrade)&&account.selectedGrade>=0&&account.selectedGrade<highest()?account.selectedGrade:highest();

const funds=()=>yen(account.cash);
export const role=name=>posting(account,ranks.indexOf(name))?.title??'第一機動隊員';
const commandLevels=[3,6];
export const canCommand=i=>commandLevels.includes(i);
export function refresh(){
  if(typeof document==='undefined')return;
  $('rank').textContent=ranks[rank()];
  $('post').textContent='（'+role(ranks[rank()])+'）';
  decorateRank(rank());
  $('progress').value=highest()===18?500:account.xp%500;
  $('money').textContent=funds();
  $('base-profile').textContent=ranks[rank()]+'　 '+funds();
  try{localStorage.setItem('sky.base.v1',JSON.stringify(account))}catch{}
}
export function equip(g,override,live=false){
  const mod=override??loadout(g.plane.id);
  g.paint=mod.paint;g.decoration=mod;
  g.difficulty=[.72,1,1.32][config.difficulty];
  g.wingSkill=.9+Math.min(.4,account.team.xp[account.team.pilot]*.01)+account.team.morale/900;
  g.detail=config.range/100;g.shadows=!!config.shadow;g.reflection=!!config.reflection;g.cloud=!!config.cloud;g.fx=!!config.fx;
  g.weather=config.weather;g.hour=config.hour;
  if(g.hour===2)g.sky=1;else if(g.hour)g.sky=0;
  for(const e of g.entities)if(e.hp&&config.difficulty!==1)e.hp=e.maxHp=Math.max(1,Math.round(e.maxHp*(config.difficulty===2?1.25:.78)));
  g.route=[];
  g.focus=null;
  g.priority=g.focus;
  deploy(g,account,rank());
  Object.assign(g,plan);
  return !live||issue(g);
}
export function reward(g){
  const win=g.result==='win',old=highest();
  const xp=win?150+g.kills*15+g.intercepts*5+(g.carrier?50:0):0;
  const bonus=win?firstBonus(g.level):0;
  const pay=Math.round(xp*20*[.75,1,1.5][config.difficulty])*fundingScale+bonus;
  stats.flights++;stats.returns+=Number(win);
  stats.jets+=g.aircraftKills;stats.ships+=g.shipKills;
  account.xp+=xp;
  account.cash+=pay;
  const previous=account.records[g.level];
  if(win)account.records[g.level]={...previous,wins:(previous?.wins||0)+1,best:Math.min(previous?.best??Infinity,Math.ceil(g.time))};
  archive(account,g,old,highest(),ranks);
  try{localStorage.removeItem("sky.read")}catch{}
  account.last=missions[g.level][0]+(win?'　帰還成功':'　作戦失敗')+'　+'+yen(pay);
  refresh();
  return '+'+yen(pay)+(bonus?'（初回 '+yen(bonus)+' 含む）':'')+'　+'+xp+' 評価'+(highest()>old?'　昇進 '+ranks[highest()]:'');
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
  const services=baseServices({account,ranks,rank:highest,refresh,facility,visit,trial});
  function settings(){preferences(config,fields,refresh,apply,facility,sensitivityControl,services.cheats,()=>visit('help'))}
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
    facility('練習詳細','<div class="columns">'+headline(i,missions[i][1])+'<section><h3>出撃計画</h3>'+
      line('搭乗機',plane().name+' ／ 練習用弾薬')+line('出撃',i===5?'空母甲板':'作戦空域')+line('帰還先',g.carrier?.name??'南方の帰還ポイント')+
      line('味方（自機を除く）',count(g.allies))+line('敵',count(g.entities))+line('耐久合計　味方 / 敵',(strength(g.allies)+g.player.hp)+' / '+strength(g.entities))+line('戦績',record(i))+'</section></div>',
      [['この作戦を選択',()=>{select(i);home(true)}],['練習を開始',()=>start(i)],['情勢マップ',()=>visit('map')],...(canCommand(i)?[['指揮監督',()=>visit('command',i)]]:[])]);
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
  function career(){
    const top=highest(),active=rank();
    const cards=ranks.map((name,i)=>{
      const status=i===active?'選択中':i===top?'最高階級':i>top?'未到達':'';
      return '<button data-grade="'+i+'" aria-pressed="'+(i===active)+'" '+(i>top?'disabled':'')+'><b>'+name+'</b><small>'+status+'</small><span>'+(i*500).toLocaleString('ja-JP')+' 評価</span></button>';
    }).join('');
    facility('階級表','<div class="grade-summary"><span>現在 <b>'+ranks[active]+'</b></span><span>最高階級 <b>'+ranks[top]+'</b></span><span>累計評価 <b>'+account.xp.toLocaleString('ja-JP')+'</b></span><span>次の昇進 <b>'+(top===18?'到達済み':'あと '+(500-account.xp%500))+'</b></span></div>'+
      '<div class="grade-duty"><b>'+role(ranks[active])+'</b><button id="select-role">役職を選ぶ　›</button></div>'+
      '<p class="hint">到達済みの階級を選ぶと役職と指揮権が切り替わります。累計評価は維持されます。</p><div class="grade-list">'+cards+'</div>');
    $('select-role').onclick=()=>visit('org');
    document.querySelectorAll('[data-grade]').forEach(b=>b.onclick=()=>{
      const value=Number(b.dataset.grade);
      if(!Number.isInteger(value)||value<0||value>highest()||value===rank())return;
      if(value===highest())delete account.selectedGrade;
      else account.selectedGrade=value;
      const scroll=$('page-scroll').scrollTop;
      refresh();career();
      $('page-scroll').scrollTop=scroll;
      document.querySelector('[data-grade="'+value+'"]').focus({preventScroll:true});
    });
  }
  refresh();
  function stages(n){
    const deck=$('missions');
    $('stage-options')?.remove();
    deck.insertAdjacentHTML('afterend','<div id="stage-options"></div>');
    const options=$('stage-options');
    fields([['難易度','difficulty',['初級','標準','上級']],['天候','weather',['晴天','曇天','雨天']],['時刻','hour',['作戦標準','朝','昼','夕','夜']]],options);
    options.insertAdjacentHTML('beforeend','<button class="primary">練習詳細 ›</button>');
    for(const [j,b] of [...deck.children].entries()){
      b.querySelector('small')?.remove();
      b.insertAdjacentHTML('beforeend','<small>'+gradeAt(j)+'　推奨 '+aircraft[recommendation[j]].name+'　初回 ＋'+yen(firstBonus(j))+'</small>');
    }
    const distance=b=>Math.abs(b.offsetLeft+b.offsetWidth/2-deck.scrollLeft-deck.clientWidth/2);
    const nearest=()=>[...deck.children].sort((a,b)=>distance(a)-distance(b))[0];
    options.querySelector('button').onclick=()=>visit('briefing',[...deck.children].indexOf(nearest()));
    requestAnimationFrame(()=>deck.children[n].scrollIntoView({inline:'center',block:'nearest'}));
  }
  return {...services,...organization({account,ranks,rank,refresh,facility,visit}),stages,map,career,settings,notice,history:records,briefing:details};
}

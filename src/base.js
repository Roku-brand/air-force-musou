import {directoryPages} from './directory.js';
import {credit,corps,compactYen} from './treasury.js';
import {progress,migrateGrade,clock,fuelStatus,consume,serviceStatus,startDuty,finishDuty,expedite,repairPrice} from './progression.js';
import {arms,insignia} from './personnel.js';
import {completeExercise} from './strength.js';
import {createAtlas} from './atlas.js';
import {organization,posting,positions,units,deploy,holdings,highestGrade} from './organization.js';
import {decorateRank} from './deck.js';
import {yen,baseServices} from './quartermaster.js';
import {defaults,archive,logbook,recommendation} from './campaign.js';
import {preferences} from './options.js';
import {aircraft,missions,missionAt,southern,Sortie} from './sortie.ts';

const $=id=>document.getElementById(id);
const ranks='二等兵 一等兵 上等兵 兵長 伍長 軍曹 曹長 准尉 少尉 中尉 大尉 少佐 中佐 大佐 准将 少将 中将 大将 元帥'.split(' ');
const account={xp:0,cash:0,records:{},kits:{},last:null};
try{
  const saved=JSON.parse(localStorage.getItem('sky.base.v1'));
  if(saved)Object.assign(account,saved);
  else Object.assign(account,{cash:5e12,procurementYen:true});
}catch{}
// Convert saves from the original arcade price scale once.
const fundingScale=100_000;
if(!account.procurementYen){
  account.cash*=fundingScale;
  account.procurementYen=true;
}
export const config=account.preferences??={
  pilot:'第07飛行隊',site:1,autoSite:true,time:2,quality:1,volume:80,ambient:45,layout:0,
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
migrateGrade(account);
function unlockModels(){
  const names=[];
  for(const [grade,id] of [[3,'zero'],[7,'f35'],[12,'b2'],[15,'shade']]){
    if(highestGrade(account)>=grade&&!account.owned.includes(id)){
      account.owned.push(id);
      names.push(aircraft.find(p=>p.id===id).name);
    }
  }
  return names;
}
unlockModels();
finishDuty(account);
export function maintenance(id){return serviceStatus(account,id)}
export function fuel(){return fuelStatus(account)}
export function beginBattle(g){
  if(!g.limited)return true;
  if(!consume(account))return false;
  startDuty(account,g);refresh();return true;
}
export function fastRepair(id,pay=false){
  const item=account.maintenance?.[id];
  if(!pay)return account.forces.funds.air>=repairPrice;
  if(!expedite(account,[item]))return false;
  refresh();return true;
}
export function closeBattle(g){
  if(!account.duty)return;
  const count=finishDuty(account,Date.now(),g);
  refresh();return count;
}
export function paintFuel(){
  const el=$('fuel');
  if(!el)return;
  const f=fuel();
  const label=f.free?'∞ 無制限':f.value===5?'満タン':clock(f.wait);
  const key=f.value+label;
  if(el.dataset.state===key)return;
  el.dataset.state=key;
  el.innerHTML='<div>'+Array.from({length:5},(_,i)=>'<svg class="'+(f.free||i<f.value?'filled':'')+'" viewBox="0 0 24 24"><path d="M11 1H13L14 9 23 15V17L14 14V19L17 22V23L12 22 7 23V22L10 19V14L1 17V15L10 9Z"/></svg>').join('')+'</div><span>燃料　'+label+'</span>';
  el.setAttribute('aria-label','燃料 '+(f.free?'無制限':f.value+' / 5　'+(f.wait?'次の回復まで '+label:label)));
}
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
export function staffLoadout(id){
  const m=loadout(id);
  const grant=!account.patrolIssued&&!m.ammo&&!m.bullets;
  return {...(grant?capacity[id]:m),grant};
}
export function issue(g){
  const id=g.plane.id;
  if(!owned(id)||g.limited||maintenance(id).wait)return false;
  const patrol=g.level===southern.level;
  const m=patrol?staffLoadout(id):loadout(id);
  if(patrol){
    if(!m.ammo&&!m.bullets)return false;
    account.patrolIssued=true;
  }
  kit(id).loaded=kit(id).bullets=0;
  g.limited=true;g.player.ammo=g.capacity=m.ammo;g.gunAmmo=m.bullets;
  refresh();return true;
}
export const plan=account.plan??={airOrder:'自由交戦',fleetOrder:'自由交戦'};
const highest=()=>highestGrade(account);
const rank=()=>Number.isInteger(account.selectedGrade)&&account.selectedGrade>=0&&account.selectedGrade<highest()?account.selectedGrade:highest();

const funds=()=>{const b=account.branch||'air';return corps[b].name+'予算 '+yen(account.forces.funds[b])};
export const role=name=>posting(account,ranks.indexOf(name))?.title??'第一航空機動隊要撃機後席員';
const commandLevels=[3,6];
export const canCommand=i=>commandLevels.includes(i)||(i===southern.level&&highest()>=14);
export function refresh(){
  if(typeof document==='undefined')return;
  $('rank').textContent=ranks[rank()];
  $('post').textContent='（'+role(ranks[rank()])+'）';
  decorateRank(rank());
  const service=account.branch||'air';
  $('affiliation').innerHTML=arms(service)+'<span>'+corps[service].name+'</span>';
  const bar=progress(account);
  const count=medals().filter(([,n,max])=>n>=max).length;
  $('career').dataset.medals=count||'';
  $('progress').max=bar.span;$('progress').value=bar.value;
  paintFuel();
  $('money').textContent=$('bar-budget').textContent=compactYen(account.forces.funds[service]);
  $('base-profile').innerHTML=insignia(rank())+ranks[rank()];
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
  deploy(g,account,rank(),live);
  return !live||issue(g);
}
const cleared=()=>missions.filter((_,i)=>account.records[i]).length;
function medals(){
  return [['初帰還',stats.returns,1],['エース',stats.jets,5],['海上撃破章',stats.ships,3],['全域制覇',cleared(),7],['南部海岸防衛章',account.records[southern.level]?.wins??0,1],['連撃章',stats.combo??0,5]];
}
export function reward(g){
  const win=g.result==='win',old=highest();
  const scale=g.limited?1:.4;
  const xp=win?Math.round((150+g.kills*15+g.intercepts*5+(g.carrier?50:0))*scale):0;
  const bonus=win?Math.round(firstBonus(g.level)*scale):0;
  const pay=Math.round(xp*20*[.75,1,1.5][config.difficulty])*fundingScale+bonus;
  const awards=medals().map(([,n,goal])=>n>=goal);
  if(win&&g.limited){
    const m=kit(g.plane.id);
    m.loaded=g.player.ammo;m.bullets=g.gunAmmo;
  }
  stats.flights++;stats.returns+=Number(win);
  stats.jets+=g.aircraftKills;stats.ships+=g.shipKills;
  account.xp+=xp;
  g.grants=credit(account,pay).map(yen);
  g.unlocks=win?unlockModels():[];
  const previous=account.records[g.level];
  if(win)account.records[g.level]={...previous,wins:(previous?.wins||0)+1,best:Math.min(previous?.best??Infinity,Math.ceil(g.time))};
  archive(account,g,old,highest(),ranks);
  completeExercise(account,g);
  g.serviced=closeBattle(g)||0;
  g.newMedals=medals().filter(([,n,goal],i)=>!awards[i]&&n>=goal).map(([title])=>title);
  if(highest()>old)account.fuel={value:5,at:0};
  g.summary={xp,pay:yen(pay),bonus:bonus>0,rank:ranks[highest()],next:ranks[highest()+1],...progress(account)};
  g.summary.rating=win?(g.player.hp>=g.plane.hp*.9?'S':g.player.hp>=g.plane.hp*.6?'A':g.player.hp>=g.plane.hp*.3?'B':'C'):'—';
  if(highest()>old){
    const unlocked=positions(highest(),account.branch);
    const commands=units.filter(u=>u.grade>=old&&u.grade<highest()&&u.branch===account.branch);
    g.commission='<div class="commission">'+insignia(highest())+'<b>昇進辞令　'+ranks[highest()]+'</b><span>'+
      unlocked[0].title+' ほか '+(unlocked.length-1)+' 職'+(commands.length?'　／　指揮解放 '+commands.map(u=>u.name).join('・'):'')+'</span></div>';
  }
  try{localStorage.removeItem("sky.read")}catch{}
  account.last=missionAt(g.level)[0]+(win?'　帰還成功':'　作戦失敗')+'　+'+yen(pay);
  refresh();
  return '+'+yen(pay)+(bonus?'（初回 '+yen(bonus)+' 含む）':'')+'　+'+xp+' 評価'+(highest()>old?'　昇進 '+ranks[highest()]:'');
}
export function setupBase({cue,show,home,select,current,plane,visit,orders,sensitivityControl,apply,start,trial}){
  function facility(title,content,actions=[]){
    show('基地司令部　 /　'+funds(),title,content,actions);
  }
  const record=i=>account.records[i]?.wins?account.records[i].wins+'勝　最短 '+account.records[i].best+'秒':'未攻略';
  const line=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>';
  const photo=i=>$('art').children[i].src;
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
      if(key==='site')box.add(new Option('所属軍に連動','-1'));
      box.value=key==='site'&&config.autoSite?-1:config[key];
      box.oninput=()=>{
        if(key==='site')config.autoSite=box.value==='-1';
        config[key]=key==='site'&&config.autoSite?({air:1,sea:0,land:3})[account.branch]:box.type==='text'?box.value.trim().slice(0,10):Number(box.value);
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
  const services=baseServices({account,ranks,rank:highest,refresh,facility,visit,trial,plane,start,staffLoadout,active:rank});
  function settings(){preferences(config,fields,refresh,apply,facility,sensitivityControl,services.cheats,()=>visit('help'))}
  function records(){
    const awards=medals();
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
      [['この作戦を選択',()=>{select(i);home(true)}],['練習を開始',()=>start(i)],['マップ',()=>visit('map')],...(canCommand(i)?[['指揮監督',()=>visit('command',i)]]:[])]);
  }
  const map=createAtlas(facility,visit,account,rank);
  const personnel=organization({account,ranks,rank,refresh,facility,visit,cue,map});
  const directory=directoryPages({a:account,rank,facility,refresh,visit,personnel,cue,ranks,map});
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
      b.insertAdjacentHTML('beforeend','<small>'+gradeAt(j)+'　推奨 '+aircraft[recommendation[j]].name+'　初回 ＋'+yen(Math.round(firstBonus(j)*.4))+'</small>');
    }
    const distance=b=>Math.abs(b.offsetLeft+b.offsetWidth/2-deck.scrollLeft-deck.clientWidth/2);
    const nearest=()=>[...deck.children].sort((a,b)=>distance(a)-distance(b))[0];
    options.querySelector('button').onclick=()=>visit('briefing',[...deck.children].indexOf(nearest()));
    requestAnimationFrame(()=>deck.children[n].scrollIntoView({inline:'center',block:'nearest'}));
  }
  return {...services,...directory,tree:personnel.tree,planning:personnel.planning,service:personnel.service,stages,map:i=>i===1&&history.state?.parent==='staff'?map.patrol():map(),settings,notice,history:records,briefing:details};
}

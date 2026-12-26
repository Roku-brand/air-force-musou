import {aircraft,missions,Sortie} from './sortie.ts';

const $=id=>document.getElementById(id);
const ranks='二等兵 一等兵 上等兵 兵長 伍長 軍曹 曹長 准尉 少尉 中尉 大尉 少佐 中佐 大佐 准将 少将 中将 大将 元帥'.split(' ');
const account={xp:0,cash:0,records:{},kits:{},last:null};
try{Object.assign(account,JSON.parse(localStorage.getItem('sky.base.v1')))}catch{}
export const config=account.preferences??={
  pilot:'第07飛行隊',site:0,time:0,quality:1,volume:80,ambient:45,layout:0,
  squad:'第07飛行隊',leader:0,size:0,position:0,reserve:0
};
config.inset??=0;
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
export function equip(g){
  const {part,paint}=kit(g.plane.id);
  g.paint=paint;
  const mod=training[g.plane.id]||{};
  g.plane={...g.plane,turn:g.plane.turn*(mod.wing?1.1:1),fast:g.plane.fast*(mod.engine?1.1:1)};
  if(mod.armor){g.plane.hp++;g.player.hp++}
  const members=g.allies.filter(o=>o.type==='jet'&&o.hp);
  const leader=members[config.leader]||members[0];
  if(leader){
    if(config.leader)leader.cd=.5;
    leader.name+='（隊長）';
    const squad=[leader,...members.filter(o=>o!==leader)];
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
  if(part===1)g.player.ammo=g.capacity=26;
  if(part===2)g.cooling=1.65;
  if(part===3){
    g.plane={...g.plane,hp:g.plane.hp+1};
    g.player.hp++;
  }
}
export function reward(g){
  const win=g.result==='win',old=rank();
  const xp=win?150+g.kills*15+g.intercepts*5+(g.carrier?50:0):0;
  const pay=xp*20;
  stats.flights++;stats.returns+=Number(win);
  stats.jets+=g.aircraftKills;stats.ships+=g.shipKills;
  account.xp+=xp;
  account.cash+=pay;
  const previous=account.records[g.level];
  if(win)account.records[g.level]={wins:(previous?.wins||0)+1,best:Math.min(previous?.best??Infinity,Math.ceil(g.time))};
  account.last=missions[g.level][0]+(win?'　帰還成功':'　作戦失敗')+'　+'+pay+' CR';
  refresh();
  return '+'+pay+' CR　+'+xp+' 評価'+(rank()>old?'　昇進 '+ranks[rank()]:'');
}
export function setupBase({show,home,select,current,plane,order,openBay,orders,sensitivityControl,apply}){
  function facility(title,content,actions=[]){
    show('基地司令部　 /　'+funds(),title,content,[...actions,['ホームに戻る',home]]);
  }
  const record=i=>account.records[i]?.wins?account.records[i].wins+'勝　最短 '+account.records[i].best+'秒':'未攻略';
  const line=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>';
  function fields(rows){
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
      row.append(box);$('info').append(row);
    }
  }
  $('settings').onclick=()=>{
    facility('設定','');
    fields([['プレイヤー名','pilot'],['ホーム','site',['空母甲板','航空基地','格納庫']],
      ['上部の安全余白','inset',[['自動',0],['最低 24 px',24],['最低 44 px',44],['最低 60 px',60]]],
      ['時間帯','time',['端末の時刻','朝','昼','夕方','夜']],['画質','quality',[['省電力',.65],['自動',1],['高画質',2]]],
      ['全体音量','volume','range'],['基地の環境音','ambient','range'],['操作配置','layout',['標準','左右反転']]]);
    sensitivityControl();
  };
  $('history').onclick=()=>{
    const medals=[stats.returns&&'初帰還',stats.jets>=5&&'エース',stats.ships>=3&&'海上撃破章',Object.keys(account.records).length===7&&'全域制覇'].filter(Boolean);
    facility('戦績',line('出撃完了',stats.flights+' 回')+line('生還率',stats.flights?Math.round(stats.returns/stats.flights*100)+'%':'—')+
      line('撃墜',stats.jets+' 機')+line('撃沈',stats.ships+' 隻')+line('勲章',medals.join(' ／ ')||'未獲得')+
      '<p>記録開始以降の集計です。初帰還、5機撃墜、3隻撃沈、全域制覇で勲章を獲得できます。</p>'+
      missions.map(([title],j)=>line(title,record(j))).join(''));
  };
  $('notice').onclick=()=>facility('作戦通知','<p>'+(account.last||'初出撃待機中')+'</p>'+line('次の目標',missions.find((_,i)=>!account.records[i])?.[0]||'全域確保'));
  function details(i){
    const g=new Sortie(i);
    equip(g);
    const count=list=>list.filter(o=>o.hp&&o.type==='jet').length+'機 / '+list.filter(o=>o.type==='ship').length+'隻';
    facility(missions[i][0],'<img class="brief" src="'+$('art').children[i].src+'"><p>'+missions[i][1]+'</p>'+
      line('搭乗機',plane().name+' ／ '+supplies[kit(plane().id).part])+line('出撃',i===5?'空母甲板':'作戦空域')+line('帰還先',g.carrier?.name??'南方の帰還ポイント')+
      line('味方（自機を除く）',count(g.allies))+line('敵',count(g.entities))+line('戦績',record(i)),
      [['この作戦を選択',()=>{select(i);home(true)}],['情勢マップ',map]]);
  }
  function map(){
    const points=[[19,76],[40,63],[27,29],[62,78],[49,18],[81,31],[64,49]];
    const borders=points.map(([x,y],i)=>points.map(([a,b],j)=>{
      if(i>=j||!!account.records[i]===!!account.records[j]||Math.hypot(x-a,y-b)>39)return '';
      const u=(x+a)/2,v=(y+b)/2,dx=(y-b)*.22,dy=(a-x)*.22;
      return '<line x1="'+(u-dx)*4+'" y1="'+(v-dy)*2.6+'" x2="'+(u+dx)*4+'" y2="'+(v+dy)*2.6+'" stroke="#ffcb46" stroke-width="3" stroke-dasharray="5 3"/>';
    }).join('')).join('');
    const tiles=points.map(([x,y],i)=>'<button data-site="'+i+'" style="left:'+x+'%;top:'+y+'%" class="'+(account.records[i]?'secured':'')+'">0'+(i+1)+' '+missions[i][0]+'</button>').join('');
    facility('情勢マップ','<div class="theater"><svg viewBox="0 0 400 260" preserveAspectRatio="none"><path d="M0 0H235L210 58 142 90 155 128 98 142 63 198 0 222Z M400 0H315L279 78 288 128 355 144 400 207Z M224 90L188 112 201 144 246 147Z"/>'+borders+'</svg>'+tiles+'</div><p>水色は確保済み、赤は敵支配地域。点線は両陣営の境界です。</p>');
    document.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>details(Number(b.dataset.site)));
  }
  function shop(){
    const items=[...aircraft.map((a,i)=>[a.name+' '+a.title,costs[i],required[i]]),
      ...supplies.slice(1).map((name,i)=>[name,prices[i+1],i+1])];
    const specs=a=>Math.round(a.fast*3.6)+' km/h ・ '+Math.round(a.turn*180/Math.PI)+'°/秒 ・ 耐久 '+a.hp;
    facility('ショップ','<p>全品無料試用中　｜　参考価格・解放階級</p>'+line(plane().name,specs(plane()))+items.map(([name,cost,grade],i)=>
      '<button class="goods" data-item="'+i+'"><span>'+name+'<small>'+ranks[grade]+'　'+cost.toLocaleString()+' CR</small>'+(aircraft[i]?'<small>'+specs(aircraft[i])+'</small>':'')+'</span>試す ›</button>').join(''));
    document.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.item);
      openBay(i<aircraft.length?i:aircraft.indexOf(plane()));
      if(i>=aircraft.length){$('part').value=i-aircraft.length+1;$('part').dispatchEvent(new Event('change'))}
    });
  }
  function org(){
    const g=new Sortie(current());
    const group=type=>g.allies.filter(o=>o.hp&&o.type===type).map(o=>o.name);
    const branches=[['飛行隊',[plane().name+'（自機）',...group('jet')]],['機動艦隊',group('ship')],['基地防衛隊',[...group('hq'),...group('sam')]]];
    facility('組織図','<p>'+missions[current()][0]+'　配属可能な部隊</p><div class="tree"><strong>統合司令部</strong>'+branches.map(([name,list])=>'<details open><summary>'+name+'</summary>'+ (list.join(' ／ ')||'配属なし')+'</details>').join('')+'</div>');
    const names=group('jet');
    fields([['部隊名','squad'],['隊長', 'leader',names],['僚機数','size',['全機',...names.map((_,i)=>(i+1)+' 機')]]]);
    $('info').querySelectorAll('select').forEach(box=>{if(box.selectedIndex<0)box.selectedIndex=0});
  }
  function staff(){
    const i=current(),next=missions.findIndex((_,j)=>!account.records[j]);
    facility('参謀本部',line('階級',ranks[rank()])+line('次の昇進',rank()===18?'最高階級':ranks[rank()+1]+'まで '+(500-account.xp%500))+
      line('作戦成功',Object.keys(account.records).length+' / 7')+'<p>'+ (account.last??'出撃記録なし')+'</p><p>指揮監督モード　准将以上・現在は全階級で利用可能</p>',
      [['推奨作戦　'+missions[next<0?i:next][0],()=>details(next<0?i:next)],...commandLevels.filter(canCommand).map(j=>['指揮　'+missions[j][0],()=>order(j)])]);
    fields([['初期配置','position',[['左翼',-1],['中央',0],['右翼',1]]],['増援要請','reserve',['なし','1機','2機']]]);
    if(new Sortie(i).carrier){
      const bar=document.createElement('div');bar.id='plan';$('info').append(bar);
      orders(plan,bar);bar.onchange=refresh;
    }
  }
  $('shop').onclick=shop;
  $('org').onclick=org;
  $('map').onclick=map;
  $('staff').onclick=staff;
  $('career').onclick=()=>facility('階級と任務評価',ranks.map((name,i)=>line((rank()===i?'★ ':'')+name,i*500+' 評価')).join(''));
  $('briefing').onclick=()=>details(current());
  $('command').onclick=()=>order(current());
  $('part').innerHTML=supplies.map((s,i)=>'<option value="'+i+'">'+s+'</option>').join('');
  refresh();
}

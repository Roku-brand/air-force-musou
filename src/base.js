import {aircraft,missions,Sortie} from './sortie.ts';

const $=id=>document.getElementById(id);
const ranks='二等兵 一等兵 上等兵 兵長 伍長 軍曹 曹長 准尉 少尉 中尉 大尉 少佐 中佐 大佐 准将 少将 中将 大将 元帥'.split(' ');
const account={xp:0,cash:0,records:{},kits:{},last:null};
try{Object.assign(account,JSON.parse(localStorage.getItem('sky.base.v1')))}catch{}
const rank=()=>Math.min(18,Math.floor(account.xp/500));
const funds=()=>account.cash.toLocaleString('ja-JP')+' CR';
const openAccess=true;
const costs=[0,38000,60000,12000,98000];
const required=[0,6,10,2,14];
const supplies=['標準装備','追加ミサイル ＋6発','放熱器・機銃冷却強化','追加装甲 ＋1'];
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
  account.xp+=xp;
  account.cash+=pay;
  const previous=account.records[g.level];
  if(win)account.records[g.level]={wins:(previous?.wins||0)+1,best:Math.min(previous?.best??Infinity,Math.ceil(g.time))};
  account.last=missions[g.level][0]+(win?'　帰還成功':'　作戦失敗')+'　+'+pay+' CR';
  refresh();
  return '+'+pay+' CR　+'+xp+' 評価'+(rank()>old?'　昇進 '+ranks[rank()]:'');
}
export function setupBase({show,home,select,current,plane,order,openBay}){
  function facility(title,content,actions=[]){
    show('第07飛行隊　 /　'+funds(),title,content,[...actions,['ホームに戻る',home]]);
  }
  const record=i=>account.records[i]?.wins?account.records[i].wins+'勝　最短 '+account.records[i].best+'秒':'未攻略';
  const line=(name,value)=>'<div class="row"><span>'+name+'</span><b>'+value+'</b></div>';
  function details(i){
    const g=new Sortie(i);
    const count=list=>list.filter(o=>o.hp&&o.type==='jet').length+'機 / '+list.filter(o=>o.type==='ship').length+'隻';
    facility(missions[i][0],'<img class="brief" src="'+$('art').children[i].src+'"><p>'+missions[i][1]+'</p>'+
      line('搭乗機',plane().name+' ／ '+supplies[kit(plane().id).part])+line('出撃',i===5?'空母甲板':'作戦空域')+line('帰還先',g.carrier?.name??'南方の帰還ポイント')+
      line('味方（自機を除く）',count(g.allies))+line('敵',count(g.entities))+line('戦績',record(i)),
      [['この作戦を選択',()=>{select(i);home(true)}],['情勢マップ',map]]);
  }
  function map(){
    const points=[[19,76],[40,63],[27,29],[62,78],[49,18],[81,31],[64,49]];
    const tiles=points.map(([x,y],i)=>'<button data-site="'+i+'" style="left:'+x+'%;top:'+y+'%" class="'+(account.records[i]?'secured':'')+'">0'+(i+1)+' '+missions[i][0]+'</button>').join('');
    facility('情勢マップ','<div class="theater"><svg viewBox="0 0 400 260" preserveAspectRatio="none"><path d="M0 0H235L210 58 142 90 155 128 98 142 63 198 0 222Z M400 0H315L279 78 288 128 355 144 400 207Z M224 90L188 112 201 144 246 147Z"/></svg>'+tiles+'</div><p>水色は確保済み。地点を選ぶと部隊と作戦記録を確認できます。</p>');
    document.querySelectorAll('[data-site]').forEach(b=>b.onclick=()=>details(Number(b.dataset.site)));
  }
  function shop(){
    const items=[...aircraft.map((a,i)=>[a.name+' '+a.title,costs[i],required[i]]),
      ...supplies.slice(1).map((name,i)=>[name,prices[i+1],i+1])];
    facility('ショップ','<p>全品無料試用中　｜　参考価格・解放階級</p>'+items.map(([name,cost,grade],i)=>
      '<button class="goods" data-item="'+i+'"><span>'+name+'<small>'+ranks[grade]+'　'+cost.toLocaleString()+' CR</small></span>試す ›</button>').join(''));
    document.querySelectorAll('[data-item]').forEach(b=>b.onclick=()=>{
      const i=Number(b.dataset.item);
      openBay(i<aircraft.length?i:aircraft.indexOf(plane()));
      if(i>=aircraft.length)$('part').value=i-aircraft.length+1;
    });
  }
  function org(){
    const g=new Sortie(current());
    const group=type=>g.allies.filter(o=>o.hp&&o.type===type).map(o=>o.name);
    const branches=[['第07飛行隊',[plane().name+'（自機）',...group('jet')]],['機動艦隊',group('ship')],['基地防衛隊',[...group('hq'),...group('sam')]]];
    facility('組織図','<p>'+missions[current()][0]+'　出撃時編成</p><div class="tree"><strong>統合司令部</strong>'+branches.map(([name,list])=>'<details open><summary>'+name+'</summary>'+ (list.join(' ／ ')||'配属なし')+'</details>').join('')+'</div>');
  }
  function staff(){
    const i=current(),next=missions.findIndex((_,j)=>!account.records[j]);
    facility('参謀本部',line('階級',ranks[rank()])+line('次の昇進',rank()===18?'最高階級':ranks[rank()+1]+'まで '+(500-account.xp%500))+
      line('作戦成功',Object.keys(account.records).length+' / 7')+'<p>'+ (account.last??'出撃記録なし')+'</p><p>指揮監督モード　准将以上・現在は全階級で利用可能</p>',
      [['推奨作戦　'+missions[next<0?i:next][0],()=>details(next<0?i:next)],...commandLevels.filter(canCommand).map(j=>['指揮　'+missions[j][0],()=>order(j)])]);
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

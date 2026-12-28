import {patrolMap} from './sites.js';
import {arsenalPages} from './arsenal.js';
import {yen,spend,totalFunds,credit} from './treasury.js';
export {yen};
import {thresholds,serviceStatus,clock} from './progression.js';
import {sortieRoster} from './organization.js';
import {sum} from './strength.js';
import {aircraft,southern} from './sortie.ts';
const $=id=>document.getElementById(id);
const prices=[0,15_000_000_000,300_000_000_000,600_000_000,24_000_000_000];
const packs=[['missiles','ミサイル',4,400_000_000],['bullets','機関銃弾',200,2_000_000]];
const future=[
  ['F-15','イーグル','M0 2L5 26 12 21 12 35 37 55 37 63 13 60 18 78 7 76 0 69 -7 76 -18 78 -13 60 -37 63 -37 55 -12 35 -12 21 -5 26Z'],
  ['XF-09','白鷺','M0 3L12 32 39 60 38 68 8 57 4 73 -4 73 -8 57 -38 68 -39 60 -12 32Z'],
  ['X-12','雷光','M0 0L6 31 21 21 20 31 12 40 39 67 10 60 0 76 -10 60 -39 67 -12 40 -20 31 -21 21 -6 31Z']
];
const price=yen;
export function baseServices({account:a,ranks,rank,refresh,facility,visit,trial,plane,start,staffLoadout,active}){
  function fighters(){
    const cards=aircraft.map((p,i)=>'<button data-model="'+i+'"><img src="art/'+p.id+'.webp" alt=""><b>'+p.name+'</b><span>'+(a.owned.includes(p.id)?'完売':price(prices[i]))+'</span></button>');
    for(const [name,title,path] of future)cards.push('<button disabled><svg viewBox="-48 0 96 80"><path d="'+path+'"/></svg><b>'+name+' '+title+'</b><span>未解放</span></button>');
    facility('搭乗機種','<p>空軍予算 '+yen(a.forces.funds.air)+'　／　搭乗資格は部隊配備と別枠です。兵長・准尉・中佐・少将で順次解放。予算で先行解放できます。</p><div class="fleet-list">'+cards.join('')+'</div>');
    document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>visit('product',+b.dataset.model));
  }
  function product(i){
    const p=aircraft[i];
    if(!p)return fighters();
    const owned=a.owned.includes(p.id);
    facility(p.name+'　'+p.title,'<div class="columns"><div class="studio"><img src="art/'+p.id+'.webp" alt=""></div><section><h3>'+p.role+'</h3><p>'+p.info+'</p><div class="row">最高速度<b>'+Math.round(p.fast*3.6)+' km/h</b></div><div class="row">旋回速度<b>'+Math.round(p.turn*180/Math.PI)+'°/秒</b></div><div class="row">耐久<b>'+p.hp+'</b></div><p>'+(owned?'保有済み':a.forces.funds.air<prices[i]?'あと '+price(prices[i]-a.forces.funds.air):'空軍予算で搭乗資格を解放します')+'</p></section></div>',
      [[owned?'完売':'購入　'+price(prices[i]),()=>{
        if(a.owned.includes(p.id)||a.forces.funds.air<prices[i])return;
        if(!spend(a,'air',prices[i]))return;
        a.owned.push(p.id);refresh();product(i);
      }],['試験飛行',()=>trial(p)],['整備工場',()=>visit('hangar',i)]]);
    const [buy,test,fit]=$('actions').children;
    buy.disabled=owned||a.forces.funds.air<prices[i];test.className='try-flight';fit.className='fit';
  }
  function gear(index){
    facility('共通弾薬','<p>空軍予算 <b id="air-funds">'+yen(a.forces.funds.air)+'</b></p><div class="columns stock">'+packs.map(([key,name,amount,cost])=>
      '<section><h3>'+name+'</h3><small>共通在庫</small><strong id="total-'+key+'">'+a.stock[key]+' 発</strong><div class="row">1セット '+amount+' 発<b>'+price(cost)+'</b></div><button class="primary" data-buy="'+key+'">購入　＋'+amount+' 発</button></section>').join('')+'</div><p id="receipt" role="status">全機種で共有します。練習では在庫を消費しません。</p>',
      [['整備工場へ',()=>visit('hangar',index)]]);
    const buttons=[...document.querySelectorAll('[data-buy]')];
    const sync=()=>buttons.forEach((b,i)=>{b.disabled=a.forces.funds.air<packs[i][3];if(b.disabled)b.textContent='空軍予算不足'});
    sync();
    buttons.forEach((b,i)=>b.onclick=()=>{
      const [key,name,amount,cost]=packs[i];
      if(a.forces.funds.air<cost)return;
      if(!spend(a,'air',cost))return;
      a.stock[key]+=amount;refresh();sync();
      $('air-funds').textContent=yen(a.forces.funds.air);
      $('total-'+key).textContent=a.stock[key]+' 発';
      $('receipt').textContent=name+'を'+amount+'発購入しました。';
    });
  }
  function cheats(holder,editor){
    holder.innerHTML='<h3>プレビュー版</h3><label class="row">チート解放<input id="cheat" type="checkbox"></label><p>変更はこの端末のセーブデータに反映されます。</p>';
    editor.innerHTML='<label class="row">燃料無制限<input type="checkbox" id="unlimited-fuel"></label><label class="row">総軍事予算（円・変更時に再配分）<input id="balance" type="number" inputmode="numeric" min="0" max="999999999999999"></label><label class="row">最高階級<select id="grade"></select></label><button id="apply-preview" class="primary">変更を保存</button><span id="saved" role="status"></span>';
    ranks.forEach((name,i)=>$('grade').add(new Option(name,i)));
    const toggle=$('cheat');toggle.checked=!!a.cheats;
    const draw=()=>{editor.hidden=!toggle.checked;$('balance').value=totalFunds(a);$('grade').value=rank();$('saved').textContent=''};
    const hint=()=>$('saved').textContent=$('balance').validity.valid&&$('balance').value?yen($('balance').valueAsNumber):'';
    $('balance').oninput=hint;
    $('unlimited-fuel').checked=!!a.unlimitedFuel;
    $('unlimited-fuel').onchange=e=>{a.unlimitedFuel=e.target.checked;refresh()};
    toggle.onchange=()=>{a.cheats=toggle.checked;refresh();draw()};
    $('apply-preview').onclick=()=>{
      if(!a.cheats)return;
      const amount=$('balance').valueAsNumber;
      if(!Number.isInteger(amount)||amount<0||amount>999999999999999){$('saved').textContent='1,000兆円未満の非負整数を入力してください';return}
      if(amount!==totalFunds(a)){a.forces.funds={air:0,sea:0,land:0};credit(a,amount)}
      if(+$('grade').value!==rank()){
        a.xp=thresholds[+$('grade').value];
        delete a.selectedGrade;
      }
      refresh();$('saved').textContent='保存済み';
    };
    draw();
  }
  function staff(){
    const roster=sortieRoster(a,active());
    const panels=['air','sea','land'].map((branch,i)=>{
      const list=roster.filter(v=>v.branch===branch);
      const rows=list.map(v=>{
        return '<button data-dispatch="'+v.id+'"><b>'+v.squad+'</b><strong>'+v.size+v.suffix+
          (v.size<v.ordered?'　整備中 '+(v.ordered-v.size):'')+'　›</strong></button>';
      }).join('');
      return '<details class="'+branch+'"><summary>'+['空軍　僚機数','海軍　艦船数','陸軍　砲台数'][i]+'　'+sum(list.map(v=>v.size))+list[0].suffix+'　／　'+list.length+'部隊</summary>'+rows+'</details>';
    }).join('');
    const p=plane(),m=staffLoadout(p.id),owned=a.owned.includes(p.id),armed=m.ammo||m.bullets;
    const service=serviceStatus(a,p.id);
    const record=a.records[southern.level];
    const units=[southern.fleet,southern.wing].map(id=>{
      const v=roster.find(o=>o.id===id);
      return '<button data-request="'+id+'">'+v.squad+'　<b>'+v.size+v.suffix+'</b>　›</button>';
    }).join('');
    const load=service.wait?'定期整備中　残り <span id="service-clock">'+clock(service.wait)+'</span>':owned?armed?(m.grant?'初回支給':'搭載済み')+'<br><span>ミサイル '+m.ammo+'発</span>　<span>機銃弾 '+m.bullets+'発</span>':'整備工場で弾薬を搭載してください':'整備工場で保有機を選択してください';
    const command=rank()>=14;
    facility('参謀本部','<section id="patrol"><div class="dispatch-art"><small>作戦指令　01　／　'+(record?record.wins+'回達成　最短 '+record.best+'秒':'緊急出撃')+'</small>'+
      '<h2>'+southern.title+'</h2><button id="brief-map" aria-label="作戦海域をマップで開く">'+patrolMap()+'<span>作戦地図　›</span></button><p>第四区艦隊・858航空隊に出撃を要請。</p><strong>'+southern.objective+'</strong></div>'+
      '<div class="dispatch-prep"><div>'+units+'</div><button id="patrol-fit"><b>'+p.name+'</b><span>'+load+'</span><b>›</b></button>'+
      '<div><button id="patrol-go" class="primary" '+(!owned||!armed||service.wait?'disabled':'')+'>'+(service.wait?'整備中':owned&&armed?'自機操縦　›':'出撃準備が必要です')+'</button>'+(command?'<button id="patrol-command" '+(!owned||!armed||service.wait?'disabled':'')+'>指揮監督　›</button>':'')+'</div><small>'+(command?'操縦中は副官が指揮。一時停止で切替可。':'准将から指揮監督も選択可。')+'</small><small>'+(service.wait?'整備完了後に再出撃できます。':'定期整備まで '+(5-service.uses)+'戦　／　帰還時に残弾を保持')+'</small></div></section>'+
      '<div id="muster"><h3>全軍の出撃体制</h3>'+panels+'</div>');
    $('brief-map').onclick=()=>visit('map',1);
    if(command)$('patrol-command').onclick=()=>start(southern.level,true);
    $('patrol-fit').onclick=()=>visit('hangar');
    $('patrol-go').onclick=()=>{if(!$('patrol-go').disabled)start(southern.level)};
    document.querySelectorAll('[data-request]').forEach(b=>b.onclick=()=>visit('unit',+b.dataset.request));
    document.querySelectorAll('[data-dispatch]').forEach(b=>b.onclick=()=>visit('unit',+b.dataset.dispatch));
  }
  return {...arsenalPages(a,active,facility,visit,refresh),fighters,product,gear,staff,cheats};
}

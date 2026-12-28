import {branches,corps,totalFunds,yen,procure} from './treasury.js';
import {aircraft} from './sortie.ts';
import {command,highestGrade} from './organization.js';
import {sum} from './strength.js';
import {arms} from './personnel.js';

const silhouettes={
  air:'M4 36L15 33 11 11 18 12 34 29 59 26 72 18 88 18 104 25 131 29 143 33 130 36 91 37 49 54 34 54 58 37 24 38 13 43 6 42Z',
  sea:'M3 33L28 33 32 26 39 26 39 19 48 19 49 12 51 12 51 19 64 19 67 28 76 28 81 16 86 16 86 11 91 11 91 5 93 5 93 11 98 11 98 15 104 15 104 21 109 26 113 26 116 31 125 31 125 27 137 24 138 26 130 29 131 31 146 29 135 47 21 47 10 43Z M15 51H139V53H15Z',
  land:'M13 43H22V36L33 30H44L47 22H56V16H64V23H81L87 27 119 11 122 15 89 33 84 37H74L88 45H110V49H71L60 42 52 48H16Z M35 37a10 10 0 1 0 .1 0M68 37a10 10 0 1 0 .1 0'
};
const $=id=>document.getElementById(id);
export function census(a,grade,b){
  const total=a.forces[b];
  let assigned=0,repair=0,out=0;
  const groups=command(a,grade,corps[b].hq).direct.map(group=>{
    const c=command(a,grade,group.id);
    const leaves=c.direct.map(v=>{
      const item=command(a,grade,v.id);
      const ready=sum(item.ready),away=Math.min(ready,a.duty?.dispatched[v.id]||0);
      assigned+=item.limit;repair+=item.limit-ready;out+=away;
      return {unit:v,limit:item.limit,ready:ready-away,sortie:sum(item.available),editable:item.editable};
    });
    return {unit:group,limit:c.limit,leaves,editable:c.editable,reserve:c.limit-sum(c.amounts)};
  });
  return {total,groups,counts:[assigned-repair-out,total-assigned,repair,out]};
}
function metrics({counts,total}){
  return '<div class="ledger-bar">'+counts.map((n,i)=>'<i class="ledger-'+i+'" style="width:'+100*n/Math.max(1,total)+'%"></i>').join('')+'</div>'+
    '<div class="ledger-counts">'+counts.map((n,i)=>'<span><i class="ledger-'+i+'"></i>'+['配備中','予備','整備中','出撃中'][i]+'<b>'+n+'</b></span>').join('')+'</div>';
}
export function arsenalPages(a,grade,facility,visit,refresh){
  function shop(){
    const cards=branches.map((b,i)=>{
      const d=corps[b],state=census(a,grade(),b);
      return '<button class="ledger-card '+b+'" data-corps="'+i+'"><div>'+arms(b)+'<b>'+d.name+'</b><small>配分 '+a.forces.orders[0][i]+'%　›</small></div>'+
        '<div class="equipment-mark"><strong>'+state.total+d.suffix+'</strong><svg viewBox="0 0 150 60" aria-hidden="true"><path fill="currentColor" d="'+silhouettes[b]+'"/></svg></div><div class="branch-money">予算　'+yen(a.forces.funds[b])+'</div>'+metrics(state)+'</button>';
    });
    facility('軍備管理','<div class="ledger"><div class="ledger-head"><span>軍事予算残高　<b>'+yen(totalFunds(a))+'</b></span><button id="shares">追加予算の配分率　›</button></div>'+
      '<div class="ledger-cards">'+cards.join('')+'</div>'+
      '<div class="ledger-links"><button id="fighters-link">搭乗機種　<span>'+a.owned.length+' / '+aircraft.length+'　›</span></button><button id="gear-link">共通弾薬　<span>ミサイル '+a.stock.missiles+'　機銃弾 '+a.stock.bullets+'　›</span></button></div></div>');
    $('shares').onclick=()=>visit('planning',0);
    document.querySelectorAll('[data-corps]').forEach(el=>el.onclick=()=>visit('arsenal',+el.dataset.corps));
    $('fighters-link').onclick=()=>visit('fighters');
    $('gear-link').onclick=()=>visit('gear');
  }
  function arsenal(i,notice=''){
    const b=branches[i]||'air',d=corps[b],state=census(a,grade(),b);
    const top=highestGrade(a),canBuy=top>=14&&(top>=17||a.branch===b);
    const money=a.forces.funds[b],canAssign=command(a,grade(),d.hq).editable;
    const groups=state.groups.map(({unit,limit,leaves,reserve,editable})=>
      '<section><button data-plan="'+unit.id+'">'+unit.name+'<b>'+limit+d.suffix+' ›</b></button>'+
      leaves.map(r=>'<button data-plan="'+r.unit.id+'">'+r.unit.name+'<b>'+r.limit+d.suffix+' ›</b></button>').join('')+
      '<small>予備 '+reserve+d.suffix+'　'+(editable?'配分可':'自動管理')+'</small></section>').join('');
    const available=Math.min(100,Math.floor(money/d.price));
    facility(d.name+'軍備管理','<div class="ledger"><div class="ledger-head"><span>'+d.name+'予算　<b>'+yen(money)+'</b>　保有 '+state.total+d.suffix+'</span>'+
      '<button data-plan="'+d.hq+'">'+(canAssign?'配備変更':'配備状況')+'　›</button></div>'+metrics(state)+
      '<div class="ledger-purchase"><span>'+d.label+' 1'+d.suffix+'　'+yen(d.price)+'</span>'+
      (canBuy?'<select id="batch" aria-label="調達数">'+Array.from({length:Math.max(1,available)},(_,j)=>'<option value="'+(j+1)+'">'+(j+1)+d.suffix+'</option>').join('')+'</select><button id="procure" class="primary" '+(available?'':'disabled')+'>新規調達</button>':'<small>調達権限　所属軍の准将以上・大将以上は全軍</small>')+
      '<output role="status">'+(notice||'調達分は司令部の予備に追加')+'</output></div>'+
      '<div class="ledger-caption">司令部予備 '+(state.total-sum(state.groups.map(g=>g.limit)))+d.suffix+'　／　各部隊の配分数　・　タップで編成を確認</div><div class="ledger-cards">'+groups+'</div></div>');
    document.querySelectorAll('[data-plan]').forEach(el=>el.onclick=()=>visit('planning',+el.dataset.plan));
    if(!canBuy)return;
    const price=()=>$('procure').textContent=available?'調達　'+yen(+$('batch').value*d.price):'予算不足';
    $('batch').onchange=price;price();
    $('procure').onclick=()=>{
      const n=+$('batch').value;
      if(procure(a,b,n,highestGrade(a))){refresh();arsenal(i,n+d.suffix+'を司令部予備に追加しました')}
    };
  }
  return {shop,arsenal};
}

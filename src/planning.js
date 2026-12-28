import {sum,fit} from './strength.js';

const $=id=>document.getElementById(id);
export function planning(ctx,id){
  const {a,rank,facility,refresh,command,issueOrder,cue}=ctx;
  const c=command(a,rank(),id),{u,direct,editable,max,suffix}=c;
  if(id===1){facility('編成指揮','参謀本部は閲覧専用です。');return}
  const split=!!direct.length,budget=id===0,title=split?'編成指揮':'出撃体制';
  const names=split?direct.map(v=>v.name):[c.resource+'数'];
  const draft=c.amounts.slice(),step=budget?50:1;
  const options=(n,cap)=>{
    const values=Array.from({length:Math.floor(cap/step)+1},(_,i)=>i*step);
    for(const v of [n,cap])if(!values.includes(v))values.push(v);
    return values.sort((a,b)=>a-b).map(v=>'<option value="'+v+'" '+(v===n?'selected':'')+'>'+v.toLocaleString()+' '+suffix+'</option>').join('');
  };
  const cards=names.map((name,j)=>'<section class="'+(direct[j]?.branch??u.branch)+'"><b>'+name+'</b>'+
    '<div class="number-pick"><button aria-label="'+name+'を減らす">−</button>'+
    '<select id="'+(split?'allocation-'+j:'count')+'" aria-label="'+name+'"></select>'+
    '<button aria-label="'+name+'を増やす">＋</button></div><progress></progress><span></span></section>').join('');
  facility(title,'<div id="planner" class="'+u.branch+'"><div class="plan-head"><b>'+u.name+'</b><span>'+
    (budget?'総予算 ':split?c.resource+'数 ':'稼働 ')+(split?c.limit:sum(c.ready)).toLocaleString()+suffix+'</span><strong id="reserve"></strong></div>'+
    '<fieldset '+(editable?'':'disabled')+'><div class="number-grid '+(split?'':'single')+'">'+cards+'</div>'+
    (editable?'<div class="plan-actions"><button id="auto-plan">'+(split?'均等配分':'最大数')+'</button><button id="reset-plan">ゼロにする</button><button id="undo-plan">取消</button><button id="assign" class="primary">'+title+'を確定</button></div>':'')+
    '</fieldset><output id="balance-left" aria-live="polite"></output></div>');
  const rows=[...document.querySelectorAll('.number-grid section')];
  function update(message){
    const spare=max-sum(draft),ready=sum(c.ready),actual=Math.min(ready,draft[0]);
    $('reserve').textContent=split?(budget?'未配分 ':'予備 ')+spare.toLocaleString()+suffix:
      '本番 '+actual+suffix+'　予備 '+(ready-actual)+suffix;
    rows.forEach((row,j)=>{
      const n=draft[j],cap=n+spare;
      const [less,more]=row.querySelectorAll('button'),select=row.querySelector('select');
      less.disabled=n===0;more.disabled=!spare;
      select.innerHTML=options(n,cap);
      const bar=row.querySelector('progress');
      bar.max=Math.max(1,max);bar.value=n;
      const before=c.amounts[j];
      let note=n===before?'現在 '+before.toLocaleString()+suffix:before.toLocaleString()+' → '+n.toLocaleString()+suffix;
      if(budget){
        const v=direct[j],cost=command(a,rank(),v.id).cost;
        const amount=Math.min(a.forces[v.branch]-(v.branch==='sea'?1:0),Math.floor(n/cost));
        note+='　'+['僚機','艦船','砲台'][j]+' '+amount+['機','隻','基'][j];
      }else if(!split&&actual<n)note+='　整備待ち '+(n-actual)+suffix;
      row.querySelector('span').textContent=note;
    });
    $('balance-left').textContent=editable?(message||'変更は確定するまで保存されません。'):'閲覧のみ　編成指揮権が必要です。';
  }
  update(split?'直属部隊への配分を指定します。':'確定した'+c.resource+'数を本番の味方陣容に反映します。');
  if(!editable)return;
  rows.forEach((row,j)=>{
    const set=n=>{draft[j]=Math.max(0,Math.min(n,draft[j]+max-sum(draft)));update()};
    row.querySelector('select').onchange=e=>set(Number(e.target.value));
    row.querySelectorAll('button').forEach((b,i)=>{
      let timer,held;
      const stop=()=>clearTimeout(timer);
      const change=()=>set(draft[j]+(i?step:-step));
      b.onpointerdown=e=>{
        if(e.button!==0)return;
        b.setPointerCapture(e.pointerId);held=false;
        function repeat(){
          if(!b.isConnected||b.disabled||!b.hasPointerCapture(e.pointerId))return;
          held=true;change();timer=setTimeout(repeat,95);
        }
        timer=setTimeout(repeat,380);
      };
      b.onlostpointercapture=b.onpointercancel=b.onpointerup=stop;
      b.onclick=e=>{if(!held||!e.detail)change();held=false};
    });
  });
  function replace(values){draft.splice(0,draft.length,...values);update()}
  $('undo-plan').onclick=()=>replace(c.amounts);
  $('reset-plan').onclick=()=>replace(names.map(()=>0));
  $('auto-plan').onclick=()=>replace(fit(names.map(()=>max),max));
  $('assign').onclick=()=>{
    if(!issueOrder(a,rank(),id,draft)){update('配属数または指揮権を確認してください。');return}
    refresh();cue('confirm');planning(ctx,id);
    $('balance-left').textContent=split?'保存済み　配分を更新しました。':'保存済み　参謀本部の味方陣容に反映しました。';
  };
}

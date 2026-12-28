import {arms} from './personnel.js';
import {sum,policy,tactics} from './strength.js';

const $=id=>document.getElementById(id);
export function planning(ctx,id){
  const {a,rank,facility,refresh,command,issueOrder,cue}=ctx;
  const c=command(a,rank(),id),{u,direct,editable,max,suffix}=c;
  if(id===1){facility('編成指揮','参謀本部は閲覧専用です。');return}
  const split=!!direct.length,budget=id===0,title=split?'編成指揮':'出撃体制';
  const settings=!split&&u.branch==='air'?policy(a.forces,id):null;
  const names=split?direct.map(v=>v.name):[c.resource+'数'];
  const draft=c.amounts.slice(),step=1;
  const symbols={air:'M12 0l2 8 9 6v2l-9-2v6l4 2v2l-6-1-6 1v-2l4-2v-6l-9 2v-2l9-6z',sea:'M1 13h22l-5 7H5zm4-2 2-5h4V1h2v5h3l3 5z',land:'M2 15h20v6H2zm3-2 2-6h6l8-6 2 2-8 7 2 3z'};
  const cards=names.map((name,j)=>'<section class="'+(direct[j]?.branch??u.branch)+'"><b>'+arms(u.branch,direct[j]?.id??id)+name+'</b>'+
    '<div class="number-pick"><button aria-label="'+name+'を減らす">−</button>'+
    '<output id="'+(split?'allocation-'+j:'count')+'" aria-label="'+name+'"></output>'+
    '<button aria-label="'+name+'を増やす">＋</button></div><progress></progress><div class="formation-icons" aria-hidden="true"></div><span></span></section>').join('');
  facility(title,'<div id="planner" class="'+u.branch+'"><div class="plan-head"><b>'+u.name+'</b><span>'+
    (budget?'追加予算の配分率 ':split?c.resource+'数 ':'稼働 ')+(split?c.limit:sum(c.ready)).toLocaleString()+suffix+'</span><strong id="reserve"></strong></div>'+
    '<fieldset '+(editable?'':'disabled')+'><div class="number-grid '+(split?'':'single')+'">'+cards+'</div>'+
    (settings?'<div class="doctrine">'+['shape','mission'].map((key,i)=>'<label>'+['隊形','交戦方針'][i]+'　<button id="policy-'+key+'" value="'+settings[key]+'">'+settings[key]+'　›</button></label>').join('')+'</div>':'')+
    (editable?'<div class="plan-actions"><button id="auto-plan">自動編成</button><button id="reset-plan">ゼロにする</button><button id="undo-plan">取消</button><button id="assign" class="primary">'+title+'を確定</button></div>':'')+
    '</fieldset><output id="balance-left" aria-live="polite"></output></div>');
  const rows=[...document.querySelectorAll('.number-grid section')];
  function update(message){
    const spare=max-sum(draft),ready=sum(c.ready),actual=Math.min(ready,draft[0]);
    $('reserve').textContent=split?(budget?'未配分 ':'予備 ')+spare.toLocaleString()+suffix:
      '本番 '+actual+suffix+'　予備 '+(ready-actual)+suffix;
    rows.forEach((row,j)=>{
      const n=draft[j];
      const [less,more]=row.querySelectorAll('button'),output=row.querySelector('output');
      less.disabled=n===0;more.disabled=!spare;
      output.value=n.toLocaleString()+suffix;
      if(!budget)row.querySelector('.formation-icons').innerHTML=('<svg viewBox="0 0 24 24"><path d="'+symbols[u.branch]+'"/></svg>').repeat(Math.min(n,10))+(n>10?'+'+(n-10):'');
      const bar=row.querySelector('progress');
      bar.max=Math.max(1,max);bar.value=n;
      const before=c.amounts[j];
      let note=n===before?'現在 '+before.toLocaleString()+suffix:before.toLocaleString()+' → '+n.toLocaleString()+suffix;
      if(budget){
        note+='　次回から適用';
      }else if(!split&&actual<n)note+='　整備待ち '+(n-actual)+suffix;
      row.querySelector('span').textContent=note;
    });
    $('balance-left').textContent=editable?(message||'変更は確定するまで保存されません。'):'閲覧のみ　編成指揮権が必要です。';
  }
  update(budget?'合計100%で確定。現在の残高と配備は変わりません。':split?'直属部隊への配分を指定します。':'確定した'+c.resource+'数を本番の味方陣容に反映します。');
  if(!editable)return;
  rows.forEach((row,j)=>{
    const set=n=>{draft[j]=Math.max(0,Math.min(n,draft[j]+max-sum(draft)));update()};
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
  function policyLabel(key,value){
    const button=$('policy-'+key);
    button.value=value;button.textContent=value+'　›';
  }
  if(settings)for(const key of ['shape','mission']){
    const button=$('policy-'+key),choices=tactics[key];
    button.onclick=()=>{policyLabel(key,choices[(choices.indexOf(button.value)+1)%choices.length]);cue('switch')};
  }
  $('undo-plan').onclick=()=>{
    replace(c.amounts);
    if(settings)for(const key of ['shape','mission'])policyLabel(key,settings[key]);
  };
  $('reset-plan').onclick=()=>replace(names.map(()=>0));
  $('auto-plan').onclick=()=>replace(split?ctx.fitOrder(names.map(()=>max),c.minimum,max):[Math.min(max,sum(c.ready))]);
  $('assign').onclick=()=>{
    if(budget&&sum(draft)!==100){update('配分の合計を100%にしてください。');return}
    if(!issueOrder(a,rank(),id,draft)){update('整備中の装備は移動できません。配備数と指揮権を確認してください。');return}
    if(settings){
      for(const key of ['shape','mission'])settings[key]=$('policy-'+key).value;
      (a.forces.tactics??={})[id]=settings;
    }
    refresh();cue('order');planning(ctx,id);
    $('balance-left').textContent=split?'保存済み　配分を更新しました。':'保存済み　参謀本部の味方陣容に反映しました。';
  };
}

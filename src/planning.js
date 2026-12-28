import {catalog,tactics,totals,policy,sum,fit,distribute} from './strength.js';
import {chooseOption} from './landscapeUI.js';

const $=id=>document.getElementById(id);
const strategies=['均等配分','制空重視','防衛重視','攻撃重視','予備戦力重視'];
const priority={air:[[],[1,0,4],[0,2,1],[3,4,0]],sea:[[],[0,1],[3,2],[1,2]],land:[[],[1,0],[4,0,1],[3,2]]};
const labels={shape:'編隊',mission:'任務',stance:'交戦姿勢',reinforce:'補充方針'};
const select=(id,list,value)=>'<select id="'+id+'">'+list.map((v,i)=>'<option '+(v===value?'selected':'')+' value="'+i+'">'+v+'</option>').join('')+'</select>';

export function planning({a,rank,facility,refresh,command,issueOrder,cue},id){
  const c=command(a,rank(),id),{u,direct,pool,editable,max,suffix}=c;
  if(id===1){facility('編成指揮','参謀本部は閲覧専用です。');return}
  const split=!!direct.length,air=!split&&u.branch==='air',budget=id===0;
  const types=budget?['運用予算']:catalog[u.branch].map(row=>row[0]);
  const names=split?direct.map(v=>v.name):[{air:'出撃',sea:'出動',land:'配備'}[u.branch]];
  const original=c.matrix,order=policy(a.forces,id);
  let draft=original.map(row=>row.slice()),automatic=air&&!a.forces.orders[id];
  const fields=air?Object.entries(tactics).map(([key,list])=>'<label>'+labels[key]+select('tactic-'+key,list,order[key])+'</label>').join(''):'';
  const count=air?'<label>出撃機数<select id="count"><option value="auto">自動</option>'+
    Array.from({length:max+1},(_,i)=>'<option value="'+i+'">'+i+' 機</option>').join('')+'</select></label>':'';
  const presets=budget?['均等配分','制空重視','防衛重視','攻撃重視','予備戦力重視']:strategies;
  facility('編成指揮','<div id="planner" class="'+u.branch+'"><div class="plan-head"><b>'+u.name+'</b><span>配属 '+c.limit.toLocaleString()+suffix+'</span><strong id="reserve"></strong></div>'+
    (budget?'<div id="budget-view"></div>':'')+
    '<fieldset '+(editable?'':'disabled')+'><div class="plan-tools">'+count+fields+'</div>'+
    '<div class="plan-table"><table><thead><tr><th>種別</th>'+names.map(n=>'<th>'+n+'</th>').join('')+'<th>予備</th></tr></thead><tbody>'+
    types.map((name,i)=>'<tr><th>'+name+'<small> × '+pool[i].toLocaleString()+'</small></th>'+names.map((n,j)=>'<td><div class="stepper" data-row="'+i+'" data-col="'+j+'"><button aria-label="'+name+' '+n+' 減少">−</button><button aria-label="'+name+' '+n+' 数量"></button><button aria-label="'+name+' '+n+' 増加">＋</button></div></td>').join('')+'<td data-free="'+i+'"></td></tr>').join('')+
    '</tbody></table></div><div class="plan-actions">'+select('strategy',presets,presets[0])+'<button id="auto-plan">自動編成</button><button id="reset-plan">初期化</button><button id="undo-plan">取消</button><button id="assign" class="primary">編成を確定</button></div></fieldset>'+
    '<output id="balance-left" aria-live="polite"></output><div id="plan-delta"></div><p class="hint">'+
    (air?'機数は最大12機。機種ごとの出撃数を調整すると、残りは予備機になります。手動編成の補充は空母のある作戦で予備機を使います。自動時は作戦の標準機数で発進します。':
    budget?'航空機は50億円、艦船は80億円、陸上装備は40億円で1単位が稼働します。':'上級部隊から配属された範囲で指定します。練習の艦船・陣地には作戦ごとの配置上限があります。')+'</p></div>');
  const steps=[...document.querySelectorAll('.stepper')],status=$('balance-left');
  function update(message=''){
    const used=sum(totals(draft)),changes=[];
    $('reserve').textContent=(automatic?'自動　上限 ':'配分済み ')+used.toLocaleString()+suffix+'　予備 '+(c.limit-used).toLocaleString()+suffix;
    if(budget){
      $('budget-view').innerHTML=direct.map((unit,j)=>{
        const {cost,suffix}=command(a,rank(),unit.id);
        const total=a.forces[unit.branch]-(unit.branch==='sea'?1:0);
        const count=value=>Math.min(total,Math.floor(value/cost));
        const value=draft[0][j],n=count(value),diff=n-count(original[0][j]);
        return '<section class="'+unit.branch+'"><b>'+unit.name+'</b><strong>'+value.toLocaleString()+' 億円</strong>'+
          '<progress max="'+c.limit+'" value="'+value+'"></progress><span>稼働枠 '+n+' / '+total+suffix+
          (diff?' （'+(diff>0?'＋':'')+diff+suffix+'）':'')+'</span><small>運用費 '+cost+' 億円 / '+suffix+'</small></section>';
      }).join('');
    }
    if(air)$('count').value=automatic?'auto':String(used);
    for(const el of steps){
      const i=+el.dataset.row,j=+el.dataset.col,n=draft[i][j],was=original[i][j];
      const [less,num,more]=el.children;
      less.disabled=!n;more.disabled=sum(draft[i])>=pool[i]||used>=max;
      num.textContent=n.toLocaleString();
      num.classList.toggle('changed',n!==was);
      if(n!==was)changes.push(types[i]+'・'+names[j]+' '+was+' → '+n);
    }
    draft.forEach((row,i)=>{
      const td=document.querySelector('[data-free="'+i+'"]');
      td.textContent=(pool[i]-sum(row)).toLocaleString();
      td.classList.toggle('empty',sum(row)===pool[i]);
    });
    status.textContent=editable?(message||'変更は確定するまで保存されません。'):'閲覧のみ　編成指揮権が必要です。';
    $('plan-delta').textContent=changes.join('　／　');
  }
  const restore=()=>{
    draft=original.map(row=>row.slice());automatic=air&&!a.forces.orders[id];
    if(air)for(const [key,list] of Object.entries(tactics))$('tactic-'+key).value=list.indexOf(order[key]);
    update('未確定の変更を取り消しました。');
  };
  update('現在の編成');
  if(!editable)return;
  for(const el of steps){
    const i=+el.dataset.row,j=+el.dataset.col,[less,num,more]=el.children;
    const cap=()=>draft[i][j]+Math.min(pool[i]-sum(draft[i]),max-sum(totals(draft)));
    const set=n=>{draft[i][j]=Math.max(0,Math.min(n,cap()));automatic=false;update()};
    for(const [button,d] of [[less,-1],[more,1]]){
      let timer,held;
      const stop=()=>clearTimeout(timer);
      button.onpointerdown=e=>{
        if(e.button!==0)return;
        button.setPointerCapture(e.pointerId);held=false;
        function repeat(){
          if(!button.isConnected||button.disabled||!button.hasPointerCapture(e.pointerId))return;
          held=true;set(draft[i][j]+d*(budget?50:1));timer=setTimeout(repeat,88);
        }
        timer=setTimeout(repeat,380);
      };
      button.onlostpointercapture=button.onpointercancel=button.onpointerup=stop;
      button.onclick=e=>{if(!held||!e.detail)set(draft[i][j]+d*(budget?50:1));held=false};
    }
    num.onclick=()=>{
      const values=budget?Array.from({length:Math.floor(cap()/50)+1},(_,i)=>i*50):Array.from({length:cap()+1},(_,i)=>i);
      for(const v of [draft[i][j],cap()])if(!values.includes(v))values.push(v);
      values.sort((a,b)=>a-b);
      chooseOption(types[i]+' ／ '+names[j],values.map(v=>({label:v.toLocaleString()+suffix})),values.indexOf(draft[i][j]),k=>set(values[k]));
    };
  }
  if(air){
    $('count').onchange=e=>{
      automatic=e.target.value==='auto';
      draft=distribute(pool,[automatic?max:Number(e.target.value)]);update();
    };
    for(const key in tactics)$('tactic-'+key).onchange=()=>update('出撃設定を変更しました。確定すると次の出撃に適用されます。');
  }
  $('undo-plan').onclick=restore;
  function fill(strategy){
    automatic=false;
    const count=strategy===4?Math.floor(max*.7):max;
    const weights=budget?[[1,1,1],[5,3,2],[3,3,4],[4,4,2],[1,1,1]][strategy]:names.map(()=>1);
    const limits=fit(weights.map(n=>n*max),count);
    const priorities=priority[u.branch]?.[strategy]??[];
    draft=distribute(pool,limits,priorities);
    if(air){
      $('tactic-mission').value=String([0,2,1,3,1][strategy]);
      $('tactic-stance').value=String([0,1,2,1,2][strategy]);
    }
    update(strategy>0&&strategy<4?'優先種別を左の部隊から配分しました。':'配分案を作成しました。');
  }
  $('auto-plan').onclick=()=>fill(+$('strategy').value);
  $('reset-plan').onclick=()=>{
    draft=pool.map(()=>names.map(()=>0));automatic=false;
    if(air)for(const key in tactics)$('tactic-'+key).value='0';
    update('配分をゼロに戻しました。取消で復元できます。');
  };
  $('assign').onclick=()=>{
    const options=air?Object.fromEntries(Object.entries(tactics).map(([key,list])=>[key,list[+$('tactic-'+key).value]])):undefined;
    if(!issueOrder(a,rank(),id,totals(draft),draft,options)){status.textContent='配属数または指揮権を確認してください。';return}
    if(automatic){delete a.forces.orders[id];delete a.forces.matrices[id]}
    refresh();cue('confirm');planning({a,rank,facility,refresh,command,issueOrder,cue},id);
    $('balance-left').textContent='保存済み　次の出撃から適用します。';
  };
}

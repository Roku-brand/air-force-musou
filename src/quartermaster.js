import {aircraft} from './sortie.ts';
const $=id=>document.getElementById(id);
const prices=[0,15_000_000_000,300_000_000_000,600_000_000,24_000_000_000];
const teams=[['統合司令部','元帥'],['参謀本部','大将'],['空軍司令部','中将'],['中央航空連隊','大佐'],['第１機動隊','大尉']];
const packs=[['missiles','ミサイル',4,400_000_000],['bullets','機関銃弾',200,1_000_000]];
const future=[
  ['F-15','イーグル','M0 2L5 26 12 21 12 35 37 55 37 63 13 60 18 78 7 76 0 69 -7 76 -18 78 -13 60 -37 63 -37 55 -12 35 -12 21 -5 26Z'],
  ['XF-09','白鷺','M0 3L12 32 39 60 38 68 8 57 4 73 -4 73 -8 57 -38 68 -39 60 -12 32Z'],
  ['X-12','雷光','M0 0L6 31 21 21 20 31 12 40 39 67 10 60 0 76 -10 60 -39 67 -12 40 -20 31 -21 21 -6 31Z']
];
export function yen(n){
  const part=(v,unit)=>v?v.toLocaleString('ja-JP')+unit:'';
  return (part(Math.floor(n/1e12),'兆')+part(Math.floor(n/1e8)%10000,'億')+
    part(Math.floor(n/1e4)%10000,'万')+part(n%10000,'')||'0')+'円';
}
const price=yen;
export function baseServices({account:a,ranks,rank,refresh,facility,visit,trial}){
  function shop(){
    facility('ショップ','<div class="shop-index"><button id="fighters-link"><small>01</small><img alt="" src="art/f35.webp"><b>戦闘機　›</b><span>保有 '+a.owned.length+' / '+aircraft.length+' 機</span></button>'+
      '<button id="gear-link"><small>02</small><svg viewBox="0 0 200 104" aria-hidden="true"><g transform="rotate(-24 100 52)" fill="currentColor"><path d="M24 45H159L188 52 159 59H24Z M31 46L18 30H32L56 46M31 58L18 74H32L56 58M124 46L116 36H125L142 46 M124 58L116 68H125L142 58"/><path fill="#ff9534" d="M65 45h6v14h-6zM149 45h5v14h-5z"/></g></svg><b>追加装備　›</b><span>共通在庫 ・ 弾薬</span></button></div>');
    $('fighters-link').onclick=()=>visit('fighters');
    $('gear-link').onclick=()=>visit('gear');
  }
  function fighters(){
    const cards=aircraft.map((p,i)=>'<button data-model="'+i+'"><img src="art/'+p.id+'.webp" alt=""><b>'+p.name+'</b><span>'+(a.owned.includes(p.id)?'完売':price(prices[i]))+'</span></button>');
    for(const [name,title,path] of future)cards.push('<button disabled><svg viewBox="-48 0 96 80"><path d="'+path+'"/></svg><b>'+name+' '+title+'</b><span>未解放</span></button>');
    facility('戦闘機','<div class="fleet-list">'+cards.join('')+'</div>');
    document.querySelectorAll('[data-model]').forEach(b=>b.onclick=()=>visit('product',+b.dataset.model));
  }
  function product(i){
    const p=aircraft[i];
    if(!p)return fighters();
    const owned=a.owned.includes(p.id);
    facility(p.name+'　'+p.title,'<div class="columns"><div class="studio"><img src="art/'+p.id+'.webp" alt=""></div><section><h3>'+p.role+'</h3><p>'+p.info+'</p><div class="row">最高速度<b>'+Math.round(p.fast*3.6)+' km/h</b></div><div class="row">旋回速度<b>'+Math.round(p.turn*180/Math.PI)+'°/秒</b></div><div class="row">耐久<b>'+p.hp+'</b></div><p>'+(owned?'保有済み':a.cash<prices[i]?'あと '+price(prices[i]-a.cash):'購入後は本番で使用できます')+'</p></section></div>',
      [[owned?'完売':'購入　'+price(prices[i]),()=>{
        if(a.owned.includes(p.id)||a.cash<prices[i])return;
        a.cash-=prices[i];a.owned.push(p.id);refresh();product(i);
      }],['試験飛行',()=>trial(p)],['整備工場',()=>visit('hangar',i)]]);
    const [buy,test,fit]=$('actions').children;
    buy.disabled=owned||a.cash<prices[i];test.className='try-flight';fit.className='fit';
  }
  function gear(index){
    facility('追加装備','<div class="columns stock">'+packs.map(([key,name,amount,cost])=>
      '<section><h3>'+name+'</h3><small>共通在庫</small><strong id="total-'+key+'">'+a.stock[key]+' 発</strong><div class="row">1セット '+amount+' 発<b>'+price(cost)+'</b></div><button class="primary" data-buy="'+key+'">購入　＋'+amount+' 発</button></section>').join('')+'</div><p id="receipt" role="status">全機種で共有します。練習では在庫を消費しません。</p>',
      [['整備工場へ',()=>visit('hangar',index)]]);
    const buttons=[...document.querySelectorAll('[data-buy]')];
    const sync=()=>buttons.forEach((b,i)=>{b.disabled=a.cash<packs[i][3];if(b.disabled)b.textContent='資金不足'});
    sync();
    buttons.forEach((b,i)=>b.onclick=()=>{
      const [key,name,amount,cost]=packs[i];
      if(a.cash<cost)return;
      a.cash-=cost;a.stock[key]+=amount;refresh();sync();
      $('total-'+key).textContent=a.stock[key]+' 発';
      $('receipt').textContent=name+'を'+amount+'発購入しました。';
    });
  }
  function cheats(holder,editor){
    holder.innerHTML='<h3>プレビュー版</h3><label class="row">チート解放<input id="cheat" type="checkbox"></label><p>変更はこの端末のセーブデータに反映されます。</p>';
    editor.innerHTML='<label class="row">資金（円）<input id="balance" type="number" inputmode="numeric" min="0" max="999999999999999"></label><label class="row">階級<select id="grade"></select></label><button id="apply-preview" class="primary">変更を保存</button><span id="saved" role="status"></span>';
    ranks.forEach((name,i)=>$('grade').add(new Option(name,i)));
    const toggle=$('cheat');toggle.checked=!!a.cheats;
    const draw=()=>{editor.hidden=!toggle.checked;$('balance').value=a.cash;$('grade').value=rank();$('saved').textContent=''};
    const hint=()=>$('saved').textContent=$('balance').validity.valid&&$('balance').value?yen($('balance').valueAsNumber):'';
    $('balance').oninput=hint;
    toggle.onchange=()=>{a.cheats=toggle.checked;refresh();draw()};
    $('apply-preview').onclick=()=>{
      if(!a.cheats)return;
      const amount=$('balance').valueAsNumber;
      if(!Number.isInteger(amount)||amount<0||amount>999999999999999){$('saved').textContent='1,000兆円未満の非負整数を入力してください';return}
      a.cash=amount;
      if(+$('grade').value!==rank())a.xp=+$('grade').value*500;
      refresh();$('saved').textContent='保存済み';
    };
    draw();
  }
  function org(){
    const accessible=i=>rank()>=ranks.indexOf(teams[i][1]);
    const active=teams.findIndex((_,i)=>accessible(i));
    facility('組織図','<div class="columns chain"><div class="chain-list">'+teams.map(([name,title],i)=>'<button data-unit="'+i+'"><b>'+name+'</b><span>'+title+'</span></button>').join('')+'</div><section id="assignment"></section></div>');
    const buttons=[...document.querySelectorAll('[data-unit]')];
    function open(i){
      const [name,title]=teams[i],box=$('assignment');
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
      box.innerHTML='<h3>'+name+'</h3><p>部隊長　'+title+'</p>';
      if(!accessible(i)){
        box.insertAdjacentHTML('beforeend','<p class="rank-note">現在は'+ranks[rank()]+'です。<br>'+title+'に昇進すると編成できます。</p>');return;
      }
      const saved=a.formations[i]||{size:0,position:0,reserve:0};
      box.insertAdjacentHTML('beforeend','<label class="row">僚機数<select id="count"></select></label><label class="row">配置<select id="formation-side"></select></label><label class="row">増援<select id="extra"></select></label><button class="primary" id="assign">この編成を使用</button>');
      const field=(id,values,value)=>{values.forEach(([key,label])=>$(id).add(new Option(label,key)));$(id).value=value};
      field('count',[[0,'全機'],...[1,2,3,4,6,8,10].map(v=>[v,v+'機まで'])],saved.size);
      field('formation-side',[[-1,'左翼'],[0,'中央'],[1,'右翼']],saved.position);
      field('extra',[[0,'なし'],[1,'1機'],[2,'2機']],saved.reserve);
      if(a.activeUnit===i)$('assign').textContent='使用中';
      box.onchange=()=>$('assign').textContent='この編成を使用';
      $('assign').onclick=()=>{
        if(!accessible(i))return;
        a.formations[i]={size:+$('count').value,position:+$('formation-side').value,reserve:+$('extra').value};
        a.activeUnit=i;refresh();open(i);
      };
    }
    buttons.forEach((b,i)=>b.onclick=()=>open(i));
    open(teams[a.activeUnit]&&accessible(a.activeUnit)?a.activeUnit:active<0?4:active);
  }
  function staff(){
    facility('参謀本部','<div class="orders-standby"><small>参謀本部　／　作戦指令</small><h2>本番出撃　準備中</h2><p>指令の配信開始まで、練習で各作戦を体験できます。</p></div>',[['練習へ',()=>visit('stages')]]);
  }
  return {shop,fighters,product,gear,org,staff,cheats};
}
export function formation(a,ranks,rank){
  const team=teams[a.activeUnit],saved=a.formations[a.activeUnit];
  return team&&saved&&rank>=ranks.indexOf(team[1])?{...saved,squad:team[0]}:
    {size:0,position:0,reserve:0,squad:'第07飛行隊'};
}

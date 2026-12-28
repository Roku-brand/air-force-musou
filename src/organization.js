// IDs 0–4 are the original save slots. Keep existing indices stable.
export const units=[
  ['統合司令部',null,'joint',18,'三軍の最高指揮機関。各軍の作戦目標と優先順位を決め、共通の予備戦力を配分する。'],
  ['参謀本部',0,'joint',17,'統合司令官を輔弼する幕僚機関。各軍から集めた情報を分析し、作戦案と必要な兵站計画を取りまとめる。'],
  ['空軍司令部',0,'air',16,'領空防衛と航空作戦を統括する。中央の即応戦力と二つの方面部隊を結び、各空域の警戒を維持する。'],
  ['中央航空連隊',2,'air',13,'中央の航空予備戦力。二個機動隊と偵察航空隊を束ね、各方面の要請に応じて派遣する。'],
  ['第一機動隊',3,'air',10,'中央航空連隊の即応部隊。平時の警戒待機と、緊急発進時の要撃任務を担う。'],
  ['第二機動隊',3,'air',10,'第一機動隊と交代で空域を警戒し、長時間の護衛任務や方面部隊への増援を担当する。'],
  ['偵察航空隊',3,'air',10,'洋上と沿岸の状況を空から記録し、各部隊の報告と照合して連隊の状況図を更新する。'],
  ['第一方面連隊',2,'air',13,'本土沿岸の防空を担当する。07航空隊と09航空隊の哨戒区域を調整する。'],
  ['07航空隊',7,'air',10,'沿岸基地を拠点に港湾と周辺空域を警戒し、沿岸部の航空交通を守る。'],
  ['09航空隊',7,'air',10,'第一方面の外縁を巡回し、洋上を飛行する偵察機や輸送機を護衛する。'],
  ['第二方面隊',2,'air',13,'離島と海峡にまたがる第二方面を担当する。海軍と連絡を取り、遠隔地の航空支援を調整する。'],
  ['88航空隊',10,'air',10,'島嶼部の前進飛行場を拠点に、離島間の哨戒と基地の防空を担当する。'],
  ['89航空隊',10,'air',10,'海峡を通る船団に航空護衛を提供し、海上航空部隊と警戒情報を共有する。'],
  ['海軍司令部',0,'sea',16,'艦隊と沿岸防備、海上航空の各部隊を統括する。海上交通路の安全と港湾機能の維持を担う。'],
  ['第一機動艦隊',13,'sea',13,'空母と護衛艦を中心に編成された洋上部隊。長期航海中の航空運用と艦隊の安全を管理する。'],
  ['第一空母隊',14,'sea',10,'空母の飛行甲板を管理し、艦載機の発着艦、整備、補給の順序を調整する。'],
  ['第一護衛隊',14,'sea',10,'護衛艦を運用し、空母や補給船の周囲を警戒する。航行中の救難にも対応する。'],
  ['沿岸防備隊',13,'sea',13,'軍港と近海の安全を担当する。海上哨戒の報告を集約し、港内の航行を管理する。'],
  ['港湾警備隊',17,'sea',10,'港内の巡視と入出港手続きを担い、岸壁や停泊中の艦船を守る。'],
  ['掃海隊',17,'sea',10,'港口と航路の安全を調査し、船舶が通航できる水域の情報を更新する。'],
  ['海上航空団',13,'sea',13,'空母と陸上基地で運用する海軍航空部隊を束ね、艦隊と空軍をつなぐ。'],
  ['艦上航空隊',20,'sea',10,'空母から発進して艦隊の上空を警戒する。飛行甲板の運用班と連携して交代機を送り出す。'],
  ['海上哨戒隊',20,'sea',10,'沿岸基地から広範囲の海面を監視し、船舶の動静や遭難情報を艦隊に伝える。'],
  ['陸軍司令部',0,'land',16,'地上部隊の運用、基地防空、後方支援を統括する。飛行場と港湾の陸側を守る。'],
  ['第一機動連隊',23,'land',13,'各拠点を結ぶ地上の機動部隊。基地警備と輸送路の確保を調整する。'],
  ['第一歩兵中隊',24,'land',10,'飛行場や駐屯地の警備を担当し、周辺の状況を連隊に報告する。'],
  ['第二装甲中隊',24,'land',10,'装甲車両を運用し、拠点間を移動する人員と補給車両を護衛する。'],
  ['高射連隊',23,'land',13,'地上からの防空を担当する。空軍の警戒情報と地上の観測を統合する。'],
  ['高射中隊',27,'land',10,'飛行場や港湾の防空装備を管理し、警戒管制隊と連携して上空を警戒する。'],
  ['警戒管制隊',27,'land',10,'地上レーダーの観測を集約し、航空機の識別情報を高射中隊と空軍に共有する。'],
  ['後方支援連隊',23,'land',13,'物資輸送と施設復旧を統括し、前線の各拠点が継続して活動できるよう支える。'],
  ['輸送中隊',30,'land',10,'港湾と飛行場の間で燃料や整備部品を運び、各拠点の在庫を維持する。'],
  ['施設中隊',30,'land',10,'滑走路、橋梁、道路の点検と復旧を担当し、補給路と飛行場の利用を支える。']
].map(([name,parent,branch,grade,description],id)=>({id,name,parent,branch,grade,description}));

const branches={joint:'統合',air:'空軍',sea:'海軍',land:'陸軍'};
const junior=['員','上級隊員','先任隊員','班長補佐','班長','分隊長','先任下士官','隊付准尉','小隊長','副隊長','長'];
function titles(unit,grade){
  const {id,name,grade:level}=unit;
  if(id===0)return grade===18?['統合司令官','統合幕僚議長']:grade===17?['統合副司令官']:[];
  if(id===1)return grade===17?['参謀総長']:grade===16?['参謀次長']:[];
  if(level===16){
    if(grade===16)return [name.slice(0,2)+'司令官'];
    if(grade===15||grade===14)return [name+(grade===15?'参謀長':'作戦部長')];
  }
  if(level===13){
    const head=name.endsWith('艦隊')?'司令官':name.endsWith('航空団')?'団長':name.endsWith('連隊')?'連隊長':'隊長';
    if(grade===13)return [name+(head==='司令官'?head:'長')];
    if(grade===12)return [name+'副'+head];
    if(grade===11)return [name+'作戦主任'];
  }
  if(level===10&&grade>=0&&grade<=10){
    const suffix=name.endsWith('中隊')&&grade===9?'副中隊長':junior[grade];
    return [name+suffix];
  }
  return [];
}
export function positions(grade){
  const list=units.flatMap(u=>titles(u,grade).map((title,i)=>({title,unit:u,key:u.id+'-'+i})));
  if(grade===17)list.reverse();
  return list;
}
export function posting(a,grade){
  const list=positions(grade);
  const saved=list.find(p=>p.key===a.posts?.[grade]);
  if(saved)return saved;
  // On promotion, prefer the same unit, then its parent headquarters.
  for(let u=units[a.postUnit];u;u=units[u.parent]){
    const next=list.find(p=>p.unit===u);
    if(next)return next;
  }
  return list.find(p=>p.unit.branch===a.branch)||list[0];
}
const children=id=>units.filter(u=>u.parent===id&&u.id!==1);
const resources={
  joint:['予算','億円',0],air:['僚機','機',50],sea:['艦船','隻',80],land:['砲台','基',40]
};
const sum=values=>values.reduce((n,x)=>n+x,0);
export function holdings(a){
  if(!a.forces){
    a.forces={budget:10000,air:72,sea:36,land:48,
      orders:{0:[4000,3500,2500],2:[32,20,20],3:[12,12,8],7:[10,10],10:[10,10],
        13:[15,10,10],14:[3,12],17:[6,4],20:[6,4],
        23:[16,20,12],24:[8,8],27:[12,8],30:[6,6]}};
    for(const u of units){
      const old=a.formations?.[u.id];
      if(u.branch==='air'&&u.grade===10&&old?.size)
        a.forces.orders[u.id]=[old.size+(old.reserve||0)];
    }
  }
  return a.forces;
}
// If a ceiling falls, scale actual allocations without rewriting subordinate orders.
function fit(values,limit){
  const total=sum(values);
  if(total<=limit)return values.slice();
  const scaled=values.map(n=>n*limit/total),out=scaled.map(Math.floor);
  const priority=scaled.map((n,i)=>({i,f:n-out[i]})).sort((a,b)=>b.f-a.f);
  for(let i=0,left=limit-sum(out);i<left;i++)out[priority[i].i]++;
  return out;
}
export function command(a,grade,id){
  const u=units[id],f=holdings(a),p=posting(a,grade),direct=children(id);
  const [resource,suffix,cost]=resources[u.branch];
  const budget=u.branch==='joint'?f.budget:f.orders[0][['air','sea','land'].indexOf(u.branch)];
  let limit;
  if(id===0)limit=f.budget;
  else if(id===1)limit=0;
  else if(u.parent===0)limit=Math.min(f[u.branch]-(id===13?1:0),Math.floor(budget/cost));
  else{
    const upper=command(a,grade,u.parent);
    limit=upper.amounts[upper.direct.indexOf(u)];
  }
  const editable=id!==1&&p?.key===id+'-0'&&grade===u.grade;
  const max=direct.length?limit:Math.min(limit,u.branch==='air'?12:limit);
  const requested=f.orders[id]??[max],amounts=fit(requested,max);
  return {u,direct,resource,suffix,cost,budget,limit,max,amounts,editable,requested};
}
export function issueOrder(a,grade,id,values){
  if(!units[id]||!Array.isArray(values))return false;
  const c=command(a,grade,id);
  if(!c.editable||values.length!==c.amounts.length||
    values.some(v=>!Number.isSafeInteger(v)||v<0||v>c.max)||sum(values)>c.max)return false;
  holdings(a).orders[id]=values.slice();
  return true;
}
export function formation(a,grade,level=0){
  const post=posting(a,grade).unit;
  const id=post.branch==='air'&&post.grade===10?post.id:[4,8,6,5,9,11,12][level]??4;
  const c=command(a,grade,id);
  return {size:c.amounts[0],auto:!a.forces.orders[id],squad:c.u.name};
}
export function deploy(g,a,grade){
  const wing=formation(a,grade,g.level);
  const jets=g.allies.filter(e=>e.type==='jet'&&e.hp),leader=jets[0];
  const count=wing.auto?Math.min(wing.size,jets.length):wing.size;
  if(leader){
    for(let i=jets.length;i<count;i++){
      const slot=i-jets.length;
      const jet={...leader,x:(slot%2?1:-1)*(300+Math.floor(slot/2)*120),y:260+slot*32,
        z:-160-slot*75,cd:3+slot*1.25,name:'僚機 '+(i+2)};
      g.allies.push(jet);
    }
    leader.name+='（隊長） '+['HAWK','IRIS','ATLAS','RAY'][a.team.pilot];
  }
  let airborne=0,reserve=0,escort=0,battery=0;
  // The carrier is the launch and recovery point. The other ships and
  // coastal emplacements occupy a fixed set of mission-specific positions.
  const fleet=[15,16,18,19,21,22],army=[25,26,28,29,31,32];
  const remaining={};
  for(const id of [...fleet,...army])remaining[id]=command(a,grade,id).amounts[0];
  function useSlot(e,id){
    if(!remaining[id])return false;
    remaining[id]--;
    e.name=units[id].name+' '+e.name;
    return true;
  }
  g.allies=g.allies.filter(e=>{
    if(e.type==='jet'){
      e.name=wing.squad+' '+e.name;
      if(!e.hp)return wing.auto&&++reserve<=wing.size-count;
      return ++airborne<=count;
    }
    if(e.type==='ship'&&!e.primary)return useSlot(e,fleet[escort++%fleet.length]);
    if(e.type==='sam')return useSlot(e,army[battery++%army.length]);
    return true;
  });
  g.units=[...g.entities,...g.allies];
  g.ships=g.units.filter(e=>e.type==='ship');
}

const $=id=>document.getElementById(id);
export function organization({account:a,ranks,rank,refresh,facility,visit}){
  let offset=0;
  function appointment(only){
    const choices=positions(rank()).filter(p=>!only||p.unit===only);
    if(!choices.length)return '<p>現在の階級で選べる役職はありません。</p>';
    const current=posting(a,rank());
    return '<div class="post-picker"><label>'+ranks[rank()]+'　役職<select id="posting">'+choices.map(p=>
      '<option value="'+p.key+'"'+(p.key===current.key?' selected':'')+'>'+p.title+'</option>').join('')+
      '</select></label><button id="appoint" class="primary">就任する</button></div>';
  }
  function bind(){
    const choose=$('posting');
    if(choose){
      const sync=()=>{
        const current=choose.value===posting(a,rank()).key;
        $('appoint').disabled=current;$('appoint').textContent=current?'就任中':'就任する';
      };
      choose.onchange=sync;sync();
      $('appoint').onclick=()=>{
        const p=positions(rank()).find(v=>v.key===choose.value);
        if(!p)return;
        (a.posts??={})[rank()]=p.key;a.branch=p.unit.branch;a.postUnit=p.unit.id;refresh();sync();
        if($('assignment'))renderOrders(p.unit.id);
        document.querySelectorAll('[data-unit]').forEach(b=>b.classList.toggle('mine',+b.dataset.unit===p.unit.id));
      };
    }
    document.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>{
      if($('station').dataset.screen==='org')offset=$('page-scroll').scrollTop;
      visit('unit',+b.dataset.unit);
    });
  }
  function org(){
    const mine=posting(a,rank()).unit;
    const node=u=>'<button data-unit="'+u.id+'" class="node '+u.branch+(u===mine?' mine':'')+'"><b>'+u.name+'</b><small>'+ranks[u.grade]+'</small></button>';
    const tree=children(0).map(u=>'<div class="branch '+u.branch+'">'+node(u)+children(u.id).map(v=>
      '<div class="regiment">'+node(v)+'<div class="detachments">'+children(v.id).map(node).join('')+'</div></div>').join('')+'</div>').join('');
    facility('軍組織構成',totals()+appointment()+'<div class="hierarchy"><div class="joint-line">'+node(units[0])+'<span>輔弼</span>'+node(units[1])+'</div><div class="branches">'+tree+'</div></div>');
    bind();
    $('page-scroll').scrollTop=offset;offset=0;
  }
  function totals(){
    const f=holdings(a);
    return '<div class="holdings" aria-label="全軍保有数">'+[['全軍予算',f.budget,'億円'],['僚機',f.air,'機'],['艦船',f.sea,'隻'],['砲台',f.land,'基']].map(([label,n,suffix])=>
      '<span>'+label+' <b>'+n.toLocaleString('ja-JP')+suffix+'</b></span>').join('')+'</div>';
  }
  function unit(id){
    const u=units[id],parent=units[u.parent],direct=children(id);
    const link=(v,kind)=>'<button data-unit="'+v.id+'"><small>'+kind+'</small><b>'+v.name+'　›</b></button>';
    const own=command(a,rank(),id);
    const structure=u.grade===10?'<div class="unit-strength">配属'+own.resource+'　<b>'+own.limit+own.suffix+'</b>　／　指揮官　'+titles(u,u.grade)[0]+'</div>':'';
    const gradePath=ranks.map((r,g)=>titles(u,g).map(t=>'<div><small>'+r+'</small>'+t+'</div>').join('')).join('');
    facility('軍組織構成','<div class="unit-sheet '+u.branch+'"><div class="unit-lead"><small>'+branches[u.branch]+'　／　'+(id===1?'輔弼機関':parent?parent.name:'最高指揮機関')+'</small><h2>'+u.name+'</h2><p>'+u.description+'</p></div>'+
      '<h3>組織構成</h3>'+structure+'<div class="relatives">'+(parent?link(parent,id===1?'輔弼先':'上級組織'):'')+(id===0?link(units[1],'輔弼'):'')+
      direct.map(v=>link(v,'直属')).join('')+'</div>'+
      '<details><summary>役職と階級　'+ranks[u.grade]+'・'+titles(u,u.grade)[0]+'</summary><div class="grade-path">'+gradePath+'</div></details>'+
      (titles(u,rank()).length?appointment(u):'')+
      '<h3>編成指揮</h3>'+totals()+'<div id="assignment"></div></div>');
    bind();renderOrders(id);
  }
  function renderOrders(id){
    const c=command(a,rank(),id),box=$('assignment');
    if(id===1){
      box.innerHTML='<b>参謀本部は統合司令官を輔弼します。配分・出動命令の決定権はありません。</b>';return;
    }
    const {u,direct,suffix,resource,limit,max,amounts,editable}=c;
    const split=direct.length>0;
    const label=split?resource+'配分':{air:'出撃僚機数',sea:'出動艦船数',land:'配備砲台数'}[u.branch];
    const heading=id===0?'三軍への予算配分':label;
    const quota=limit.toLocaleString('ja-JP')+suffix;
    const hint=id===0?'個人資金とは別の運用予算です。空軍は1機50億円、海軍は1隻80億円、陸軍は1基40億円で稼働します。':
      u.parent===0?'軍予算 '+c.budget.toLocaleString('ja-JP')+'億円　／　保有 '+holdings(a)[u.branch]+suffix+(id===13?'（うち母艦1隻は常設）':''):
      split?'上級組織からの配分を直属部隊に振り分けます。':u.branch==='air'?'出撃時は所属航空隊の指示を適用します。1回の上限は12機です。':
      u.branch==='sea'?'艦船のある練習で、担当する艦艇の配置枠まで出動します。':'海峡海戦で、担当する西岸の砲台・防空陣地の配置枠まで配備します。';
    const flight=!split&&u.branch==='air';
    const automatic=flight&&!holdings(a).orders[id];
    box.innerHTML='<div class="order-title"><b>'+heading+'</b><span>'+(split?'配分可能 ':'配属 ')+quota+'</span></div><p>'+hint+'</p>'+
      (!editable?'<div class="authority">閲覧のみ　変更には'+ranks[u.grade]+'・'+titles(u,u.grade)[0]+'への就任が必要です。</div>':'')+
      (sum(c.requested)>max?'<p>上級組織の配分に合わせて縮小中です。保存すると現在の数で確定します。</p>':'')+
      '<div class="allocations">'+amounts.map((v,i)=>{
        const name=split?direct[i].name:label;
        const field=split?'<input type="number" inputmode="numeric" min="0" max="'+max+'" step="1" value="'+v+'">':
          '<select id="count">'+(flight?'<option value="auto"'+(automatic?' selected':'')+'>自動</option>':'')+Array.from({length:max+1},(_,n)=>'<option value="'+n+'"'+(!automatic&&n===v?' selected':'')+'>'+n+'</option>').join('')+'</select>';
        return '<label>'+name+'<span>'+(editable?field:'<b>'+(automatic?'自動・上限 ':'')+v.toLocaleString('ja-JP')+'</b>')+suffix+'</span></label>';
      }).join('')+'</div><div class="order-footer"><output id="balance-left"></output>'+
      (editable?'<button class="primary" id="assign">'+(split?'配分を確定':'出動数を確定')+'</button>':'')+'</div>';
    const fields=[...box.querySelectorAll('input,select')];
    const auto=()=>editable?flight&&fields[0].value==='auto':automatic;
    const values=()=>auto()?[max]:fields.map(el=>el.value===''?NaN:Number(el.value));
    const button=$('assign'),status=$('balance-left');
    function sync(){
      const numbers=editable?values():amounts;
      const left=max-sum(numbers);
      const valid=numbers.every(n=>Number.isInteger(n)&&n>=0)&&left>=0;
      if(button)button.disabled=!valid;
      status.classList.toggle('invalid',!valid);
      status.textContent=!valid?'上限内の整数で入力してください':split?'未配分 '+left.toLocaleString('ja-JP')+suffix:
        auto()?'作戦ごとに自動編成（上限 '+max+'機）':'予備 '+(limit-numbers[0])+suffix;
    }
    box.oninput=sync;sync();
    if(button)button.onclick=()=>{
      if(auto()){
        if(!command(a,rank(),id).editable)return;
        delete holdings(a).orders[id];
      }else if(!issueOrder(a,rank(),id,values()))return;
      refresh();renderOrders(id);
      $('balance-left').prepend('保存済み　');
    };
  }
  return {org,unit};
}

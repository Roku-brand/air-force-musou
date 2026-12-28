// IDs 0–4 are the original save slots. Keep existing indices stable.
export const units=[
  ['統合司令部',null,'joint',18,'三軍の最高指揮機関。各軍の作戦目標と優先順位を決め、共通の予備戦力を配分する。'],
  ['参謀本部',0,'joint',17,'統合司令官を輔弼する幕僚機関。各軍から集めた情報を分析し、作戦案と必要な兵站計画を取りまとめる。'],
  ['空軍司令部',0,'air',16,'領空防衛と航空作戦を統括する。中央の即応戦力と二つの方面部隊を結び、各空域の警戒を維持する。'],
  ['中央航空連隊',2,'air',13,'中央の航空予備戦力。二個機動隊と偵察航空隊を束ね、各方面の要請に応じて派遣する。'],
  ['第一機動隊',3,'air',10,'中央航空連隊の即応部隊。平時の警戒待機と、緊急発進時の要撃任務を担う。'],
  ['第二機動隊',3,'air',10,'第一機動隊と交代で空域を警戒し、長時間の護衛任務や方面部隊への増援を担当する。'],
  ['偵察航空隊',3,'air',11,'洋上と沿岸の状況を空から記録し、各部隊の報告と照合して連隊の状況図を更新する。'],
  ['第一方面連隊',2,'air',13,'本土沿岸の防空を担当する。07航空隊と09航空隊の哨戒区域を調整する。'],
  ['07航空隊',7,'air',10,'沿岸基地を拠点に港湾と周辺空域を警戒し、沿岸部の航空交通を守る。'],
  ['09航空隊',7,'air',9,'第一方面の外縁を巡回し、洋上を飛行する偵察機や輸送機を護衛する。'],
  ['第二方面隊',2,'air',13,'離島と海峡にまたがる第二方面を担当する。海軍と連絡を取り、遠隔地の航空支援を調整する。'],
  ['88航空隊',10,'air',10,'島嶼部の前進飛行場を拠点に、離島間の哨戒と基地の防空を担当する。'],
  ['89航空隊',10,'air',9,'海峡を通る船団に航空護衛を提供し、海上航空部隊と警戒情報を共有する。'],
  ['海軍司令部',0,'sea',16,'南北の艦隊を統括し、沿岸警備団と港の警備・艦艇の整備日程を調整する。'],
  ['北海艦隊',13,'sea',15,'深い湾を母港とし、北海の通商路と北の河口を守る。'],
  ['旗艦司令部',14,'sea',12,'北海艦隊の旗艦に乗り組む幕僚組織。各艦の位置を把握し、艦隊運動を調整する。'],
  ['空母隊司令部',14,'sea',13,'北海の空母と随伴する補給艦を指揮する。荒天時の飛行計画を沿岸基地と調整する。'],
  ['護衛艦隊司令部',14,'sea',11,'北方の船団護衛と湾口の対潜警戒を担当する。'],
  ['南海艦隊',13,'sea',15,'南海の島々と海峡を管轄し、外洋から南の河口へ続く航路を守る。'],
  ['旗艦司令部',18,'sea',12,'南海艦隊の旗艦から各艦の報告を集約し、島嶼間の航行を統制する。'],
  ['空母隊司令部',18,'sea',13,'南海の空母と補給艦を指揮し、島の飛行場と艦載機の受け入れを調整する。'],
  ['護衛艦隊司令部',18,'sea',11,'海峡を通過する船団を護衛し、島嶼間の哨戒を行う。'],
  ['沿岸警備団',13,'sea',13,'河口港の警備と水路の保全を担い、南北の艦隊に港湾機能を提供する。'],
  ['陸戦隊',22,'sea',10,'警備艇で港内を巡回し、埠頭や水門の警備にあたる。'],
  ['港湾施設隊',22,'sea',9,'作業艇を運用し、岸壁や航路標識の点検と補修を行う。'],
  ['陸軍司令部',0,'land',16,'東西の国境防衛と首都警備を統括し、中央の補給網を通じて両方面を支える。'],
  ['中央師団',25,'land',15,'首都圏の警備と全軍の予備を受け持ち、東西へ向かう補給路を維持する。'],
  ['近衛大隊',26,'land',11,'首都の官庁街と統合司令部を警護し、重要施設の防衛にあたる。'],
  ['特殊作戦隊',26,'land',10,'中央山麓を拠点に、山岳地での偵察と孤立した要員の救出を担当する。'],
  ['補給作戦隊',26,'land',9,'内陸港で物資を受け取り、鉄道と車列を組み合わせて各師団へ送り出す。'],
  ['東部師団',25,'land',15,'東部国境の峠と盆地を担当し、国境から首都に通じる幹線を守る。'],
  ['師団司令部',30,'land',12,'東部師団長を補佐する幕僚組織。峠の監視情報を集約し、各隊の交代を調整する。'],
  ['歩兵大隊',30,'land',11,'東の峠道と盆地の集落を警備し、国境の監視所を維持する。'],
  ['高射中隊',30,'land',10,'東部盆地の上空を監視し、飛行場と交通結節点の防空にあたる。'],
  ['西部師団',25,'land',15,'西部国境の山地と河谷を受け持ち、西から首都に続く鉄道を守る。'],
  ['師団司令部',34,'land',12,'西部師団長を補佐する幕僚組織。河谷の部隊と連絡し、補給計画を取りまとめる。'],
  ['歩兵大隊',34,'land',11,'西部の谷筋に監視所を設け、国境の道路と鉄道橋を警備する。'],
  ['高射中隊',34,'land',10,'西側山地の空域を監視し、鉄道橋と補給拠点の防空を受け持つ。'],
].map(([name,parent,branch,grade,description],id)=>({id,name,parent,branch,grade,description}));

const branches={joint:'統合',air:'空軍',sea:'海軍',land:'陸軍'};
export function unitLabel(u){
  return units.some(v=>v!==u&&v.name===u.name)?units[u.parent].name+'・'+u.name:u.name;
}
// Specialty and entry grade for each detachment.
const duties={
  4:['機付',0],5:['兵装',0],6:['写真判読',2],8:['整備',0],9:['通信',1],11:['給油',0],12:['航空管制',2],
  15:['航海',4],16:['飛行甲板',1],17:['水測',2],19:['信号',4],20:['航空整備',1],21:['電測',2],
  23:['警備',0],24:['港務',0],27:['警護',0],28:['偵察',4],29:['輸送',0],
  31:['作戦',5],32:['小銃',0],33:['測距',1],35:['兵站',5],36:['小銃',0],37:['測距',1]
};
function titles(unit,grade){
  const {id,name,grade:level}=unit;
  if(id===0)return grade===18?['統合司令官','統合幕僚議長']:grade===17?['統合副司令官']:[];
  if(id===1)return grade===17?['参謀総長']:grade===16?['参謀次長']:[];
  if(level===16){
    if(grade===16)return [name.slice(0,2)+'司令官'];
    if(grade===15||grade===14)return [name+(grade===15?'参謀長':'作戦部長')];
    return [];
  }
  const label=unitLabel(unit),staff=name.endsWith('司令部');
  const head=staff?(name==='師団司令部'?'幕僚長':name==='旗艦司令部'?'首席幕僚':'司令'):
    name.endsWith('艦隊')?'司令官':(name.match(/(連隊|師団|大隊|中隊|団|隊)$/)?.[0]??'隊')+'長';
  if(grade===level)return [label+(staff||head==='司令官'?head:'長')];
  if(grade===level-1)return [label+(staff?'作戦主任':'副'+head)];
  if(grade>level)return [];
  if(!duties[id])return grade===level-2?[name+'作戦参謀']:[];
  const [specialty,min]=duties[id];
  if(grade<min)return [];
  if(id===4&&grade===0)return ['第一機動隊員'];
  if(!staff&&grade>=8)return [label+(unit.branch==='air'?(grade===9?'飛行班長':'編隊長'):grade===9?'中隊長':'小隊長')];
  const role=['手','員','上級員','班長補佐','班長','分隊長','先任曹長','担当准尉',
    '班付士官','士官', '主任士官'][grade];
  return [label+'・'+specialty+role];
}
const services=['air','sea','land'];
export function positions(grade,branch){
  const list=units.flatMap(u=>titles(u,grade).map((title,i)=>({title,unit:u,key:u.id+'-'+i})));
  if(grade===17)list.reverse();
  // The two highest ranks have only joint appointments, irrespective of service.
  return services.includes(branch)?list.filter(p=>p.unit.branch===(grade>=17?'joint':branch)):list;
}
export function posting(a,grade){
  const list=positions(grade,a.branch);
  const key=a.servicePosts?.[a.branch]?.[grade]??a.posts?.[grade];
  const saved=list.find(p=>p.key===key);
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
  if(!a.forces?.structure){
    // Old IDs were positional. Move roles before resolving any command permissions.
    const ids=[...Array.from({length:14},(_,i)=>i),14,16,17,22,23,24,18,20,21,25,30,32,36,34,37,33,26,29,27];
    if(a.postUnit!=null)a.postUnit=ids[a.postUnit];
    for(const [grade,key] of Object.entries(a.posts??{})){
      if(typeof key!=='string')continue;
      const [id,slot]=key.split('-');
      a.posts[grade]=ids[id]+'-'+slot;
    }
    if(a.forces){
      const old=a.forces.orders;
      const next=Object.fromEntries(Object.entries(old).filter(([id])=>+id<13));
      const expand=([x,y])=>[0,x,y];
      Object.assign(next,{13:[old[13][0],old[13][2],old[13][1]],14:expand(old[14]),18:expand(old[20]),22:old[17],
        25:[old[23][2],old[23][0],old[23][1]],26:[old[30][1],0,old[30][0]],30:expand(old[24]),34:expand(old[27])});
      for(const id of [15,16,18,19,21,22,25,28,31,32])if(old[id])next[ids[id]]=old[id];
      a.forces.orders=next;
      a.forces.structure=2;
    }
  }
  if(!a.forces){
    a.forces={structure:2,budget:10000,air:72,sea:36,land:48,
      orders:{0:[4000,3500,2500],2:[32,20,20],3:[12,12,8],7:[10,10],10:[10,10],
        13:[15,14,6],14:[2,3,10],18:[2,3,9],22:[4,2],
        25:[12,18,18],26:[6,4,2],30:[2,6,10],34:[2,6,10]}};
    for(const u of units){
      const old=a.formations?.[u.id];
      if(u.branch==='air'&&!children(u.id).length&&old?.size)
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
  const id=post.branch==='air'&&!children(post.id).length?post.id:[4,8,6,5,9,11,12][level]??4;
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
  const fleet=[17,21,15,19,16,20,23,24],army=[37,33,36,32,27,28,29,35,31];
  const remaining={};
  for(const id of [...fleet,...army])remaining[id]=command(a,grade,id).amounts[0];
  function useSlot(e,id){
    if(!remaining[id])return false;
    remaining[id]--;
    e.name=unitLabel(units[id])+' '+e.name;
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
  if(!services.includes(a.branch)){
    const previous=posting(a,rank())?.unit.branch;
    a.branch=services.includes(previous)?previous:'air';
  }
  function service(){
    const icons={
      air:'M22 3L26 5 27 18 44 29V33L27 29 26 39 32 43V46L24 44 16 46V43L22 39 21 29 4 33V29L21 18Z',
      sea:'M24 14a5 5 0 1 1 .01 0M24 14V44M14 20H34M5 28Q7 41 24 44Q41 41 43 28M3 35L5 28 12 33M36 33L43 28 45 35',
      land:'M24 3L42 10V23Q42 36 24 45Q6 36 6 23V10ZM14 23L24 15 34 23M14 32L24 24 34 32'
    };
    const mission={air:'防空・航空支援',sea:'艦隊運用・沿岸警備',land:'国境防衛・首都警備'};
    const cards=services.map(id=>{
      const hq=units.find(u=>u.parent===0&&u.branch===id);
      return '<button class="'+id+'" data-service="'+id+'" aria-pressed="'+(id===a.branch)+'">'+
        '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="'+icons[id]+'"/></svg>'+
        '<b>'+branches[id]+'</b><strong>'+mission[id]+'</strong><span>'+children(hq.id).map(u=>u.name).join('<br>')+'</span>'+
        '<em>'+(id===a.branch?'✓ 所属中':'所属する')+'</em></button>';
    }).join('');
    facility('所属軍','<div id="services">'+cards+'</div><p class="service-note" aria-live="polite">'+
      branches[a.branch]+'　'+ranks[rank()]+'　／　'+posting(a,rank()).title+'</p><p class="hint">所属を変更しても階級と累計評価は維持されます。役職は軍ごとに保存されます。</p>');
    document.querySelectorAll('[data-service]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.service;
      if(!services.includes(id)||id===a.branch)return;
      a.branch=id;
      a.postUnit=posting(a,rank()).unit.id;
      refresh();service();
      document.querySelector('[data-service="'+id+'"]').focus({preventScroll:true});
    });
  }
  function appointment(only){
    const choices=positions(rank(),a.branch).filter(p=>!only||p.unit===only);
    if(!choices.length)return '<p class="hint">現在の所属軍・階級では就任できません。</p>';
    const current=posting(a,rank());
    return '<div class="post-picker"><label>'+branches[a.branch]+'　'+ranks[rank()]+(rank()>=17?'　共通職':'　役職')+'<select id="posting" aria-label="役職">'+choices.map(p=>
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
        const p=positions(rank(),a.branch).find(v=>v.key===choose.value);
        if(!p)return;
        a.servicePosts??={};
        (a.servicePosts[a.branch]??={})[rank()]=p.key;
        a.postUnit=p.unit.id;refresh();sync();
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
    const structure=!direct.length&&id!==1?'<div class="unit-strength">配属'+own.resource+'　<b>'+own.limit+own.suffix+'</b>　／　指揮官　'+titles(u,u.grade)[0]+'</div>':'';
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
  return {org,unit,service,appointment,bind};
}

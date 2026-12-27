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
export function formation(a,grade){
  const team=units[a.activeUnit],saved=a.formations[a.activeUnit];
  return team&&saved&&grade>=team.grade?{...saved,squad:team.name}:
    {size:0,position:0,reserve:0,squad:'第07飛行隊'};
}

const $=id=>document.getElementById(id);
const children=id=>units.filter(u=>u.parent===id&&u.id!==1);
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
    facility('軍組織構成',appointment()+'<div class="hierarchy"><div class="joint-line">'+node(units[0])+'<span>輔弼</span>'+node(units[1])+'</div><div class="branches">'+tree+'</div></div>');
    bind();
    $('page-scroll').scrollTop=offset;offset=0;
  }
  function unit(id){
    const u=units[id],parent=units[u.parent];
    const link=v=>'<button data-unit="'+v.id+'">'+v.name+'　›</button>';
    const related=children(id);
    if(id===0)related.push(units[1]);
    const gradePath=ranks.map((r,g)=>titles(u,g).map(t=>'<div><small>'+r+'</small>'+t+'</div>').join('')).join('');
    facility(u.name,'<div class="unit-sheet '+u.branch+'"><div class="unit-lead"><small>'+branches[u.branch]+'　／　'+(id===1?'輔弼機関':parent?parent.name:'最高指揮機関')+'　・　指揮階級 '+ranks[u.grade]+'</small><p>'+u.description+'</p></div>'+
      appointment(u)+'<div id="assignment"></div><h3>役職と階級</h3><div class="grade-path">'+gradePath+'</div>'+
      '<h3>関連組織</h3><div class="relatives">'+(parent?link(parent):'')+related.map(link).join('')+'</div></div>');
    bind();
    const box=$('assignment');
    if(rank()<u.grade){
      box.textContent='航空支援の編成は'+ranks[u.grade]+'以上で利用できます。';return;
    }
    const saved=a.formations[id]||{size:0,position:0,reserve:0};
    box.innerHTML='<h3>航空支援の編成</h3><div class="wing-settings"><label>僚機数<select id="count"></select></label><label>配置<select id="formation-side"></select></label><label>増援<select id="extra"></select></label><button class="primary" id="assign">この編成を使用</button></div>';
    const field=(key,values,value)=>{values.forEach(([k,label])=>$(key).add(new Option(label,k)));$(key).value=value};
    field('count',[[0,'全機'],...[1,2,3,4,6,8,10].map(v=>[v,v+'機まで'])],saved.size);
    field('formation-side',[[-1,'左翼'],[0,'中央'],[1,'右翼']],saved.position);
    field('extra',[[0,'なし'],[1,'1機'],[2,'2機']],saved.reserve);
    if(a.activeUnit===id)$('assign').textContent='使用中';
    box.onchange=()=>$('assign').textContent='この編成を使用';
    $('assign').onclick=()=>{
      if(rank()<u.grade)return;
      a.formations[id]={size:+$('count').value,position:+$('formation-side').value,reserve:+$('extra').value};
      a.activeUnit=id;refresh();$('assign').textContent='使用中';
    };
  }
  return {org,unit};
}

import {initFunds,corps,compactYen} from './treasury.js';
import {highestGrade,servicing} from './progression.js';
export {highestGrade};
import {southern} from './sortie.ts';
import {arms,chartControls,citation} from './personnel.js';
import {planning} from './planning.js';
import {catalog,sum,fit,column,totals,inventory,distribute,readiness,policy,inRepair} from './strength.js';
// IDs 0–4 are the original save slots. Keep existing indices stable.
export const units=[
  ['統合司令部',null,'joint',18,'三軍の最高指揮機関。各軍の作戦目標と優先順位を決め、共通の予備戦力を配分する。'],
  ['参謀本部',0,'joint',17,'統合司令官を輔弼する幕僚機関。各軍から集めた情報を分析し、作戦案と必要な兵站計画を取りまとめる。'],
  ['空軍司令部',0,'air',16,'領空防衛と航空作戦を統括する。中央の即応戦力と二つの方面部隊を結び、各空域の警戒を維持する。'],
  ['中央航空連隊',2,'air',13,'中央の航空予備戦力。二個航空機動隊と偵察航空隊を束ね、各方面の要請に応じて派遣する。'],
  ['第一航空機動隊',3,'air',10,'青葉の即応待機隊。要撃機の二機編隊を交代で待機させ、首都圏への接近機に対処する。'],
  ['第二航空機動隊',3,'air',11,'複数の編隊を率いて長距離の護衛に出る。第一航空機動隊の出動時には首都圏の警戒も引き継ぐ。'],
  ['偵察航空隊',3,'air',11,'戦術偵察編隊と電子偵察小隊が組み、洋上の艦影や沿岸施設の変化を連隊へ報告する。'],
  ['第一航空連隊',2,'air',13,'北浦を拠点に北海の防空を担当する。151航空隊が湾口を守り、152航空隊が外洋の哨戒を担う。'],
  ['151航空隊',7,'air',11,'北海軍港の上空を守る戦闘機部隊。基地の管制班と要撃編隊を一体で運用する。'],
  ['152航空隊',7,'air',10,'北方の航路に沿って洋上を哨戒し、遠距離を飛ぶ輸送機の護衛にあたる。'],
  ['第二航空連隊',2,'air',13,'岬原を本拠に南海の防空を担う。遠島の前進飛行場と本土の間で機体と要員を交代させる。'],
  ['858航空隊',10,'air',10,'遠島に展開する小規模な航空隊。洋上攻撃機と海上捜索小隊が南部海岸を守る。'],
  ['878航空隊',10,'air',11,'岬原から海峡へ出動する。船団を護衛し、海軍と航空管制情報を共有する。'],
  ['海軍司令部',0,'sea',16,'中央艦隊の機動戦力と北海・南海の海域防衛を統括する。艦艇の整備と交代を三艦隊間で調整する。'],
  ['中央艦隊',13,'sea',15,'水城に司令部を置く海軍の機動予備。空母を中心とする機動艦隊と、川湊に駐屯する陸戦隊を統括する。'],
  ['機動艦隊',14,'sea',14,'旗艦の空母と随伴する護衛艦を一群として運用する。艦隊司令官が作戦を指揮し、各艦長が自艦の運航を担う。'],
  ['陸戦隊',14,'sea',12,'河口の警備と港の防衛を担う。警備中隊と舟艇隊を擁し、配属艇で人員と物資を運ぶ。'],
  ['北海艦隊',13,'sea',15,'白嶺を母港とし、北海の防衛を担当する。湾口と外洋の警戒を二つの区艦隊に分担させる。'],
  ['第一区艦隊',17,'sea',13,'北海の外洋航路を受け持つ。護衛艦を中心に船団護衛と対潜哨戒を行う。'],
  ['第二区艦隊',17,'sea',12,'白嶺湾と北の河口を担当する。魚雷艇と哨戒艇で入出港する艦船の安全を確保する。'],
  ['南海艦隊',13,'sea',15,'潮見を母港とし、南海の島々と海峡を管轄する。外洋から河口に続く航路を守る。'],
  ['第三区艦隊',20,'sea',13,'海峡を通過する船団の護衛を担当する。防空護衛艦を旗艦とし、第二航空連隊と連携する。'],
  ['第四区艦隊',20,'sea',12,'島嶼間の航路を哨戒する。哨戒艇と輸送艦を運用し、遠島の前進飛行場への補給を支える。'],
  ['陸軍司令部',0,'land',16,'中央・東部・西部の地上部隊を統括する。首都の防衛と両国境の警戒に必要な戦力を配分する。'],
  ['中央総隊',23,'land',15,'首都の警備と全軍の予備を受け持つ。中央河谷の補給網を維持し、東西両方面への増援を支える。'],
  ['近衛師団',24,'land',13,'首都の官庁街と統合司令部を警護する。首都警備大隊が重要施設を守り、近衛中隊が官庁街の防衛を担う。'],
  ['特殊作戦隊',24,'land',12,'中央山麓に駐屯する。山岳地での捜索や孤立した要員の救出に備え、偵察小隊と空挺小隊を編成する。'],
  ['補給作戦隊',24,'land',11,'舟橋の内陸港と貨物駅を結ぶ。装甲輸送中隊と車列護衛小隊が協力し、各方面の補給を維持する。'],
  ['東部方面隊',23,'land',15,'東部国境を管轄する上級司令部。山岳部の第一師団と盆地の第二師団を統括する。'],
  ['第一師団',28,'land',14,'東部山岳地帯を担当する。歩兵大隊が峠の監視所を維持し、高射中隊が峠と幹線道路を守る。'],
  ['第二師団',28,'land',14,'東部盆地に駐屯する。機動歩兵と砲兵を擁し、高射中隊が飛行場の防空を受け持つ。'],
  ['西部方面隊',23,'land',15,'西部山地と河谷を管轄する。第三師団と第四師団を統括し、国境から首都へ向かう鉄道を守る。'],
  ['第三師団',31,'land',14,'西部の河谷を担当する。歩兵大隊が国境の集落を警備し、工兵隊が河川橋を維持する。'],
  ['第四師団',31,'land',14,'西部の鉄道沿線に展開する。高射部隊が駅と補給拠点を守り、機動予備が沿線の警備を支援する。'],
].map(([name,parent,branch,grade,description],id)=>({id,name,parent,branch,grade,description}));

const branches={joint:'統合',air:'空軍',sea:'海軍',land:'陸軍'};
export const unitLabel=u=>u.name;

// Each column is a rank, starting with 二等兵. A slash separates parallel
// billets. Internal companies, battalions and ships are not allocation nodes.
const billets={
  4:'要撃機後席員 機上電測手 空戦管制手 要撃管制班副長 要撃管制班長 後席搭乗長 防空管制分隊長 要撃機先任搭乗員 要撃機操縦士 編隊長',
  5:'護衛機後席員 電子戦機監視手 機上妨害手 電子戦班副長 電子戦班長 護衛機搭乗長 電子戦分隊長 先任搭乗員 戦闘機操縦士 護衛編隊長 副隊長/護衛飛行隊長',
  6:'偵察機後席員 機上映像監視手 電子偵察手 電波監視班副長 電波監視班長 偵察機搭乗長 電子偵察分隊長 先任偵察員 偵察機操縦士 偵察機機長 副隊長/偵察飛行隊長',
  8:'防空監視兵 防空電測手 迎撃誘導手 電測班副長 電測班長 要撃管制班長 防空分隊長 要撃機先任搭乗員 要撃機操縦士 戦闘編隊長 副隊長/要撃飛行隊長',
  9:'哨戒機見張員 哨戒機音響手 機上電測手 対潜班副長 対潜班長 機上電測長 対潜分隊長 先任哨戒員 哨戒機副操縦士 哨戒機機長',
  11:'洋上攻撃機後席員 海上捜索電測手 対艦照準手 海上捜索班副長 海上捜索班長 攻撃機搭乗長 海上捜索分隊長 先任攻撃機搭乗員 攻撃機操縦士 対艦攻撃編隊長',
  12:'護衛機後席員 早期警戒機電測手 機上迎撃誘導手 早期警戒班副長 早期警戒班長 空中管制班長 機上管制分隊長 護衛機先任搭乗員 護衛機操縦士 洋上編隊長 副隊長/護衛飛行隊長',
  15:'甲板員 着艦制動員 発艦誘導員 発艦班副班長 発艦班長 飛行甲板班長 飛行甲板長 航海長補佐 当直士官 航海士 飛行甲板士官 航空長/砲術長 護衛艦長/空母副長 空母艦長/艦隊参謀長',
  16:'陸戦兵 小銃手 機関銃手 副分隊長 分隊長 舟艇班長 小隊先任下士官 舟艇長 小隊長 警備小隊長 陸戦中隊長/舟艇隊長 陸戦大隊長',
  18:'艦橋見張員 船底水測員 対潜音響手 水測班副長 水測班長 水測分隊長 水測長 先任水雷員 対潜士 水雷士 水雷長 護衛艦副長 護衛艦長',
  19:'艦尾機銃手 艇橋見張員 艇首砲手 砲班副長 砲班長 魚雷発射管長 先任砲術員 魚雷艇副長 哨戒艇航海士 魚雷艇長 哨戒艇長 魚雷艇隊司令',
  21:'右舷見張員 防空電測員 高角砲照準手 電測班副長 電測班長 射撃管制班長 電測長 先任防空管制員 砲術士 防空管制士 砲術長 護衛艦副長 護衛艦長',
  22:'艦首砲装填手 艦橋操舵員 艦首砲照準手 主砲班副長 主砲班長 艦橋操舵長 射撃管制長 哨戒艇副長 護衛艦航海士 護衛艦砲術士 哨戒艇長 護衛艦長',
  25:'近衛小銃手 近衛機銃手 近衛狙撃手 衛兵班副長 衛兵班長 近衛狙撃班長 装甲車長 先任衛兵司令 近衛小隊長 衛兵司令 近衛中隊長/警備中隊長 首都警備大隊長 副師団長',
  26:'降下前衛兵 偵察斥候 狙撃手 突入班副長 偵察班長 狙撃班長 降下分隊長 先任降下長 偵察小隊長 突入小隊長 特殊作戦中隊長 作戦群長',
  27:'車列警戒兵 装甲輸送車操縦手 車載機銃手 護衛班副長 護衛班長 輸送分隊長 装甲車列長 先任護衛車長 輸送小隊長 護衛小隊長 輸送中隊長',
  29:'小銃手 擲弾手 機関銃手 副分隊長 分隊長 偵察分隊長 小隊先任下士官 山岳偵察隊先任曹長 歩兵小隊長 山岳偵察小隊長 歩兵中隊長/高射中隊長 歩兵大隊長/高射大隊長 歩兵連隊副長 歩兵連隊長',
  30:'戦車装填手 戦車操縦手 戦車砲手 副車長 車長 先任車長 戦車小隊副長 先任砲手 機動歩兵小隊長 戦車小隊長 戦車中隊長/高射中隊長 機動歩兵大隊長 砲兵連隊副長 砲兵連隊長',
  32:'戦闘工兵 渡河艇機銃手 渡河艇操縦手 戦闘工兵班副長 工兵班長 工兵分隊長 渡河班長 渡河艇長 工兵小隊長 歩兵小隊長 工兵中隊長/歩兵中隊長 歩兵大隊長/工兵大隊長 工兵連隊副長 工兵連隊長',
  33:'砲兵 測距手 照準手 砲班副班長 砲班長 高射砲分隊長 観測班長 射撃指揮所長 高射小隊長 観測小隊長 高射中隊長/歩兵中隊長 高射大隊長/歩兵大隊長 高射連隊副長 高射連隊長'
};
for(const [id,path] of Object.entries(billets)){
  billets[id]=path.split(' ').map(column=>column.split('/'));
}
const leaders={
  2:'空軍司令官',13:'海軍司令官',23:'陸軍司令官',
  14:'中央艦隊司令長官',17:'北海艦隊司令長官',20:'南海艦隊司令長官',
  15:'機動艦隊司令官',18:'第一区艦隊司令',19:'第二区艦隊司令',21:'第三区艦隊司令',22:'第四区艦隊司令',
  24:'中央総隊司令官',28:'東部方面総監',31:'西部方面総監'
};
function titles({id,name,grade:level},grade){
  if(id===0)return grade===18?['統合司令官','統合幕僚議長']:grade===17?['統合副司令官']:[];
  if(id===1)return grade===17?['参謀総長']:[];
  if(grade===level)return [leaders[id]??name+'長'];
  if(grade<0||grade>level)return [];
  if(billets[id])return billets[id][grade].map(role=>name+role);
  const staff=level===13?['副連隊長','作戦主任']:['参謀長','作戦部長'];
  const office=staff[level-grade-1];
  return office?[name+office]:[];
}
// Internal formations group existing billets without changing saved post keys
// or the 20 independent equipment pools. First matching section wins.
const sections={
  4:[['要撃編隊',/搭乗|後席|機上|操縦|編隊/],['防空管制小隊']],
  5:[['護衛編隊',/護衛|操縦|搭乗/],['電子戦小隊']],
  6:[['戦術偵察編隊',/偵察機|飛行隊|先任/],['電子偵察小隊']],
  8:[['要撃編隊',/機先任|編隊|操縦|飛行隊/],['基地防空小隊']],
  9:[['洋上哨戒編隊',/哨戒|機長|操縦/],['対潜捜索班']],
  11:[['対艦攻撃編隊',/攻撃|照準/],['海上捜索小隊']],
  12:[['洋上護衛編隊',/護衛|編隊/],['早期警戒機隊']],
  15:[['護衛艦',/護衛|砲術/],['旗艦空母']],
  16:[['舟艇隊',/舟艇/],['警備中隊',/警備|小銃|機関銃/],['陸戦大隊']],
  18:[['対潜分隊',/水測|音響|対潜|水雷/],['旗艦護衛艦']],
  19:[['魚雷艇隊',/魚雷|砲/],['沿岸哨戒隊']],
  21:[['防空管制班',/電測|射撃|防空/],['旗艦護衛艦']],
  22:[['艦首砲塔',/砲|射撃/],['哨戒艇隊',/哨戒/],['護衛艦艦橋']],
  25:[['近衛中隊',/近衛/],['衛兵小隊',/衛兵/],['首都警備大隊']],
  26:[['空挺小隊',/降下/],['偵察小隊',/偵察|狙撃/],['特殊作戦中隊']],
  27:[['車列護衛小隊',/護衛|機銃|警戒/],['装甲輸送中隊']],
  29:[['山岳偵察小隊',/偵察|山岳/],['高射大隊',/高射/],['歩兵大隊']],
  30:[['機動歩兵大隊',/歩兵/],['高射中隊',/高射/],['戦車小隊']],
  32:[['歩兵大隊',/歩兵/],['渡河小隊',/渡河/],['工兵大隊']],
  33:[['歩兵大隊',/歩兵/],['観測小隊',/観測|測距/],['高射大隊']]
};
export function rosters(id){
  const u=units[id],parts=sections[id]??[];
  const group=(unit,name)=>({unit,name,roles:[]});
  const staff=group(u,id<2?u.name:'本部');
  const groups=parts.map(([name])=>group(u,name));
  const subordinate=units.filter(v=>v.parent===id).map(v=>group(v,v.name));
  function collect(v,main){
    for(let grade=v.grade;grade>=0;grade--){
      titles(v,grade).forEach((title,i)=>{
        const role=grade===v.grade?title:title.replace(v.name,'')||title;
        const internal=v===u&&parts.length&&grade<v.grade&&!/^(戦車中隊長|副隊長|副師団長|艦隊参謀長|歩兵連隊長|歩兵連隊副長|工兵連隊長|工兵連隊副長|高射連隊長|高射連隊副長)$/.test(role);
        const section=internal?groups[parts.findIndex(([,pattern])=>!pattern||pattern.test(role))]:main;
        section.roles.push({grade,key:v.id+'-'+i,role,title});
      });
    }
  }
  collect(u,staff);
  for(const sub of subordinate)collect(sub.unit,sub);
  return [staff,...subordinate,...groups];
}
export function takeOffice(a,grade,key){
  const top=highestGrade(a);
  if(!Number.isInteger(grade)||grade<0||grade>top)return;
  const p=positions(grade,a.branch).find(v=>v.key===key);
  if(!p)return;
  if(grade===top)delete a.selectedGrade;
  else a.selectedGrade=grade;
  a.servicePosts??={};
  (a.servicePosts[a.branch]??={})[grade]=p.key;
  a.postUnit=p.unit.id;
  return p;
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
  joint:['予算','%',0],air:['僚機','機',100],sea:['艦船','隻',800],land:['砲台','基',30]
};

// Version 2 stored orders by array index. Keep the north/south quotas and
// combine staff and line allocations where they now form a single command.
function reorganize(a){
  const ids=[...Array.from({length:14},(_,i)=>i),17,18,18,19,20,21,21,22,14,16,15,23,24,25,26,27,28,29,29,30,31,32,32,33];
  if(a.postUnit!=null)a.postUnit=ids[a.postUnit];
  for(const posts of [a.posts,...Object.values(a.servicePosts??{})]){
    for(const [grade,key] of Object.entries(posts??{})){
      if(typeof key!=='string')continue;
      const [id,slot]=key.split('-');
      const next=ids[id]+'-'+slot;
      if(positions(+grade).some(p=>p.key===next))posts[grade]=next;
      else delete posts[grade];
    }
  }
  const old=a.forces.orders;
  const orders=Object.fromEntries(Object.entries(old).filter(([id])=>+id<13));
  const [north,south,central]=old[13];
  orders[13]=[central,north,south];
  orders[14]=[old[22][1],old[22][0]];
  orders[23]=old[25];orders[24]=old[26];
  for(const id of [23,24,27,28,29])if(old[id])orders[ids[id]]=old[id];
  for(const parent of [14,18,30,34]){
    const [staff,line,other]=old[parent];
    const next=ids[parent];
    orders[next]=[staff+line,other];
    if(old[parent+1]||old[parent+2])
      orders[next+1]=[(old[parent+1]?.[0]??staff)+(old[parent+2]?.[0]??line)];
    if(old[parent+3])orders[next+2]=old[parent+3];
  }
  a.forces.orders=orders;
  a.forces.structure=3;
}
export function holdings(a){
  if(a.forces&&!a.forces.structure){
    // Old IDs were positional. Move roles before resolving any command permissions.
    const ids=[...Array.from({length:14},(_,i)=>i),14,16,17,22,23,24,18,20,21,25,30,32,36,34,37,33,26,29,27];
    if(a.postUnit!=null)a.postUnit=ids[a.postUnit];
    for(const [grade,key] of Object.entries(a.posts??{})){
      if(typeof key!=='string')continue;
      const [id,slot]=key.split('-');
      a.posts[grade]=ids[id]+'-'+slot;
    }
    const old=a.forces.orders;
    const next=Object.fromEntries(Object.entries(old).filter(([id])=>+id<13));
    const expand=([x,y])=>[0,x,y];
    Object.assign(next,{13:[old[13][0],old[13][2],old[13][1]],14:expand(old[14]),18:expand(old[20]),22:old[17],
      25:[old[23][2],old[23][0],old[23][1]],26:[old[30][1],0,old[30][0]],30:expand(old[24]),34:expand(old[27])});
    for(const id of [15,16,18,19,21,22,25,28,31,32])if(old[id])next[ids[id]]=old[id];
    a.forces.orders=next;
    a.forces.structure=2;
  }
  if(a.forces?.structure===2)reorganize(a);
  if(!a.forces){
    a.forces={structure:3,budget:10000,air:72,sea:36,land:48,
      orders:{0:[4000,3500,2500],2:[32,20,20],3:[12,12,8],7:[10,10],10:[10,10],
        13:[13,11,11],14:[10,3],17:[7,4],20:[7,4],
        23:[12,18,18],24:[6,4,2],28:[9,9],31:[9,9]}};
    for(const u of units){
      const old=a.formations?.[u.id];
      if(u.branch==='air'&&!children(u.id).length&&old?.size)
        a.forces.orders[u.id]=[old.size+(old.reserve||0)];
    }
  }
  // Legacy saves already keep column totals in orders. Individual models
  // are assigned by the simulation and no longer constrain those totals.
  initFunds(a);
  delete a.forces.matrices;
  return a.forces;
}


// Lower commands follow progression even while serving in a junior post.
// At the ceiling the actual commanding appointment is still required.
function mayCommand(a,grade,u,post){
  const ceiling=a.xp==null?grade:highestGrade(a);
  if(u.id===1)return false;
  if(ceiling===18&&a.xp!=null)return true;
  if(u.parent===0&&ceiling>=14&&u.branch===a.branch)return true;
  if(u.grade>ceiling)return false;
  if(u.grade===ceiling)return grade===ceiling&&post?.key===u.id+'-0';
  return ceiling===18||u.branch===(a.branch??post?.unit.branch);
}
function offlineCount(f,id){
  const lower=children(id);
  return lower.length?sum(lower.map(v=>offlineCount(f,v.id))):sum(inRepair(f,id))+servicing(f,id).length;
}
export function fitOrder(requested,minimum,max){
  if(!minimum.length||sum(minimum)>max)return fit(requested,max);
  const extra=fit(requested.map((n,i)=>Math.max(0,n-minimum[i])),max-sum(minimum));
  return extra.map((n,i)=>n+minimum[i]);
}
export function command(a,grade,id,aggregate=true){
  const u=units[id],f=holdings(a),p=posting(a,grade),direct=children(id);
  const [resource,suffix,cost]=resources[u.branch];
  const budget=u.branch==='joint'?100:f.funds[u.branch];
  let pool;
  if(id===0)pool=[budget];
  else if(id===1)pool=[0];
  else if(u.parent===0)pool=inventory(f,u.branch,f[u.branch]);
  else{
    const upper=command(a,grade,u.parent,false);
    pool=column(upper.matrix,upper.direct.indexOf(u));
  }
  const limit=sum(pool),editable=mayCommand(a,grade,u,p);
  const max=!direct.length&&u.branch==='air'?Math.min(limit,12):limit;
  const requested=f.orders[id]??[max];
  const minimum=direct.map(child=>id===0?0:offlineCount(f,child.id));
  const matrix=distribute(pool,fitOrder(requested,minimum,max)),amounts=totals(matrix);
  const ready=direct.length?pool.slice():readiness(f,id,pool);
  if(aggregate&&id>1&&direct.length){
    for(const child of direct){
      const lower=command(a,grade,child.id);
      lower.pool.forEach((n,i)=>ready[i]-=n-lower.ready[i]);
    }
  }
  const available=direct.length?pool:fit(ready,amounts[0]);
  return {minimum,u,direct,resource,suffix,cost,budget,limit,max,amounts,editable,requested,pool,matrix,ready,available};
}
export function issueOrder(a,grade,id,values){
  if(!units[id]||!Array.isArray(values))return false;
  const c=command(a,grade,id);
  if(id===0&&sum(values)!==100)return false;
  if(c.minimum.some((n,i)=>values[i]<n))return false;
  if(!c.editable||values.length!==c.amounts.length||
    values.some(v=>!Number.isSafeInteger(v)||v<0||v>c.max)||sum(values)>c.max)return false;
  holdings(a).orders[id]=values.slice();
  return true;
}
export function formation(a,grade,level=0){
  const post=posting(a,grade).unit;
  const id=level===southern.level?southern.wing:post.branch==='air'&&!children(post.id).length?post.id:[4,8,6,5,9,11,12][level]??4;
  const c=command(a,grade,id);
  return {id,size:sum(c.available),auto:!a.forces.orders[id],squad:c.u.name,types:c.available,ready:c.ready};
}
function manifest(counts){
  const list=[];
  for(let n=0;n<Math.max(...counts);n++)counts.forEach((v,i)=>{if(n<v)list.push(i)});
  return list;
}
// An operation draws only from the ready detachments assigned by terminal commands.
export function sortieRoster(a,grade){
  return units.filter(u=>u.id>1&&!children(u.id).length).map(u=>{
    const c=command(a,grade,u.id);
    return {id:u.id,squad:u.name,branch:u.branch,suffix:c.suffix,types:c.available,
      size:sum(c.available),ordered:sum(c.amounts),ready:c.ready,
      orders:u.branch==='air'?policy(a.forces,u.id):null};
  });
}
export function deploy(g,a,grade,live=false){
  const patrol=g.level===southern.level;
  const wing=formation(a,grade,g.level);
  if(patrol)live=true;
  if(live){
    g.friendlyRoster=sortieRoster(a,grade).filter(v=>!patrol||v.id===southern.wing||v.id===southern.fleet);
    Object.assign(wing,g.friendlyRoster.find(v=>v.id===wing.id),{auto:false});
  }
  const orders=wing.orders??policy(a.forces,wing.id);
  const jets=g.allies.filter(e=>e.type==='jet'&&e.hp),leader=jets[0];
  const count=wing.auto?Math.min(wing.size,jets.length):wing.size;
  const selected=manifest(wing.types).slice(0,count);
  const pool=wing.ready.slice();
  for(const type of selected)pool[type]--;
  const reserves=manifest(pool);
  g.wingOrders=orders;g.wingStrength=count;
  g.wingReserve=wing.auto?undefined:reserves.length;
  if(leader){
    for(let i=jets.length;i<count;i++){
      const slot=i-jets.length;
      g.allies.push({...leader,x:(slot%2?1:-1)*(300+Math.floor(slot/2)*120),y:260+slot*32,
        z:-160-slot*75,cd:3+slot*1.25,name:'僚機 '+(i+2)});
    }
    if(g.carrier&&!wing.auto&&count&&orders.reinforce!=='補充なし'){
      const waiting=g.allies.filter(e=>e.type==='jet'&&!e.hp).length;
      for(let j=waiting;j<reserves.length;j++)g.allies.push({...leader,hp:0,name:'予備機 '+(j+1)});
    }
    leader.name+='（隊長） '+['HAWK','IRIS','ATLAS','RAY'][a.team.pilot];
  }
  let airborne=0,reserve=0,escort=0,battery=0;
  const fleet=patrol?[southern.fleet]:[15,18,21,19,22,16],army=patrol?[]:[33,30,32,29,25,26,27];
  const remaining={};
  for(const id of [...fleet,...army])remaining[id]=manifest(live?g.friendlyRoster.find(v=>v.id===id).types:command(a,grade,id).available);
  if(patrol){
    const first=g.allies.find(e=>e.type==='ship');
    const n=remaining[southern.fleet].length;
    // Two patrol columns, expanding across the bay for larger deployments.
    for(let i=1;i<n;i++){
      const col=i%6;
      g.allies.push({...first,name:'哨戒艦 '+String(i+1).padStart(2,'0'),cd:4+i*1.1,
        x:[-330,330,-650,650,-950,950][col],z:760-Math.floor(i/6)*280-Math.floor(col/2)*100});
    }
  }
  function useSlot(e,id){
    if(live&&!remaining[id].length){
      const alternate=(units[id].branch==='sea'?fleet:army).find(v=>remaining[v].length);
      if(alternate===undefined)return false;
      id=alternate;
    }
    const i=remaining[id].shift();
    if(i===undefined)return false;
    const branch=units[id].branch;
    e.unitId=id;e.equipment=i;
    if(branch==='land')e.site=i===2||i===3?'battery':undefined;
    e.name=units[id].name+' '+(patrol?'':catalog[branch][i][0]+' ')+e.name;
    const scale=(branch==='sea'?[1.55,1.3,1,.95,.75]:[.9,1,1.2,1.05,.7])[i];
    e.hp=e.maxHp=Math.max(1,Math.round(e.maxHp*scale));
    return true;
  }
  g.allies=g.allies.filter(e=>{
    if(e.type==='jet'){
      if(!e.hp&&(!count||reserve>=reserves.length||orders.reinforce==='補充なし'))return false;
      const slot=airborne;
      const type=e.hp?selected[airborne++]:reserves[reserve++];
      if(type===undefined)return false;
      const [name,,model]=catalog.air[type];
      e.unitId=wing.id;e.equipment=type;e.model=model;e.slot=slot;
      e.name=wing.squad+' '+name+' '+e.name;
      e.maxHp=[2,2.25,2,3,2][type];if(e.hp)e.hp=e.maxHp;
      if(e.hp&&orders.shape!=='分散'){
        const side=slot%2?1:-1,row=1+Math.floor(slot/2);
        const [x,z]=orders.shape==='縦隊'?[0,-155*(slot+1)]:[side*135*row,orders.shape==='横隊'?0:-115*row];
        e.x=g.player.x+x;e.z=g.player.z+z;e.y=Math.max(240,g.player.y+slot*7);
      }
      return true;
    }
    if(e.type==='ship'&&!e.primary)return useSlot(e,fleet[escort++%fleet.length]);
    if(e.type==='sam')return useSlot(e,army[battery++%army.length]);
    return true;
  });
  for(const side of [g.allies,g.entities]){
    const flights=side.filter(o=>o.type==='jet');
    flights.forEach((o,i)=>{if(i%2)o.lead=flights[i-1]});
  }
  g.units=[...g.entities,...g.allies];
  g.ships=g.units.filter(e=>e.type==='ship');
}
const $=id=>document.getElementById(id);
export function organization({account:a,ranks,rank,refresh,facility,visit,cue,map}){
  const state={x:0,y:0,z:0};
  if(!services.includes(a.branch)){
    const previous=posting(a,rank())?.unit.branch;
    a.branch=services.includes(previous)?previous:'air';
  }
  function service(){
    const mission={air:'領空防衛・航空支援',sea:'艦隊運用・海上護衛',land:'国境防衛・首都警備'};
    const cards=services.map((id,i)=>{
      const hq=units.find(u=>u.parent===0&&u.branch===id);
      return '<button class="'+id+'" data-service="'+id+'" aria-pressed="'+(id===a.branch)+'">'+
        '<i style="--slice:'+i*50+'%"></i><div>'+arms(id)+'<b>'+branches[id]+'</b><small>'+['AIR FORCE','NAVY','ARMY'][i]+'</small>'+
        '<div class="branch-stock"><b>'+a.forces[id]+corps[id].suffix+'</b><span>予算 '+compactYen(a.forces.funds[id])+'</span></div><strong>'+mission[id]+'</strong><span>'+children(hq.id).map(u=>u.name).join(' ／ ')+'</span></div>'+
        '<em>'+(id===a.branch?'✓ 所属中':'転属する　›')+'</em></button>';
    }).join('');
    facility('所属軍','<div id="services">'+cards+'</div><p class="service-note" aria-live="polite">'+
      branches[a.branch]+'　'+ranks[rank()]+'　／　'+posting(a,rank()).title+'　転属しても階級と評価は維持されます</p>');
    document.querySelectorAll('[data-service]').forEach(b=>b.onclick=()=>{
      const id=b.dataset.service;
      if(!services.includes(id)||id===a.branch)return;
      a.branch=id;state.filter='';state.z=0;
      if(a.preferences.autoSite!==false){
        a.preferences.autoSite=true;a.preferences.site={air:1,sea:0,land:3}[id];
      }
      const post=posting(a,rank());
      a.postUnit=post.unit.id;
      refresh();service();cue(id);
      citation('転属辞令　'+branches[id],post.title,rank());
      document.querySelector('[data-service="'+id+'"]').focus({preventScroll:true});
    });
  }
  function appoint(key,grade=rank()){
    const p=takeOffice(a,grade,key);
    if(!p)return false;
    state.filter='';state.z=0;refresh();cue('confirm');
    citation('任命辞令　'+ranks[grade],p.title,grade);
    return true;
  }
  function tree(){
    const post=posting(a,rank()),mine=post.unit;
    const path=new Set();
    for(let u=mine;u;u=units[u.parent])path.add(u.id);
    const node=u=>{
      const c=command(a,rank(),u.id);
      const count=sum(c.ready),pct=c.limit?Math.round(100*count/c.limit):0;
      const strength=u.id===1?'幕僚機関':u.id===0?'三軍統括':c.limit+c.suffix;
      return '<button data-unit="'+u.id+'" class="node '+u.branch+(path.has(u.id)?' lineage':'')+(u===mine?' mine':'')+
        (c.editable?' commandable':'')+(u.branch!=='joint'&&u.branch!==a.branch&&!c.editable?' external':'')+
        (u.id>1&&(!count||pct<80)?' deficit':'')+'">'+arms(u.branch,u.id)+'<span><b>'+u.name+'</b><small>'+ranks[u.grade]+'　'+strength+'</small></span></button>';
    };
    const tree=children(0).map(u=>'<div data-corps-id="'+u.branch+'" class="corps '+u.branch+'"><div class="supreme">'+node(u)+
      '<button data-fold aria-label="'+u.name+'の展開切替" aria-expanded="true">−</button></div><div class="regiments">'+children(u.id).map(v=>
      '<div class="regiment">'+node(v)+'<div class="detachments" role="group" aria-label="'+v.name+'の直属部隊">'+children(v.id).map(child=>'<div class="sub-unit">'+node(child)+'</div>').join('')+'</div></div>').join('')+'</div></div>').join('');
    facility('全軍組織図','<div class="org-tools"><button id="org-mine">所属部隊</button><button id="org-all">全体</button>'+
      '<button id="org-minus" aria-label="縮小">−</button><output id="org-scale"></output><button id="org-plus" aria-label="拡大">＋</button></div>'+
      '<div id="org-frame" tabindex="0"><div id="org-tree"><div class="joint-line">'+node(units[0])+'<span>輔弼</span>'+node(units[1])+'</div><div class="org-columns">'+tree+'</div></div></div>'+
      '<div class="chart-legend"><div class="branch-filters" role="group" aria-label="表示する軍">'+['',...services].map(id=>'<button data-tree="'+id+'">'+(branches[id]||'三軍')+'</button>').join('')+'</div><span>所属</span><span>指揮可</span><span>戦力不足</span><span>管轄外</span></div>');
    document.querySelectorAll('[data-unit]').forEach(b=>b.onclick=()=>visit('unit',+b.dataset.unit));
    chartControls(state);
  }
  return {tree,service,appoint,planning:id=>planning({a,rank,facility,refresh,command,issueOrder,cue,fitOrder},id)};
}

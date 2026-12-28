// Coordinates on the 1000 × 600 relief sheet. Unit IDs refer to the order of battle.
export const sites=[
  ['首都・京央','統合司令地区',481,292,'joint',[0,1,25],'中央河谷の官庁街。東西を結ぶ鉄道と南北の舟運が交わる。'],
  ['白嶺','北海軍港',347,112,'sea',[17,18,19],'湾奥の深水岸壁に空母を収容。西の岬が北からのうねりを遮る。'],
  ['潮見','南海軍港',643,479,'sea',[20,21,22],'島陰の泊地に旗艦と護衛艦が集結。海峡を経て外洋へ出る。'],
  ['川湊','河口警備基地',492,456,'sea',[16],'南の河口と港の水門を警備する。小型艇の修理施設を併設。'],
  ['水城','海軍司令地区',526,156,'sea',[13,14,15],'北の河口を見渡す高台。中央艦隊の司令部を置き、湾内の深水岸壁を機動艦隊の母港とする。'],
  ['青葉','中央航空基地',341,237,'air',[2,3,4,5,6],'首都西側の平野に滑走路を設置。首都防空と広域偵察を担う。'],
  ['北浦','北部航空基地',696,160,'air',[7,8,9],'北岸の海岸段丘から洋上を哨戒し、軍港への進入路を監視する。'],
  ['岬原','南部航空基地',322,420,'air',[10,12],'南岸の台地に展開し、島嶼部への補給と船団の上空援護を担う。'],
  ['遠島','前進飛行場',816,529,'air',[11],'海峡東端の島に設けた短い滑走路。燃料と部品は海路で搬入する。'],
  ['高城','東部駐屯地',786,300,'land',[28,29,30],'国境の峠を下った盆地。幹線道路と東側の防空陣地を結ぶ。'],
  ['谷川','西部駐屯地',191,316,'land',[31,32,33],'西の国境を越える谷筋に沿って展開し、鉄道橋を守る。'],
  ['榛野','中央駐屯地',634,321,'land',[23,24,26],'首都東側の山麓に陸軍司令部と中央総隊を置く。'],
  ['舟橋','兵站集積地',507,377,'land',[27],'河港と貨物駅を直結し、両方面の駐屯地に物資を中継する。']
].map(([name,type,x,y,branch,ids,note])=>({name,type,x,y,branch,ids,note}));
// One theatre coordinate system for the briefing and the interactive atlas.
export const patrolArea={x:695,y:540};
export function patrolMap(){
  const {x,y}=patrolArea;
  const bases=[22,11].map(id=>sites.find(s=>s.ids.includes(id)));
  const routes=bases.map((b,i)=>'<path d="M'+b.x+' '+b.y+' Q'+(i?770:650)+' 543 '+x+' '+y+'" fill="none" stroke="#ffe291" stroke-width="2" stroke-dasharray="6 4"/><circle cx="'+b.x+'" cy="'+b.y+'" r="6" fill="#65daff" stroke="white" stroke-width="2"/><text x="'+b.x+'" y="'+(b.y-13)+'">'+b.name+'</text>').join('');
  return '<svg class="patrol-chart" viewBox="492 419 484 169" role="img" aria-label="潮見と遠島から南部海岸の作戦海域へ"><image href="art/relief.jpg" width="1000" height="600" preserveAspectRatio="none"/><rect x="492" y="419" width="484" height="169" fill="#041c36" opacity=".32"/>'+routes+
    '<g transform="translate('+x+' '+y+')"><circle r="21" fill="#ff502654" stroke="#ffb18c" stroke-width="1.6"/><path d="M0 -11L11 0 0 11 -11 0Z" fill="#ff674c" stroke="white" stroke-width="2"/><text x="44" y="-33">侵犯海域</text></g></svg>';
}

import {createStation} from './station.js';
import {config,plan,training,supplies,refresh,kit,equip,canCommand,reward,setupBase} from './base.js';
import {orders,autoPilot,chart} from './command.js';
import {CombatAudio} from './combatAudio.ts';
import {warmup,preparePreview} from './assets.ts';
import {activePad,bindPointers,buttons} from './input.ts';
import {min,max,PI,clamp} from './math.ts';
import {missions,aircraft,powerLevel,Sortie,rules} from './sortie.ts';
import {measureHud,renderWorld,width,height,ctx,skyCtx,resize,setQuality,camera,instruments,scene,silhouette} from './view.js';
import {FrameBudget} from './performance.ts';
for(const event of ['selectstart','dragstart'])document.addEventListener(event,e=>e.preventDefault());
const $=id=>document.getElementById(id);
const menu=$('menu'),flight=$('flight'),panel=$('panel');
let selected=0,mode='menu',game,mouse=false,muted=false;
const touch=matchMedia('(any-pointer:coarse)').matches;
const keys=new Set();
let deckTap=false;
let steerX=0,steerY=0;
const pointers=bindPointers(flight,()=>mode==='play',unlock);
const {taps}=pointers;
let audio,volume,motor;
let combat,baseNoise,toolTime=0;
function mix(){
  const level=muted?0:config.volume/100;
  if(volume)volume.gain.value=.55*level;
  combat?.setVolume(level);
  if(!level)window.speechSynthesis?.cancel();
  if(baseNoise){
    const active=(!menu.hidden||mode==='hangar'||mode==='station')&&!document.hidden;
    const gain=active?config.ambient*.01:0;
    baseNoise.wind.gain.setTargetAtTime(gain*(config.site===0?.2:.075),audio.currentTime,.15);
    baseNoise.jet.gain.setTargetAtTime(.22*gain,audio.currentTime,.12);
  }
}
function clearance(){
  if(muted||!config.volume)return;
  const synth=window.speechSynthesis;
  const voice=synth?.getVoices().find(v=>v.localService&&v.lang.startsWith('ja'));
  if(!voice)return;
  const msg=new SpeechSynthesisUtterance(game.deck==='parked'?'発艦を許可する':'作戦開始');
  msg.voice=voice;msg.lang='ja-JP';msg.volume=config.volume/125;msg.rate=1.12;
  synth.speak(msg);
}
function radio(level=1){
  if(!audio||muted)return;
  const source=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain();
  source.buffer=baseNoise.buffer;filter.type='bandpass';filter.frequency.value=1850;
  source.connect(filter);filter.connect(gain);gain.connect(volume);
  gain.gain.setValueAtTime(.19*level,audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(.001,audio.currentTime+.19);
  source.start(0,0,.2);
}
const engine=new Audio('sound/turbine.wav');
engine.preload='auto';engine.preservesPitch=false;
engine.loop=true;
function playClip(clip){
  clip.play().catch(()=>{});
}
function updateAudio(){
  const speed=powerLevel(game),prop=game.plane.id==='zero';
  engine.playbackRate=prop ? .48+speed*.32 : .82+speed*.55+game.boost*.13;
  engine.volume=(prop ? .39 : .52+speed*.28)*config.volume/100;

}
function unlock(){
  if(!window.AudioContext)return;
  if(!audio){
    audio=new AudioContext({latencyHint:'interactive'});
    combat=new CombatAudio(audio);
    volume=audio.createGain();volume.connect(audio.destination);
    const gain=audio.createGain();gain.gain.value=0;
    gain.connect(volume);
    const wind=audio.createBufferSource(),low=audio.createBiquadFilter();
    const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
    const noise=buffer.getChannelData(0);
    for(let i=0;i<noise.length;i++)noise[i]=Math.random()*2-1;
    wind.buffer=buffer;wind.loop=true;low.frequency.value=650;
    wind.connect(low);low.connect(gain);wind.start();
    motor={gain,low};
    const breeze=audio.createGain(),jet=audio.createGain(),hum=audio.createBiquadFilter();
    breeze.gain.value=jet.gain.value=0;hum.type='bandpass';hum.frequency.value=158;hum.Q.value=7;
    breeze.connect(volume);wind.connect(hum);hum.connect(jet);jet.connect(volume);
    const wave=audio.createBufferSource(),cycle=audio.createBuffer(1,audio.sampleRate*6,audio.sampleRate);
    const samples=cycle.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=.55+.45*Math.sin(2*PI*i/samples.length);
    wave.buffer=cycle;wave.loop=true;
    const swell=audio.createGain();swell.gain.value=0;
    wave.connect(swell.gain);low.connect(swell);swell.connect(breeze);wave.start();
    baseNoise={wind:breeze,jet,buffer};
    window.speechSynthesis?.getVoices();
  }
  if(audio.state!=='running')audio.resume().catch(()=>{});
  mix();
}
function sound(id,combo=1,source){
  if(!audio||muted)return;
  combat.cue(id,source,game?.player);
  const t=audio.currentTime;
  function note(from,to,duration,amount,type='sine',delay=0){
    const osc=audio.createOscillator(),env=audio.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(from,t+delay);
    osc.frequency.exponentialRampToValueAtTime(to,t+delay+duration);
    env.gain.setValueAtTime(amount,t+delay);
    env.gain.exponentialRampToValueAtTime(.0001,t+delay+duration);
    osc.connect(env);env.connect(volume);osc.start(t+delay);osc.stop(t+delay+duration);
  }
  if(id==='lock')note(960,1380,.16,.19);
  if(id==='tool')note(2130,1430,.092,.045*config.ambient/100);
  if(id==='touchdown'){note(160,38,.48,.34,'triangle');note(980,130,.38,.105)}
  if(id==='promote'){note(650,1120,.32,.14);note(1550,1900,.36,.07,'sine',.12)}
  if(id==='open')note(430,730,.095,.15);
  if(id==='back')note(570,285,.085,.13);
  if(id==='switch')note(920,680,.046,.115);
  if(id==='confirm'){
    note(460,515,.075,.15);
    note(765,790,.125,.12,'sine',.06);
  }
  if(id==='launch'){
    note(155,53,.32,.27,'triangle');
    note(260,880,.38,.085,'sine',.035);
  }
  if(id==='alert'){note(850,750,.21,.2,'square');note(850,750,.21,.2,'square',.24)}
  if(id==='hit')note(150,44,.18,.37,'triangle');
  if(id==='damage'||id==='kill'){
    if(id==='kill')note(min(1600,420*1.2**combo),880,.36,.25,'sine',.11);
  }
  if(id==='win')[440,554,660,880].forEach((hz,i)=>note(hz,hz,.7,.3,'triangle',i*.13));
}
function uiCue(id){
  if(muted)return;
  unlock();
  sound(id);
}
function resetInput(){
  deckTap=false;keys.clear();pointers.reset();steerX=steerY=0;
  for(const id of buttons)$(id).classList.remove('held');
}
function select(i){
  selected=i;
  updateLoadout();
  $('stage-name').textContent=missions[i][0];
  $('stage-code').textContent='ステージ選択　/　0'+(i+1);
  $('stage-photo').src=$('art').children[i].src;
  $('command').hidden=!canCommand(i);
  if(renderWorld)warmup(i,chosen);
  [...$('art').children].forEach((el,j)=>el.classList.toggle('active',i===j));
  [...$('missions').children].forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
}
missions.forEach(([title],i)=>{
  const button=document.createElement('button');
  button.className='mission';
  button.innerHTML='<em>0'+(i+1)+'</em><b>'+title+'</b>';
  const image=$('art').children[i].cloneNode();
  button.append(image);
  button.onclick=()=>{select(i);home(true)};
  $('missions').append(button);
});
function transition(next){
  resetInput();
  mode=next;
  panel.close();
  $('station').hidden=next!=='station';
  if(next!=='station')panel.append($('info'),$('actions'));
  if(next==='menu'||next==='play')pages.leave();
  bay.hidden=next!=='hangar';
  menu.hidden=next!=='menu';
  mix();
  flight.hidden=next!=='play';
  if(!flight.hidden)measureHud();
  $('operations').hidden=next!=='play'||!game?.command;
  flight.classList.toggle('commanding',!!game?.command);
  $('inspection').hidden=next!=='inspect';
  if(game&&next!=='inspect')game.orbit=null;
  if(next==='play'&&!muted){engine.volume=.52*config.volume/100;playClip(engine)}
  else engine.pause();
  if(['paused','menu','inspect'].includes(next))combat?.stop();
  if(motor)motor.gain.gain.setTargetAtTime(next==='play'?.145:0,audio.currentTime,.05);
}
function start(i,command=false){
  unlock();
  select(i);
  combat?.stop();
  game=new Sortie(i,sound,chosen);
  equip(game);
  game.command=command&&canCommand(i);
  if(game.command){
    Object.assign(game,plan);
    orders(game);
  }
  lag=0;budget.reset();outro=0;setQuality(1);
  transition('play');
  updateDeck();
  sound('launch');radio();clearance();
  if(game.target)sound('lock');
}
function home(confirmed=false){
  uiCue(confirmed===true?'confirm':'back');
  transition('menu');game=null;showAircraft();
  setQuality(1);
}
function show(kicker,title,content,actions){
  if(mode==='station')$('page-title').textContent=title;
  else{
    panel.querySelector('.kicker').textContent=kicker;
    panel.querySelector('h2').textContent=title;
  }
  $('info').innerHTML=content;
  $('actions').replaceChildren();
  actions.forEach(([text,fn],i)=>{
    const btn=document.createElement('button');
    btn.textContent=text;
    if(!i)btn.className='primary';
    btn.onclick=fn;$('actions').append(btn);
  });
  if(mode!=='station')panel.showModal();
}
const row=(a,b)=>'<div class="row"><span>'+a+'</span><b>'+b+'</b></div>';
let chosen=aircraft[0],candidate=0;
try{chosen=aircraft.find(plane=>plane.id===localStorage.getItem('sky.plane'))||chosen}catch{}
const bay=$('hangar'),table=$('turntable');
let spin=-2.42,tilt=.51,grab=null;
function updateChoice(){
  $('current-plane').textContent=chosen.name;
  $('open-hangar').querySelector('path').setAttribute('d',chosen.shape);
}
function browse(i){
  candidate=(i+aircraft.length)%aircraft.length;
  const plane=aircraft[candidate];
  const saved=kit(plane.id);
  const upgrades=training[plane.id]||{};
  $('wing').checked=!!upgrades.wing;$('engine').checked=!!upgrades.engine;$('armor-up').checked=!!upgrades.armor;
  $('part').value=saved.part;
  $('paint').value=saved.paint;
  $('air-name').textContent=plane.name;
  $('air-title').textContent=plane.title;
  $('air-info').textContent=plane.info;
  $('role').textContent=plane.role;
  [...$('roster').children].forEach((button,j)=>button.setAttribute('aria-pressed',j===candidate));
  spin=-2.42;tilt=plane.id==='b2' ? .73 : .51;
  updateStats();
  uiCue('switch');
}
function updateStats(){
  const p=aircraft[candidate];
  const top=p.fast*($('engine').checked?1.1:1);
  const turn=p.turn*($('wing').checked?1.1:1);
  const hp=p.hp+Number($('armor-up').checked)+Number($('part').value==='3');
  $('air-stats').innerHTML=row('最高速度',Math.round(top*3.6)+' km/h')+row('旋回性能',Math.round(turn*180/PI)+'° / 秒')+row('耐久',hp);
}
aircraft.forEach((plane,i)=>{
  const button=document.createElement('button');
  button.innerHTML='<svg aria-hidden="true" viewBox="-50 -50 100 100"><path d="'+plane.shape+'"/></svg>'+plane.name;
  if(renderWorld){
    button.onpointerenter=button.onfocus=()=>preparePreview(plane.id);
  }
  button.onclick=()=>browse(i);
  $('roster').append(button);
});

function openBay(i){
  browse(i);
  $('roster').children[candidate].focus();
}
function order(i){
  select(i);
  show('COMMAND','指揮監督　'+missions[i][0],'<p>自機は自動操縦。戦闘中も部隊の任務を変更できます。</p><div id="plan"></div>',
    [['指揮を開始',()=>start(i,true)],['戻る',pages.back]]);
  orders(plan,$('plan'));$('plan').onchange=refresh;
}
let heading=-2.21,dragX=null,previous=-1000,ready=null;
$('base-nav').append($('open-hangar'));
function updateLoadout(){
  const p=chosen,m=training[p.id]||{};
  $('loadout').textContent=p.name+'　/　'+supplies[kit(p.id).part]+'　'+Math.round(3.6*p.fast*(m.engine?1.1:1))+' km/h　›';
  $('objective').textContent=missions[selected][1]+'　→ '+([3,5,6].includes(selected)?'母艦':'帰還点');
}
function apply(){
  document.documentElement.style.setProperty('--manual-top',config.inset+'px');
  $('pilot').textContent=config.pilot||'第07飛行隊';
  flight.classList.toggle('lefty',!!config.layout);
  mix();previous=-1000;
}
const pages=createStation({transition,mode:()=>mode,home,uiCue,selected:()=>selected,mission:missions,plane:()=>chosen,planeIndex:()=>aircraft.indexOf(chosen),toggleAudio});
const facilities=setupBase({show,home,select,current:()=>selected,plane:()=>chosen,visit:pages.visit,orders,sensitivityControl,apply});
function showAircraft(){
  const plane=chosen;ready=null;
  Promise.resolve(renderWorld&&warmup(0,plane)).then(()=>{
    if(menu.hidden||plane!==chosen)return;
    ctx.clearRect(0,0,width,height);skyCtx.clearRect(0,0,width,height);
    ready=plane;previous=-1000;updateLoadout();
  });
}
function showcase(now){
  if(ready!==chosen||document.hidden||now-previous<(dragX!==null?16:config.quality===.65?125:66))return;
  previous=now;
  const hour=new Date().getHours();
  const time=config.time||(hour<5||hour>=19?4:hour<9?1:hour<16?2:3);
  const light=[1,.83,1,.7,.37][time];
  const sky=$('horizon');
  if(sky.dataset.time!==String(time)){
    sky.dataset.time=time;
    sky.style.setProperty('--light',light);
    sky.style.setProperty('--sky','url(art/'+(time===2?'harbor':time===1?'summit':'coast')+'-sky.png)');
  }
  const area=new DOMRect(menu.offsetLeft+menu.clientWidth*.08,menu.offsetTop+menu.clientHeight*.11,menu.clientWidth*.84,menu.clientHeight*.77);
  setQuality(config.quality===.65?.65:1);
  const active=renderWorld?.preview(chosen,heading,.21,now*.001,area,kit(chosen.id).paint,config.site,light);
  menu.classList.toggle('showcase',!!active);
  if(audio&&now>toolTime&&config.ambient){
    toolTime=now+8200+Math.random()*8000;
    if(config.site===2)sound('tool');else if(!panel.open&&Math.random()<.4)radio(config.ambient/100);
  }
}
const apron=$('apron');
apron.onpointerdown=e=>{apron.setPointerCapture(e.pointerId);dragX=e.clientX;unlock()};
apron.onpointermove=e=>{
  if(dragX===null||!apron.hasPointerCapture(e.pointerId))return;
  heading+=(e.clientX-dragX)*.015;dragX=e.clientX;
};
apron.onlostpointercapture=()=>dragX=null;

apply();updateChoice();select(0);showAircraft();

for(const id of ['paint','part','wing','engine','armor-up'])$(id).onchange=()=>{updateStats();uiCue('switch')};
$('choose').onclick=()=>{
  chosen=aircraft[candidate];
  training[chosen.id]={wing:$('wing').checked,engine:$('engine').checked,armor:$('armor-up').checked};
  Object.assign(kit(chosen.id),{paint:Number($('paint').value),part:Number($('part').value)});
  refresh();
  updateChoice();
  try{localStorage.setItem('sky.plane',chosen.id)}catch{}
  home(true);$('go').focus();
};
table.onpointerdown=e=>{
  table.setPointerCapture(e.pointerId);
  grab={x:e.clientX,y:e.clientY};
};
table.onpointermove=e=>{
  if(!grab||!table.hasPointerCapture(e.pointerId))return;
  spin+=(e.clientX-grab.x)*.011;
  tilt=clamp(tilt+(e.clientY-grab.y)*.007,-1.2,1.52);
  grab={x:e.clientX,y:e.clientY};
};
table.onlostpointercapture=()=>grab=null;
function turntable(now){
  const area=table.getBoundingClientRect();

  const x=area.left+area.width/2,y=area.top+area.height/2;
  const plane=aircraft[candidate],r=min(area.width,area.height);
  ctx.clearRect(0,0,width,height);
  const bg=skyCtx.createRadialGradient(x,y,0,x,y,max(width,height)*.69);
  bg.addColorStop(0,'#426283');bg.addColorStop(.5,'#152b41');bg.addColorStop(1,'#071421');
  skyCtx.fillStyle=bg;skyCtx.fillRect(0,0,width,height);
  skyCtx.strokeStyle='#b3dcff1a';skyCtx.lineWidth=1;
  for(const size of [.44,.47]){
    skyCtx.beginPath();skyCtx.ellipse(x,y,r*size,r*size,0,0,2*PI);skyCtx.stroke();
  }
  const active=renderWorld?.preview(plane,spin,tilt,now*.001,area,Number($('paint').value));
  bay.classList.toggle('flat',!active);
  if(!active)silhouette(ctx,plane,x,y,r*.0086);
}
let sensitivity=.65;
try{
  const saved=Number(localStorage.getItem('sky.sensitivity'));
  if(saved>=.3&&saved<=1)sensitivity=saved;
}catch{}
function sensitivityControl(){
  const label=document.createElement('label');
  label.className='sensitivity';
  label.innerHTML='<span>操縦感度</span><input type="range" min="30" max="100" step="5" aria-label="操縦感度"><output></output>';
  const slider=label.querySelector('input'),readout=label.querySelector('output');
  slider.value=Math.round(sensitivity*100);
  readout.textContent=slider.value+'%';
  slider.oninput=()=>{
    sensitivity=slider.value/100;
    readout.textContent=slider.value+'%';
    try{localStorage.setItem('sky.sensitivity',String(sensitivity))}catch{}
  };
  $('info').prepend(label);
}
function help(){

  show('FLIGHT MANUAL','操作方法',
    row('上昇・下降','W / S ・ ↑ / ↓')+row('左旋回・右旋回','A / D ・ ← / →')+
    row('向きの微調整','Q / E')+row('加速・減速','＞ / ＜ または Shift / Z')+
    row('マウス操縦切替','M')+row('ミサイル','Space / 左クリック')+
    row('機関銃','F / 右クリック')+row('フレア','C')+row('発艦・自動帰投・解除','L / ゲームパッド Y')+
    row('一時停止・再開','P / Esc')+(renderWorld?row('機体を眺める','V'):'')+row('再出撃','R')+
    '<p>「機銃迎撃」が出たら、機関銃を連射して敵ミサイルを撃ち落とせます。艦船も自動で迎撃します。海峡海戦では西岸が味方、東岸が敵です。自軍の空母を守り、敵の指揮巡洋艦2隻と空母を沈めてください。</p><p>空母のある作戦では「帰投」で着艦を支援します。甲板で自機の耐久と弾薬が回復します。「発艦」または加速で出撃。敵空母を沈めると増援が止まります。</p><p>上下操作を離すと機首の角度を保持します。水平に戻すには逆方向に操作し、角度を0°に合わせます。減速中は上下左右ともゆっくり動きます。白い円は射線、緑の円は機関銃の予測照準、緑枠はミサイルの追尾先です。赤い被ロック警報が出たら旋回してください。</p><p>ゲームパッドは左スティックで操縦、LTで減速、RTで加速、Aで機関銃、Bでミサイル、Xでフレア。</p><p>左パッドで操縦し、右の大きな弾丸で機関銃、右上でミサイル、右下でフレア。＜で減速、＞で加速。フレアは敵のロックを切り、誘導弾をそらします。再使用まで6秒です。加減速を離すと巡航に戻ります。レーダーの赤い三角が敵機、水色の三角が味方機です。三角の先が進行方向を示します。金色は主目標です。地面・海面・艦船や施設に接触すると墜落します。警報が出たら上昇してください。</p><p>ミサイルは前方1,500m以内で追尾し、3秒で1発補充。機関銃は射程930m。照準を合わせて短く連射すると過熱を防げます。</p>',
    [['戻る',pages.back]]);
  sensitivityControl();
}
function pause(){
  if(mode==='paused'||mode==='inspect'){transition('play');unlock();return}
  if(mode!=='play')return;
  transition('paused');
  show('PAUSED','一時停止',missions[selected][1],[['飛行を再開',pause],['再出撃',()=>start(selected,game?.command)],['音声を'+(muted?'オン':'オフ'),toggleAudio],...(renderWorld?[['機体を眺める　V',inspect]]:[]),['作戦選択へ',home]]);
  sensitivityControl();
}
function inspect(){
  if(!renderWorld||!game||!['play','paused'].includes(mode))return;
  if(mode==='play')pause();
  transition('inspect');
  game.orbit={yaw:game.player.yaw-.87,pitch:-.255,distance:30*game.plane.size};
}
const viewer=$('inspection');
let drag;
viewer.onpointerdown=e=>{
  if(e.target!==viewer)return;
  viewer.setPointerCapture(e.pointerId);drag={x:e.clientX,y:e.clientY};
};
viewer.onpointermove=e=>{
  if(!viewer.hasPointerCapture(e.pointerId)||!game?.orbit)return;
  game.orbit.yaw-=(e.clientX-drag.x)*.008;
  game.orbit.pitch=clamp(game.orbit.pitch+(e.clientY-drag.y)*.006,-.94,.49);
  drag={x:e.clientX,y:e.clientY};
};
function distanceBy(n){if(game?.orbit)game.orbit.distance=clamp(game.orbit.distance+n*game.plane.size,20*game.plane.size,62*game.plane.size)}
viewer.onwheel=e=>{e.preventDefault();distanceBy(Math.sign(e.deltaY)*2)};
$('closer').onclick=()=>distanceBy(-3);
$('farther').onclick=()=>distanceBy(3);
$('return-flight').onclick=pause;
function toggleAudio(){
  muted=!muted;unlock();
  engine.muted=muted;
  if(muted)combat?.stop();
  $('base-audio').querySelector('use').setAttribute('href',muted?'#mute':'#audio');
  $('sound').querySelector('use').setAttribute('href',muted?'#mute':'#audio');
  $('sound').setAttribute('aria-pressed',String(!muted));
  if(mode==='paused')$('actions').children[2].textContent='音声を'+(muted?'オン':'オフ');
  sound('confirm');
}
function report(){
  transition('result');
  const win=game.result==='win',next=win&&selected<missions.length-1;
  const payment=reward(game);
  if(win)sound(payment.includes('昇進')?'promote':'win');
  show(win?'MISSION COMPLETE':'MISSION FAILED',win?(selected===missions.length-1?'全作戦完了':'任務成功'):(game.reason||'機体喪失'),
    row('獲得報酬',payment)+row('作戦',missions[selected][0])+row('搭乗機',game.plane.name)+row('撃破数','自機 '+game.kills+'　味方 '+game.assists)+
    row('ミサイル迎撃',game.intercepts+' 発')+row('最大連撃',game.best)+row('作戦時間',game.time.toFixed(1)+' 秒'),
    [...(next?[['次の作戦へ',()=>start(selected+1)]]:[]),['再出撃',()=>start(selected,game?.command)],['作戦選択へ',home]]);
}
$('go').onclick=()=>start(selected);
$('sound').onclick=toggleAudio;
pages.init({...facilities,help,command:order,hangar:i=>openBay(aircraft[i]?i:0)});
$('pause').onclick=pause;
panel.oncancel=e=>{e.preventDefault();if(mode==='paused')pause();else home()};
window.addEventListener('keydown',e=>{
  const k=e.code;
  if((mode==='paused'||mode==='help')&&e.target.type==='range'&&!['KeyP','KeyR'].includes(k))return;
  if((mode==='play'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(k))||(e.repeat&&k==='Space'&&game))e.preventDefault();
  if(mode==='station'||mode==='hangar'){
    if(k==='Escape'&&!e.repeat){e.preventDefault();pages.back();return}
    if(mode==='station'||e.target.tagName==='SELECT')return;
    if(k==='ArrowLeft'||k==='ArrowRight'){
      e.preventDefault();browse(candidate+(k==='ArrowLeft'?-1:1));
      $('roster').children[candidate].focus();
    }
    return;
  }
  if(e.repeat)return;
  if(mode==='inspect'&&['KeyV','KeyP','Escape'].includes(k)){pause();return}
  if(k==='KeyV'){inspect();return}
  if((mode==='play'||mode==='paused')&&k==='KeyP'){pause();return}
  if(k==='KeyR'&&game){start(selected,game?.command);return}
  if(mode!=='play')return;
  if(k==='Escape'){pause();return}
  if(k==='KeyM'){mouse=!mouse;resetInput();return}
  if(k==='Space'||k==='KeyF')unlock();
  if(k==='Space')taps.add('fire');
  if(k==='KeyF')taps.add('gun');
  if(k==='KeyC')taps.add('flare');
  if(k==='KeyL')deckTap=true;
  keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){if(mode==='play')pause()}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend();mix()});
function fitViewport(){resize();if(!flight.hidden)measureHud();if(!menu.hidden)showAircraft()}
window.addEventListener('resize',fitViewport);
new ResizeObserver(()=>{
  if($('sky').clientWidth!==width||$('sky').clientHeight!==height)fitViewport();
}).observe($('sky'));
new ResizeObserver(()=>{if(!flight.hidden)measureHud()}).observe(flight);
window.addEventListener('pointermove',e=>{
  if(mode!=='play'||!mouse||e.pointerType!=='mouse'||e.target!==flight)return;
  steerX=clamp((e.clientX-width/2)/(width*.46),-1,1);
  steerY=clamp((height/2-e.clientY)/(height*.46),-1,1);
},true);
flight.oncontextmenu=e=>e.preventDefault();
function updateControls(input){
  const status={gun:input.gun,fire:input.fire,flare:input.flare,brake:input.thrust<0,boost:input.thrust>0};
  for(const id of buttons)$(id).classList.toggle('held',status[id]);
  const seconds=Math.ceil(game.flareCooldown);
  $('flare').classList.toggle('cooling',!!seconds);
  const wait=seconds?String(seconds):'';
  if($('flare-wait').textContent!==wait)$('flare-wait').textContent=wait;
  $('flare').style.setProperty('--level',(100-game.flareCooldown*100/rules.flareReload)+'%');
  $('fire').style.setProperty('--level',(game.player.ammo?100-clamp(game.next/rules.cooldown,0,1)*100:0)+'%');
  $('gun').style.setProperty('--level',(100-game.heat*100)+'%');
  $('gun').classList.toggle('hot',game.hot);
  const ammo=String(game.player.ammo);
  if($('remaining').textContent!==ammo)$('remaining').textContent=ammo;
}
const deckButton=$('deck-action');
deckButton.onclick=()=>{if(mode==='play'){deckTap=true;deckButton.blur()}};
function updateDeck(){
  const wasHidden=deckButton.hidden;
  deckButton.hidden=!game.carrier&&!game.returning;
  if(wasHidden!==deckButton.hidden)measureHud();
  if(deckButton.hidden)return;
  const depart=game.deck==='parked'||game.deck==='landed';
  deckButton.disabled=game.deck==='launch';
  deckButton.classList.toggle('depart',depart);
  const caption=depart?'発艦':game.deck==='launch'?'発艦中':game.deck?'帰投解除':'帰投';
  const text=caption+(touch||deckButton.disabled?'':'　L');
  if(deckButton.textContent!==text)deckButton.textContent=text;
}
function controls(){
  const pad=activePad();
  const axis=i=>pad?.axes[i]||0,button=i=>!!pad?.buttons[i]?.pressed||pad?.buttons[i]?.value>.5;
  const {held,stick}=pointers;
  const down=(...ids)=>Number(ids.some(k=>keys.has(k)));
  return {
    sensitivity,deck:deckTap||button(3)||!!down('KeyL'),
    x:clamp(axis(0)+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+(stick?.x??steerX),-1,1),
    y:clamp(-axis(1)+down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+(stick?.y??steerY),-1,1),
    fine:down('KeyE')-down('KeyQ'),
    thrust:(held('boost')||taps.has('boost')||button(7)?1:down('Period')||(!down('Comma')&&down('ShiftLeft','ShiftRight')))-
      (held('brake')||taps.has('brake')||button(6)?1:down('Comma','KeyZ','ControlLeft','ControlRight')),
    fire:!!(button(1)||down('Space')||held('fire',1)),
    gun:!!(button(0)||down('KeyF')||held('gun',2)),
    flare:!!(button(2)||down('KeyC')||held('flare'))
  };
}
const budget=new FrameBudget();
let before=performance.now(),lag=0,outro=0;
function animate(now){
  const dt=clamp((now-before)*.001,0,.1);
  before=now;
  if(!menu.hidden)showcase(now);
  else if(mode==='hangar')turntable(now);
  else if(mode==='inspect'){
    scene(game,camera(game));
  }else if(mode==='play'||mode==='outro'){
    const input=controls();
    if(mode==='play'){
      lag+=dt*(game.returning&&game.deck?3:1);
      while(lag>=1/120){
        // A tap shorter than one frame gets exactly one simulation tick.
        const tick=taps.size?{...input,gun:input.gun||taps.has('gun'),
          fire:input.fire||taps.has('fire'),flare:input.flare||taps.has('flare')}:input;
        if(game.result){lag=0;break}
        const deckBefore=game.deck;
        game.step(1/120,game.command?autoPilot(game):tick);
        if(deckBefore!=='landed'&&game.deck==='landed')sound('touchdown');
        pointers.consume();deckTap=false;
        lag-=1/120;
      }
      updateDeck();
      if(touch)updateControls(input);
      updateAudio();
      if(motor){
        motor.low.frequency.setTargetAtTime(120+game.player.speed*4,audio.currentTime,.13);
      }
      if(game.result)transition('outro');
    }else{
      outro+=dt;
      game.effects(dt*.6);
    }
    if(game.command&&mode==='play')chart(game);
    else{
      const cam=camera(game);
      scene(game,cam);
      instruments(game,cam,touch,mouse);
    }
    if(outro>.9)report();
    if(mode==='play')setQuality(config.quality===1?budget.sample(dt):min(1,config.quality));
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

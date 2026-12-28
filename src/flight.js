import {debrief,bindReport} from './report.js';
import {clock} from './progression.js';
import {paintFuel,fuel,maintenance,fastRepair,beginBattle,closeBattle} from './base.js';
import {chooseOption} from './landscapeUI.js';
import {gameX,gameY,gameRect} from './viewport.ts';
import './orientation.js';
import {deckControls,welcome} from './deck.js';
import {layout} from './options.js';
import {createStation} from './station.js';
import {config,plan,stock,allocate,capacity,loadout,owned,refresh,kit,equip,canCommand,reward,setupBase} from './base.js';
import {orders,autoPilot,chart} from './command.js';
import {CombatAudio} from './combatAudio.ts';
import {warmup,preparePreview} from './assets.ts';
import {activePad,bindPointers,buttons} from './input.ts';
import {min,max,PI,clamp} from './math.ts';
import {southern,missionAt,missions,aircraft,powerLevel,Sortie,rules} from './sortie.ts';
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
  if(combat){combat.weapons=config.weaponVol/100;combat.explosions=config.impactVol/100}
  if(!level)window.speechSynthesis?.cancel();
  if(baseNoise){
    const active=(!menu.hidden||mode==='hangar'||mode==='station')&&!document.hidden;
    const gain=active?config.ambient*.01:0;
    baseNoise.wind.gain.setTargetAtTime(gain*(config.site===0?.2:.075),audio.currentTime,.15);
    baseNoise.surf.gain.setTargetAtTime(config.site===0?gain*.14:0,audio.currentTime,.25);
    baseNoise.jet.gain.setTargetAtTime(.22*gain,audio.currentTime,.12);
  }
}
function transmit(text,urgent=false){
  if(!urgent&&game.time<(game.radioAt??0))return;
  game.radioAt=game.time+5;
  $('transmission')?.remove();
  const el=document.createElement('div');el.id='transmission';
  el.textContent='◉　'+text;document.body.append(el);
  setTimeout(()=>el.remove(),3100);
  radio();

  if(muted||!config.volume||!config.radioVol)return;
  const synth=window.speechSynthesis;
  const voice=synth?.getVoices().find(v=>v.localService&&v.lang.startsWith('ja'));
  if(!voice)return;
  if(urgent)synth.cancel();
  const msg=new SpeechSynthesisUtterance(text);
  msg.voice=voice;msg.lang='ja-JP';msg.volume=config.volume*config.radioVol/12500;msg.rate=1.12;
  synth.speak(msg);
}
function radio(level=1){
  level*=config.radioVol/100;if(!level)return;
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
  engine.volume=(prop ? .39 : .52+speed*.28)*config.volume*config.engineVol/10000;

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
    const surf=audio.createGain(),wash=audio.createBiquadFilter(),tide=audio.createGain();
    wash.type='bandpass';wash.frequency.value=510;wash.Q.value=.58;
    wind.connect(wash);wash.connect(tide);tide.gain.value=.14;
    wave.connect(tide.gain);tide.connect(surf);surf.gain.value=0;surf.connect(volume);
    baseNoise={wind:breeze,jet,buffer,surf};
    window.speechSynthesis?.getVoices();
  }
  if(audio.state!=='running')audio.resume().catch(()=>{});
  mix();
}
function sound(id,combo=1,source){
  if(!audio||muted)return;
  combat.cue(id,source,game?.player);
  if(config.vibration&&(id==='damage'||id==='missileHit'))navigator.vibrate?.(id==='damage'?65:[90,34,55]);
  const t=audio.currentTime;
  function note(from,to,duration,amount,type='sine',delay=0){
    amount*=(['open','back','switch','confirm','tool','order','air','sea','land'].includes(id)?config.uiVol:id==='damage'||id==='missileHit'||id==='kill'?config.impactVol:100)/100;
    if(!amount)return;
    const osc=audio.createOscillator(),env=audio.createGain();
    osc.type=type;
    osc.frequency.setValueAtTime(from,t+delay);
    osc.frequency.exponentialRampToValueAtTime(to,t+delay+duration);
    env.gain.setValueAtTime(amount,t+delay);
    env.gain.exponentialRampToValueAtTime(.0001,t+delay+duration);
    osc.connect(env);env.connect(volume);osc.start(t+delay);osc.stop(t+delay+duration);
  }
  if(['air','sea','land'].includes(id)){
    const hz={air:940,sea:480,land:280}[id];
    note(hz,hz*.8,.15,.18,'triangle');
    note(hz*1.45,hz*1.7,.36,.16,'sine',.12);
  }
  if(id==='incoming'){
    const hz=1080+combo*390;
    note(hz,hz,.102,.38,'sine');
    note(hz*2,hz*2,.075,.079,'sine');
  }
  if(id==='missileHit'){
    note(122,31,.69,.74,'triangle');
    note(2680,2170,.64,.054,'sine',.065);
  }
  if(id==='lock')note(960,1380,.16,.19);
  if(id==='tool')note(2130,1430,.092,.045*config.ambient/100);
  if(id==='touchdown'){note(160,38,.48,.34,'triangle');note(980,130,.38,.105)}
  if(id==='promote'){note(650,1120,.32,.14);note(1550,1900,.36,.07,'sine',.12)}
  if(id==='open')note(430,730,.095,.15);
  if(id==='back')note(570,285,.085,.13);
  if(id==='switch'){note(920,680,.046,.115);note(2650,1880,.035,.04,'triangle')}
  if(id==='order'){note(165,75,.15,.24,'triangle');note(1380,960,.14,.1,'sine',.07)}
  if(id==='confirm'){
    note(460,515,.075,.15);
    note(765,790,.125,.12,'sine',.06);
  }
  if(id==='launch'){
    note(2630,1770,.135,.08,'triangle');note(1290,1250,.19,.09,'sine',.035);
    note(155,53,.32,.27,'triangle');
    note(260,880,.38,.085,'sine',.035);
  }
  if(id==='alert'){note(850,750,.21,.2,'square');note(850,750,.21,.2,'square',.24)}
  if(id==='hit')note(150,44,.18,.37,'triangle');
  if(id==='damage'||id==='kill'){
    if(id==='kill')note(min(1600,420*1.2**combo),880,.36,.25,'sine',.11);
  }
  if(id==='objective'){
    // A bright double confirmation after the destruction transient.
    note(740,990,.19,.25,'sine',.24);
    note(1320,1320,.64,.26,'sine',.43);
    note(2640,2640,.29,.055,'sine',.43);
  }
  if(id==='win')[440,554,660,880].forEach((hz,i)=>note(hz,hz,.7,.3,'triangle',i*.13));
}
function uiCue(id){
  if(config.vibration&&['order','confirm','air','sea','land'].includes(id))navigator.vibrate?.(24);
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
  $('stage-code').textContent='PRACTICE  /  0'+(i+1);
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
  if(next!=='play'){
    $('transmission')?.remove();
    window.speechSynthesis?.cancel();
  }
  if(next!=='play'&&next!=='outro')$('mission-banner')?.remove();
  $('flight-notice')?.remove();
  if(next!=='result')panel.classList.remove('debrief','promoted');
  panel.close();
  $('station').hidden=next!=='station'&&next!=='hangar';
  if(next!=='station')panel.append($('info'),$('actions'));
  if(next==='menu'||next==='play')pages.leave();
  bay.hidden=next!=='hangar';
  menu.hidden=next!=='menu';
  mix();
  flight.hidden=next!=='play';
  if(!flight.hidden){layout(config);pointers.remeasure();measureHud()}
  $('trial-end').hidden=!game?.trial;
  $('station').inert=$('station').hidden;
  document.body.dataset.mode=next;
  $('operations').hidden=next!=='play'||!game?.command;
  flight.classList.toggle('commanding',!!game?.command);
  $('inspection').hidden=next!=='inspect';
  if(game&&next!=='inspect')game.orbit=null;
  if(next==='play'&&!muted){engine.volume=.52*config.volume*config.engineVol/10000;playClip(engine)}
  else engine.pause();
  if(['paused','menu','inspect'].includes(next))combat?.stop();
  if(motor)motor.gain.gain.setTargetAtTime(next==='play'?.145:0,audio.currentTime,.05);
}
let trialOrigin=null;
function trial(plane,mod){
  trialOrigin=mode==='hangar'?'hangar':'product';
  start(0,false,{plane,mod});
}
function endTrial(){
  const index=aircraft.indexOf(game.base),preview=game.decoration;
  game=null;setQuality(1);
  pages.visit(trialOrigin,index);
  if(trialOrigin==='hangar'){fillMod(preview);}
}
$('trial-end').onclick=endTrial;
function flightNotice(message){
  $('flight-notice')?.remove();
  const el=document.createElement('div');
  el.id='flight-notice';el.textContent=message;el.setAttribute('role','status');
  (panel.open?panel:document.body).append(el);
  setTimeout(()=>el.remove(),3200);
}
function missionBanner(win){
  $('mission-banner')?.remove();
  const banner=document.createElement('div');banner.id='mission-banner';
  banner.className=win?'returned':'achieved';
  banner.innerHTML='<small>'+(win?'MISSION COMPLETE':'OBJECTIVE COMPLETE')+'</small><b>'+
    (win?'帰還成功':'任務目標達成')+'</b><span>'+(win?missionAt(game.level)[0]:game.carrier?'味方空母に着艦せよ':'黄色の帰還点へ向かえ')+'</span>';
  document.body.append(banner);
  if(!win)setTimeout(()=>banner.remove(),3600);
}
function start(i,command=false,demo=null){
  if(mode==='outro')return;
  if(!demo){
    const f=fuel(),repair=maintenance(chosen.id);
    if(repair.wait)return flightNotice('定期整備中　残り '+clock(repair.wait)+'　他の機体を選択してください');
    if(i===southern.level&&!f.free&&!f.value)return flightNotice('燃料不足　次の回復まで '+clock(f.wait));
  }
  unlock();
  const live=i===southern.level;
  if(live){if(renderWorld)warmup(i,chosen)}
  else if(!demo)select(i);
  combat?.stop();
  const base=demo?.plane||chosen;
  game=new Sortie(i,sound,base);game.base=base;game.trial=!!demo;
  if(!equip(game,demo?.mod,live)){returnToStaff();return}
  if(!demo)beginBattle(game);
  if(demo){game.allies.forEach(o=>o.hp=0);game.player.y=340;game.player.ammo=game.capacity}
  $('operations').classList.remove('watching');
  $('chart').onclick=e=>{
    const rect=gameRect($('chart')),scale=Math.min((rect.width-42)/4200,(rect.height-65)/4950);
    const x=(gameX(e)-rect.left-rect.width/2)/scale,z=1570-(gameY(e)-rect.top-rect.height/2)/scale;
    let obj=null,nearest=16;
    for(const o of game.entities){
      if(!o.hp||o.type==='jet')continue;
      const distance=Math.hypot(o.x-x,o.z-z)*scale;
      if(distance<nearest){nearest=distance;obj=o}
    }
    game.route=obj?[]:[{x,y:350,z}];game.priority=game.focus=obj||null;
    game.extendUntil=0;
  };
  $('watch').onclick=()=>{
    const jets=game.allies.filter(o=>o.hp&&o.type==='jet');
    game.spectator=jets[jets.indexOf(game.spectator)+1];
    $('operations').classList.toggle('watching',!!game.spectator);
    $('watch').textContent=game.spectator?'次の視点':'僚機視点';
  };
  $('watch').textContent='僚機視点';$('chart').style.visibility='';
  flight.classList.remove('departing');
  void flight.offsetHeight;
  flight.classList.add('departing');
  game.command=command&&canCommand(i);
  if(game.command){
    Object.assign(game,plan);
    orders(game);
  }
  lag=0;budget.reset();outro=0;setQuality(1);
  transition('play');
  updateDeck();
  sound('launch');
  if(!demo)transmit(live?'こちら858航空隊、南部海岸に到達。':game.deck==='parked'?'発艦を許可する。':'作戦開始。',true);
  setTimeout(()=>flight.classList.remove('departing'),750);
  if(game.target)sound('lock');
}
function returnToStaff(){
  closeBattle(game);
  game=null;setQuality(1);pages.visit('staff');
}
function home(confirmed=false){
  closeBattle(game);
  uiCue(confirmed===true?'confirm':'back');
  shoppingDraft=null;
  transition('menu');game=null;changeTime=performance.now();welcome();showAircraft();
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
let shoppingDraft=null;
let spin=-2.42,tilt=.51,grab=null,zoom=1;
function modifications(){
  return {...loadout(aircraft[candidate].id),paint:+$('paint').value};
}
function fillMod(m){
  $('paint').value=m.paint;
  renderAmmo();
}
const armament=[['ammo','ミサイル','missiles',1],['bullets','機関銃弾','bullets',20]];
function renderAmmo(){
  const id=aircraft[candidate].id,m=loadout(id);
  for(const [key,,pool,step] of armament){
    const value=m[key],limit=capacity[id][key],max=Math.min(limit,value+stock[pool]);
    $('stock-'+pool).textContent=stock[pool].toLocaleString('ja-JP')+'発';
    $(key+'-limit').textContent='最大 '+limit.toLocaleString('ja-JP')+'発';
    const slider=$(key);
    slider.setAttribute('aria-valuemax',max);
    slider.setAttribute('aria-valuenow',value);
    slider.setAttribute('aria-valuetext',value+'発');
    const [prev,next]=slider.parentNode.querySelectorAll('button');
    prev.disabled=!value;next.disabled=value===max;
    slider.children[0].textContent=value?Math.max(0,value-step):'';
    slider.children[1].textContent=value;
    slider.children[2].textContent=value<max?Math.min(max,value+step):'';
  }
}
for(const [key,title,pool,step] of armament){
  const row=$(key+'-row');
  row.innerHTML='<div class="ammo-caption">'+title+'<small id="'+key+'-limit"></small></div>'+
    '<div class="carousel"><button aria-label="'+title+'を減らす">−</button><div id="'+key+'" tabindex="0" role="slider" aria-orientation="vertical" aria-label="'+title+'" aria-valuemin="0"><small></small><b></b><small></small></div><button aria-label="'+title+'を増やす">＋</button></div>';
  const slider=$(key);
  const change=steps=>{
    const id=aircraft[candidate].id,now=loadout(id)[key];
    const next=clamp(now+step*steps,0,Math.min(capacity[id][key],now+stock[pool]));
    if(next===now||!allocate(id,key,next))return;
    renderAmmo();uiCue('switch');
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
      slider.children[1].animate([{transform:'translateY('+(steps>0?12:-12)+'px)'},{transform:'none'}],{duration:125});
  };
  const [left,right]=row.querySelectorAll('button');
  left.onclick=()=>change(-1);right.onclick=()=>change(1);
  let origin,dragged;
  slider.onpointerdown=e=>{
    origin=gameY(e);dragged=false;
    try{slider.setPointerCapture(e.pointerId)}catch{}
  };
  slider.onclick=()=>{
    if(dragged)return;
    const now=Number(slider.getAttribute('aria-valuenow')),max=Number(slider.getAttribute('aria-valuemax'));
    const values=Array.from({length:Math.floor(max/step)+1},(_,i)=>i*step);
    for(const n of [now,max])if(!values.includes(n))values.push(n);
    values.sort((a,b)=>a-b);
    chooseOption(title+'の搭載数',values.map(n=>({label:n+' 発'})),values.indexOf(now),i=>change((values[i]-now)/step));
  };
  slider.onpointermove=e=>{
    if(!slider.hasPointerCapture(e.pointerId))return;
    const steps=Math.trunc((origin-gameY(e))/22);
    if(steps){dragged=true;change(steps);origin-=22*steps}
  };
  slider.onkeydown=e=>{
    const steps={ArrowUp:1,ArrowDown:-1,ArrowLeft:-1,ArrowRight:1,Home:-Infinity,End:Infinity}[e.key];
    if(steps){e.stopPropagation();e.preventDefault();change(steps)}
  };
}
function updateChoice(){
  $('current-plane').textContent=chosen.name;
  $('open-hangar').querySelector('path').setAttribute('d',chosen.shape);
}
// Compare maximum ground damage for a complete load, including weapon bonuses.
function attack(p){
  const limit=capacity[p.id];
  return limit.ammo*rules.damage*(p.id==='b2'?2:1)+limit.bullets*rules.gunDamage*(p.id==='zero'?2:1);
}
function showPerformance(plane){
  const metrics=[['耐久',p=>p.hp],['速度',p=>Math.round(p.fast*3.6)],['攻撃力',attack]];
  $('performance-bars').innerHTML=metrics.map(([label,read])=>{
    const value=read(plane),limit=Math.max(...aircraft.map(read));
    return '<label>'+label+'<meter min="0" max="'+limit+'" value="'+value+'"></meter><b>'+value+'</b></label>';
  }).join('');
}
$('fast-repair').onclick=()=>{
  const plane=aircraft[candidate];
  if(fastRepair(plane.id,true)){uiCue('tool');updateService(plane);updateLoadout()}
};
function updateService(plane){
  const state=maintenance(plane.id);
  const title=state.wait?'整備中 '+clock(state.wait):owned(plane.id)?'保有機　整備まで '+(5-state.uses)+'戦':'練習専用';
  const key=plane.id+title;
  if($('air-title').dataset.state!==key){
    $('air-title').dataset.state=key;
    $('air-title').textContent=title;
    if(owned(plane.id))$('air-title').insertAdjacentHTML('beforeend','<span class="usage">'+Array.from({length:5},(_,i)=>'<i class="'+(!state.wait&&i<5-state.uses?'ready':'')+'"></i>').join('')+'</span>');
  }
  $('fast-repair').hidden=!state.wait;
  $('fast-repair').disabled=!fastRepair(plane.id);
}
function browse(i){
  candidate=(i+aircraft.length)%aircraft.length;
  const plane=aircraft[candidate];
  $('air-data').scrollTop=0;fillMod(loadout(plane.id));
  $('air-name').textContent=plane.name;showPerformance(plane);
  updateService(plane);
  [...$('roster').children].forEach((button,j)=>button.setAttribute('aria-pressed',j===candidate));
  spin=plane.id==='b2'?-2.91:-2.32;tilt=plane.id==='b2'?.72:.45;zoom=plane.id==='b2'?1.37:1.12;

  uiCue('switch');
}
aircraft.forEach((plane,i)=>{
  const button=document.createElement('button');
  button.innerHTML='<svg aria-hidden="true" viewBox="-50 -50 100 100"><path d="'+plane.shape+'"/></svg>'+plane.name+'<small>'+capacity[plane.id].ammo+' / '+capacity[plane.id].bullets+'</small>';
  if(renderWorld){
    button.onpointerenter=button.onfocus=()=>preparePreview(plane.id);
  }
  button.onclick=()=>browse(i);
  $('roster').append(button);
});

function openBay(i){
  browse(i);
  if(shoppingDraft?.index===i)fillMod(shoppingDraft.mod);
  shoppingDraft=null;
  $('roster').children[candidate].focus();
}
function order(i){
  select(i);
  show('COMMAND','指揮監督　'+missions[i][0],'<p>戦闘中は自動操縦。「自機を操縦」でいつでも操縦を引き継げます。帰還は手動です。</p><div id="plan"></div>',
    [['指揮を開始',()=>start(i,true)],['戻る',pages.back]]);
  orders(plan,$('plan'));$('plan').onchange=refresh;
}
let previous=-1000,ready=null;
$('base-nav').append($('open-hangar'));
function localStorageSafe(){try{return !localStorage.getItem('sky.read')}catch{return false}}
$('notice').addEventListener('click',()=>{try{localStorage.setItem('sky.read','1')}catch{}$('notice').classList.remove('unread')});
function updateLoadout(){
  const p=chosen;
  const repair=maintenance(p.id);
  $('loadout').innerHTML='<strong>'+p.name+'</strong><small>'+(repair.wait?'整備中 '+clock(repair.wait):['FALCON','LIGHTNING II','SPIRIT','ZERO','SHADOW'][aircraft.indexOf(p)])+'</small>';
  $('notice').classList.toggle('unread',localStorageSafe());
  $('objective').textContent=missions[selected][1]+'　→ '+([3,5,6].includes(selected)?'母艦':'帰還点');
}
function apply(){
  document.documentElement.style.setProperty('--manual-top',config.inset+'px');
  $('pilot').textContent=config.pilot||'第07飛行隊';
  flight.classList.toggle('lefty',!!config.layout);
  mix();previous=-1000;
}
const pages=createStation({transition,mode:()=>mode,home,uiCue,selected:()=>selected,mission:missions,plane:()=>chosen,planeIndex:()=>aircraft.indexOf(chosen),toggleAudio});
const facilities=setupBase({cue:uiCue,show,home,select,current:()=>selected,plane:()=>chosen,visit:pages.visit,orders,sensitivityControl,apply,start,trial});
function showAircraft(){
  const plane=chosen;ready=null;
  Promise.resolve(renderWorld&&warmup(0,plane)).then(()=>{
    if(menu.hidden||plane!==chosen)return;
    ctx.clearRect(0,0,width,height);skyCtx.clearRect(0,0,width,height);
    ready=plane;previous=-1000;updateLoadout();
  });
}
function showcase(now){
  if(ready!==chosen||document.hidden||now-previous<(deck.active?16:config.quality===.65?80:32))return;
  previous=now;
  const hour=new Date().getHours();
  const time=config.time||(hour<5||hour>=19?4:hour<9?1:hour<16?2:3);
  const light=[1.15,1.12,1.24,1.06,.86][time];
  const sky=$('horizon');
  if(sky.dataset.time!==String(time)||sky.dataset.site!==String(config.site)){
    $('weather').dataset.site=config.site;
    $('weather').style.setProperty('--light',light);
    sky.dataset.site=config.site;
    sky.dataset.time=time;
    sky.style.setProperty('--light',config.site===3?light*.84:light);
    sky.style.setProperty('--sky','url(art/'+['deck.jpg','harbor-sky.png','workshop.jpg','headquarters.png'][config.site]+')');
  }
  const area=new DOMRect(menu.offsetLeft+menu.clientWidth*.08,menu.offsetTop+menu.clientHeight*(config.site===3?.106:.086),menu.clientWidth*.84,menu.clientHeight*.77);
  setQuality(config.quality===.65?.65:1);
  const moving=!matchMedia('(prefers-reduced-motion:reduce)').matches;
  const ease=moving?Math.min(1,(now-changeTime)/760):1;
  const bomber=chosen.id==='b2';
  const idle=moving&&!deck.active?Math.max(0,now-deck.last-1600):0;
  const yaw=deck.heading-(bomber?.44:0)+Math.sin(idle*.00028)*.075+.36*(1-ease)**2;
  const zoom=(bomber?1.56:1.43)*deck.zoom*(1-.12*(1-ease)**2);
  const active=renderWorld?.preview(chosen,yaw,(bomber?.28:.123)+.009*Math.sin(idle*.00036),now*.001,area,loadout(chosen.id).paint,config.site,light,loadout(chosen.id),zoom*(menu.classList.contains('viewing')?1:1.075));
  menu.classList.toggle('showcase',!!active);
  if(audio&&now>toolTime&&config.ambient){
    toolTime=now+8200+Math.random()*8000;
    if(config.site===2)sound('tool');else if(!panel.open&&Math.random()<.4)radio(config.ambient/100);
  }
}
let changeTime=performance.now();
function cycle(step){
  chosen=aircraft[(aircraft.indexOf(chosen)+step+aircraft.length)%aircraft.length];
  deck.zoom=1;changeTime=performance.now();updateChoice();updateLoadout();showAircraft();uiCue('switch');
  try{localStorage.setItem('sky.plane',chosen.id)}catch{}
}
$('prev-plane').onclick=()=>cycle(-1);$('next-plane').onclick=()=>cycle(1);
const deck=deckControls(cycle,uiCue,unlock);

apply();updateChoice();select(0);showAircraft();

$('test-flight').onclick=()=>trial(aircraft[candidate],modifications());
$('paint').onchange=()=>uiCue('switch');
$('resupply').onclick=()=>{
  shoppingDraft={index:candidate,mod:modifications()};
  pages.visit('gear',candidate);
};
$('choose').onclick=()=>{
  chosen=aircraft[candidate];
  const {paint}=modifications();
  kit(chosen.id).paint=paint;
  refresh();
  updateChoice();updateLoadout();
  try{localStorage.setItem('sky.plane',chosen.id)}catch{}
  home(true);$('go').focus();
};
const fingers=new Map();
let pinch=0;
table.onwheel=e=>{e.preventDefault();zoom=clamp(zoom-e.deltaY*.001,.65,1.7)};
table.onpointerdown=e=>{
  fingers.set(e.pointerId,e);
  table.setPointerCapture(e.pointerId);
  grab={x:gameX(e),y:gameY(e)};
};
table.onpointermove=e=>{
  if(!grab||!table.hasPointerCapture(e.pointerId))return;
  fingers.set(e.pointerId,e);
  if(fingers.size>1){
    const [a,b]=fingers.values(),d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
    if(pinch)zoom=clamp(zoom*d/pinch,.65,1.7);pinch=d;return;
  }
  spin-=(gameX(e)-grab.x)*.011;
  tilt=clamp(tilt+(gameY(e)-grab.y)*.007,-1.2,1.52);
  grab={x:gameX(e),y:gameY(e)};
};
table.onlostpointercapture=e=>{fingers.delete(e.pointerId);grab=null;pinch=0};
let floorKey,lastFloor=-Infinity;
function turntable(now){
  const area=gameRect(table);

  const x=area.left+area.width/2,y=area.top+area.height/2;
  const plane=aircraft[candidate],r=min(area.width,area.height);
  ctx.clearRect(0,0,width,height);
  const m=modifications();
  const key=[candidate,spin,tilt,zoom,m.paint,m.ammo,area.width,area.height,skyCtx.canvas.width].join('/');
  const update=key!==floorKey||now-lastFloor>350;
  if(update){
    lastFloor=now;floorKey=key;
    skyCtx.clearRect(0,0,width,height);
    const floorY=y+r*.205;
    skyCtx.save();skyCtx.translate(x,floorY);skyCtx.scale(1,.19);
    const shade=skyCtx.createRadialGradient(0,0,0,0,0,r*zoom*.55);
    shade.addColorStop(0,'#10253859');shade.addColorStop(1,'#10253800');
    skyCtx.fillStyle=shade;skyCtx.fillRect(-r,-r,r*2,r*2);skyCtx.restore();
  }
  const active=renderWorld?.preview(plane,spin,tilt,now*.001,area,m.paint,-1,1,m,zoom,update?skyCtx:undefined);
  if(!active)floorKey=null;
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
    '<p>ホームではドラッグで回転、素早い横スワイプで機体変更、ピンチまたはホイールで拡大縮小。四隅の枠アイコンまたは V キーで機体鑑賞に切り替えます。</p>'+
    row('上昇・下降','W / S ・ ↑ / ↓')+row('左旋回・右旋回','A / D ・ ← / →')+
    row('向きの微調整','Q / E')+row('加速・減速','＞ / ＜ または Shift / Z')+
    row('マウス操縦切替','M')+row('ミサイル','Space / 左クリック')+
    row('機関銃','F / 右クリック')+row('フレア','C')+row('発艦・自動帰投・解除','L / ゲームパッド Y')+
    row('一時停止・再開','P / Esc')+(renderWorld?row('機体を眺める','V'):'')+row('再出撃','R')+
    '<p>「機銃迎撃」が出たら、機関銃を連射して敵ミサイルを撃ち落とせます。艦船も自動で迎撃します。海峡海戦では西岸が味方、東岸が敵です。自軍の空母を守り、敵の指揮巡洋艦2隻と空母を沈めてください。</p><p>目標達成後も戦闘が続きます。黄色い四角が帰還先です。空母は艦尾から速度414km/h以下・高度24〜30mで手動着艦。空母がない作戦は帰還点の半径180m以内で終了します。達成前は「帰投」で補給のための着艦を支援します。甲板で自機の耐久と弾薬が回復します。「発艦」または加速で出撃。敵空母を沈めると増援が止まります。</p><p>上下操作を離すと機首の角度を保持します。水平に戻すには逆方向に操作し、角度を0°に合わせます。減速中は上下左右ともゆっくり動きます。白い円は射線、緑の円は機関銃の予測照準、緑枠はミサイルの追尾先です。赤い被ロック警報が出たら旋回してください。</p><p>ゲームパッドは左スティックで操縦、LTで減速、RTで加速、Aで機関銃、Bでミサイル、Xでフレア。</p><p>左パッドで操縦し、右の大きな弾丸で機関銃、右上でミサイル、右下でフレア。＜で減速、＞で加速。フレアは敵のロックを切り、誘導弾をそらします。再使用まで6秒です。加減速を離すと巡航に戻ります。レーダーの赤い三角が敵機、水色の三角が味方機です。三角の先が進行方向を示します。金色は主目標です。地面・海面・艦船や施設に接触すると墜落します。警報が出たら上昇してください。</p><p>ミサイルは前方1,500m以内で追尾し、3秒で1発補充。機関銃は射程930m。照準を合わせて短く連射すると過熱を防げます。</p>',
    [['戻る',pages.back]]);
  sensitivityControl();
}
function resumeCommand(){
  if(mode!=='paused'||game.trial||!canCommand(game.level))return;
  game.command=true;
  game.priority=null;game.extendUntil=0;
  $('watch').textContent='僚機視点';
  orders(game);
  pause();
}
function pause(){
  if(mode==='paused'||mode==='inspect'){transition('play');unlock();return}
  if(mode!=='play')return;
  transition('paused');
  if(game.trial){panel.classList.remove('promoted');show('TEST FLIGHT','試験飛行',game.plane.name+'　戦績には記録されません',[['飛行を再開',pause],['試験終了',endTrial]]);return}
  panel.classList.remove('promoted');
  show('PAUSED','一時停止',missionAt(game.level)[1]+(game.limited?'<p>出撃中　858航空隊 '+game.allies.filter(o=>o.hp&&o.unitId===southern.wing).length+'機　第四区艦隊 '+game.allies.filter(o=>o.hp&&o.unitId===southern.fleet).length+'隻</p>':''),[['飛行を再開',pause],game.level===southern.level?['参謀本部へ',returnToStaff]:['再出撃',()=>start(selected,game?.command)],...(!game.command&&canCommand(game.level)?[['指揮監督へ',resumeCommand]]:[]),['音声を'+(muted?'オン':'オフ'),toggleAudio],...(renderWorld?[['機体を眺める　V',inspect]]:[]),['ホームへ',home]]);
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
  viewer.setPointerCapture(e.pointerId);drag={x:gameX(e),y:gameY(e)};
};
viewer.onpointermove=e=>{
  if(!viewer.hasPointerCapture(e.pointerId)||!game?.orbit)return;
  game.orbit.yaw-=(gameX(e)-drag.x)*.008;
  game.orbit.pitch=clamp(game.orbit.pitch+(gameY(e)-drag.y)*.006,-.94,.49);
  drag={x:gameX(e),y:gameY(e)};
};
function distanceBy(n){if(game?.orbit)game.orbit.distance=clamp(game.orbit.distance+n*game.plane.size,20*game.plane.size,62*game.plane.size)}
viewer.onwheel=e=>{e.preventDefault();distanceBy(Math.sign(e.deltaY)*2)};
$('closer').onclick=()=>distanceBy(-3);
$('farther').onclick=()=>distanceBy(3);
$('return-flight').onclick=pause;
function toggleAudio(){
  muted=!muted;unlock();
  engine.muted=muted;
  if(muted){combat?.stop();window.speechSynthesis?.cancel()}
  $('base-audio').querySelector('use').setAttribute('href',muted?'#mute':'#audio');
  $('sound').querySelector('use').setAttribute('href',muted?'#mute':'#audio');
  $('sound').setAttribute('aria-pressed',String(!muted));
  if(mode==='paused')$('actions').children[2].textContent='音声を'+(muted?'オン':'オフ');
  sound('confirm');
}
let replayAt=0,returnStart=0;
function reportView(now){
  const screen=$('return-view');
  if(!screen||!screen.offsetWidth||now<replayAt||!game?.orbit)return;
  replayAt=now+65;
  const t=(now-returnStart)/1000;
  const reduced=matchMedia('(prefers-reduced-motion:reduce)').matches;
  game.orbit.yaw=game.player.yaw-.86-(reduced?0:t*.16);
  game.orbit.pitch=-.33+(reduced?0:.075*Math.sin(t*.67));
  game.orbit.distance=(35+(reduced?0:15*Math.exp(-t*1.55)))*game.plane.size;
  scene(game,camera(game));
  const c=screen.getContext('2d');
  c.clearRect(0,0,400,240);
  for(const id of ['horizon','world','sky']){
    const source=$(id),w=Math.min(source.width,source.height*5/3),h=w*.6;
    c.drawImage(source,(source.width-w)/2,(source.height-h)/2,w,h,0,0,400,240);
  }
}
function report(){
  transition('result');
  returnStart=performance.now();
  const win=game.result==='win',next=win&&game.level!==southern.level&&selected<missions.length-1;
  if(game.trial){show('TEST FLIGHT','試験終了','戦績・予算への影響はありません',[['戻る',endTrial]]);return}
  if(win)game.orbit={yaw:game.player.yaw-.86,pitch:-.33,distance:36*game.plane.size};
  const payment=game.payment;
  panel.classList.add('debrief');
  try{localStorage.removeItem('sky.read')}catch{}
  panel.classList.toggle('promoted',payment.includes('昇進'));
  if(win)sound(payment.includes('昇進')?'promote':'win');
  show(win?'MISSION COMPLETE':'MISSION FAILED',win?(game.level===southern.level?'南部海岸を確保':selected===missions.length-1?'全作戦完了':'任務成功'):(game.reason||'機体喪失'),
    debrief(game),
    [...(next?[['次の練習へ',()=>start(selected+1)]]:[]),game.level===southern.level?['参謀本部へ',returnToStaff]:['再出撃',()=>start(selected,game?.command)],['ホームへ',home]]);
  bindReport(uiCue);
}
$('go').onclick=()=>start(selected);
$('sound').onclick=toggleAudio;
pages.init({...facilities,help,command:order,hangar:i=>openBay(aircraft[i]?i:0)});
$('pause').onclick=pause;
panel.oncancel=e=>{e.preventDefault();if(mode==='paused')pause();else home()};
window.addEventListener('keydown',e=>{
  if($('option-picker').open)return;
  const k=e.code;
  if((mode==='paused'||mode==='help')&&e.target.type==='range'&&!['KeyP','KeyR'].includes(k))return;
  if((mode==='play'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(k))||(e.repeat&&k==='Space'&&game))e.preventDefault();
  if(mode==='station'||mode==='hangar'){
    if(k!=='Escape'&&e.target.matches('input,select'))return;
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
  if(k==='KeyV'&&mode!=='menu'){inspect();return}
  if((mode==='play'||mode==='paused')&&k==='KeyP'){pause();return}
  if(k==='KeyR'&&game&&!game.trial&&game.level!==southern.level&&mode!=='outro'){start(selected,game?.command);return}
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
function fitViewport(){
  const changed=$('sky').clientWidth!==width||$('sky').clientHeight!==height;
  if(changed)resize();
  if(!flight.hidden){layout(config);pointers.remeasure();measureHud()}
  if(!menu.hidden){previous=-1000;showcase(performance.now())}
  if(changed&&game&&(mode==='paused'||mode==='result'))scene(game,camera(game));
}
window.addEventListener('resize',fitViewport);
new ResizeObserver(()=>{
  if($('sky').clientWidth!==width||$('sky').clientHeight!==height)fitViewport();
}).observe($('sky'));
new ResizeObserver(()=>{if(!flight.hidden){layout(config);pointers.remeasure();measureHud()}}).observe(flight);
window.addEventListener('pointermove',e=>{
  if(mode!=='play'||!mouse||e.pointerType!=='mouse'||e.target!==flight)return;
  steerX=clamp((gameX(e)-width/2)/(width*.46),-1,1);
  steerY=clamp((height/2-gameY(e))/(height*.46),-1,1);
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
$('take-control').onclick=()=>{
  if(mode!=='play'||!game.command)return;
  game.command=false;
  game.spectator=null;
  game.route.length=0;game.waypoint=null;game.focus=null;
  $('operations').classList.remove('watching');
  $('chart').style.visibility='';
  transition('play');
};
deckButton.onclick=()=>{if(mode==='play'){deckTap=true;deckButton.blur()}};
function updateDeck(){
  const wasHidden=deckButton.hidden;
  $('take-control').hidden=!game.command;
  deckButton.hidden=!game.carrier||game.objectivesMet;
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
    sensitivity,deadzone:config.dead/100,deck:deckTap||button(3)||!!down('KeyL'),
    x:clamp(config.axisX/100*(axis(0)+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+(stick?.x??steerX)),-1,1),
    y:clamp(config.axisY/100*(config.invert?-1:1)*(-axis(1)+down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+(stick?.y??steerY)),-1,1),
    fine:down('KeyE')-down('KeyQ'),
    thrust:(held('boost')||taps.has('boost')||button(7)?1:down('Period')||(!down('Comma')&&down('ShiftLeft','ShiftRight')))-
      (held('brake')||taps.has('brake')||button(6)?1:down('Comma','KeyZ','ControlLeft','ControlRight')),
    fire:!!(button(config.swap?0:1)||down('Space')||held('fire',1)),
    gun:!!(button(config.swap?1:0)||down('KeyF')||held('gun',2)),
    flare:!!(button(2)||down('KeyC')||held('flare'))
  };
}
const budget=new FrameBudget();
setInterval(()=>{
  if(mode==='menu'){
    paintFuel();
    if(maintenance(chosen.id).wait||$('loadout').textContent.includes('整備中'))updateLoadout();
  }
  if(mode==='hangar')updateService(aircraft[candidate]);
  if(mode==='station'&&$('service-clock')){
    const {wait}=maintenance(chosen.id);
    if(wait)$('service-clock').textContent=clock(wait);
    else facilities.staff();
  }
},1000);
let before=performance.now(),lag=0,outro=0;
function animate(now){
  if((mode==='play'||mode==='outro')&&now-before<1000/config.fps-1){requestAnimationFrame(animate);return}
  const dt=clamp((now-before)*.001,0,.1);
  before=now;
  if(!menu.hidden)showcase(now);
  else if(mode==='result')reportView(now);
  else if(mode==='hangar')turntable(now);
  else if(mode==='inspect'){
    scene(game,camera(game));
  }else if(mode==='play'||mode==='outro'){
    const input=controls();
    if(mode==='play'){
      lag+=dt;
      while(lag>=1/120){
        // A tap shorter than one frame gets exactly one simulation tick.
        const tick=taps.size?{...input,gun:input.gun||taps.has('gun'),
          fire:input.fire||taps.has('fire'),flare:input.flare||taps.has('flare')}:input;
        if(game.result){lag=0;break}
        const deckBefore=game.deck;
        game.waypoint=game.route[0];
        if(game.waypoint&&game.allies.some(o=>o.hp&&o.type==='jet'&&Math.hypot(o.x-game.waypoint.x,o.z-game.waypoint.z)<480))game.route.shift();
        const cleared=game.objectivesMet,kills=game.aircraftKills;
        game.step(1/120,game.command?autoPilot(game):tick);
        if(!cleared&&game.objectivesMet&&!game.result){
          missionBanner(false);transmit('目標達成。全機、帰投せよ。',true);
        }else if(game.aircraftKills>kills)transmit('敵機撃墜を確認。');
        else if(game.limited&&!game.supportCalled&&game.time>6&&game.allies.some(o=>o.type==='ship'&&o.hp)){
          game.supportCalled=true;transmit('第四区艦隊より、航空支援を要請！');
        }
        if(game.lockedBy.length&&!game.coverCalled&&game.allies.some(o=>o.hp&&o.type==='jet'&&!o.retreat)){
          game.coverCalled=true;transmit('僚機より、後方を援護する。');
        }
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
      if(game.result){
        transition('outro');
        if(!game.trial)game.payment=reward(game);
        if(game.result==='win'){
          sound('touchdown');missionBanner(true);
          game.orbit={yaw:game.player.yaw-.38,pitch:-.19,distance:49*game.plane.size};
        }
      }
    }else{
      outro+=dt;
      if(game.orbit){game.orbit.yaw-=dt*.42;game.orbit.distance+=dt*4*game.plane.size}
      game.effects(dt*.6);
    }
    if(game.command&&mode==='play'){
      const jet=game.spectator;
      if(jet?.hp){
        const cam=camera({...game,player:jet,orbit:{yaw:jet.yaw,pitch:-.18,distance:61},muzzle:()=>jet,heightAt:(x,z)=>game.heightAt(x,z)});
        scene(game,cam);
        ctx.fillStyle='#fff';ctx.font='bold 14px sans-serif';ctx.fillText(jet.name,80,65);
      }else{$('operations').classList.remove('watching');chart(game)}
    }
    else{
      const cam=camera(game);
      scene(game,cam);
      if(game.result!=='win')instruments(game,cam,touch,mouse);
    }
    if(outro>(game.result==='win'?3.5:1.15))report();
    if(mode==='play')setQuality(clamp((config.quality===1?budget.sample(dt):min(1.2,config.quality))*config.resolution/100,.45,1.35));
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

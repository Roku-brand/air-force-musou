import {CombatAudio} from './combatAudio.ts';
import {warmup,preparePreview} from './assets.ts';
import {hypot,min,max,PI,clamp} from './math.ts';
import {missions,aircraft,powerLevel,Sortie,rules} from './sortie.ts';
import {renderWorld,width,height,ctx,skyCtx,resize,setQuality,camera,instruments,scene,silhouette} from './view.js';
import {FrameBudget} from './performance.ts';
for(const event of ['selectstart','dragstart'])document.addEventListener(event,e=>e.preventDefault());
const $=id=>document.getElementById(id);
const menu=$('menu'),flight=$('flight'),panel=$('panel');
let selected=0,mode='menu',game,mouse=false,muted=false;
const touch=matchMedia('(any-pointer:coarse)').matches;
const keys=new Set();
let steerX=0,steerY=0;
const pointers=new Map(),taps=new Set();
const buttons=['gun','fire','brake','boost','flare'];
let audio,volume,motor;
let combat;
const engine=new Audio('sound/turbine.wav');
engine.preload='auto';engine.preservesPitch=false;
engine.loop=true;
function playClip(clip){
  clip.play().catch(()=>{});
}
function updateAudio(){
  const speed=powerLevel(game),prop=game.plane.id==='zero';
  engine.playbackRate=prop ? .48+speed*.32 : .82+speed*.55+game.boost*.13;
  engine.volume=prop ? .39 : .52+speed*.28;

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
  }
  if(audio.state!=='running')audio.resume().catch(()=>{});
  volume.gain.value=muted?0:.55;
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
  if(id==='select')note(500,850,.13,.17);
  if(id==='alert'){note(850,750,.21,.2,'square');note(850,750,.21,.2,'square',.24)}
  if(id==='hit')note(150,44,.18,.37,'triangle');
  if(id==='damage'||id==='kill'){
    if(id==='kill')note(min(1600,420*1.2**combo),880,.36,.25,'sine',.11);
  }
  if(id==='win')[440,554,660,880].forEach((hz,i)=>note(hz,hz,.7,.3,'triangle',i*.13));
}
function resetInput(){
  keys.clear();taps.clear();pointers.clear();steerX=steerY=0;
  for(const id of buttons)$(id).classList.remove('held');
  $('stick').firstElementChild.style.transform='';
}
function select(i){
  selected=i;
  if(renderWorld)warmup(i,chosen);
  [...$('art').children].forEach((el,j)=>el.classList.toggle('active',i===j));
  $('objective').textContent=missions[i][1];
  [...$('missions').children].forEach((el,j)=>el.setAttribute('aria-pressed',i===j));
}
missions.forEach(([title],i)=>{
  const button=document.createElement('button');
  button.className='mission';
  button.innerHTML='<em>0'+(i+1)+'</em><b>'+title+'</b>';
  const image=$('art').children[i].cloneNode();
  button.append(image);
  button.onclick=()=>{unlock();select(i);sound('select')};
  $('missions').append(button);
});
function transition(next){
  resetInput();
  mode=next;
  panel.close();
  bay.hidden=next!=='hangar';
  menu.hidden=next!=='menu'&&next!=='help';
  flight.hidden=next!=='play';
  $('inspection').hidden=next!=='inspect';
  if(game&&next!=='inspect')game.orbit=null;
  if(next==='play'&&!muted){engine.volume=.52;playClip(engine)}
  else engine.pause();
  if(['paused','menu','inspect'].includes(next))combat?.stop();
  if(motor)motor.gain.gain.setTargetAtTime(next==='play'?.145:0,audio.currentTime,.05);
}
function start(i){
  unlock();
  select(i);
  combat?.stop();
  game=new Sortie(i,sound,chosen);
  lag=0;budget.reset();outro=0;setQuality(1);
  transition('play');
  sound(game.target?'lock':'select');
}
function home(){
  transition('menu');game=null;
  setQuality(1);
}
function show(kicker,title,content,actions){
  panel.querySelector('.kicker').textContent=kicker;
  panel.querySelector('h2').textContent=title;
  $('info').innerHTML=content;
  $('actions').replaceChildren();
  actions.forEach(([text,fn],i)=>{
    const btn=document.createElement('button');
    btn.textContent=text;
    if(!i)btn.className='primary';
    btn.onclick=fn;$('actions').append(btn);
  });
  panel.showModal();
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
  $('air-name').textContent=plane.name;
  $('air-title').textContent=plane.title;
  $('air-info').textContent=plane.info;
  $('role').textContent=plane.role;
  $('air-stats').innerHTML=row('巡航 / 最高速度',Math.round(plane.cruise*3.6)+' / '+Math.round(plane.fast*3.6)+' km/h')+
    row('旋回性能',Math.round(plane.turn*180/PI)+'° / 秒')+row('耐久','◆ '.repeat(plane.hp));
  [...$('roster').children].forEach((button,j)=>button.setAttribute('aria-pressed',j===candidate));
  spin=-2.42;tilt=plane.id==='b2' ? .73 : .51;
  sound('select');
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
updateChoice();select(0);
$('open-hangar').onclick=()=>{
  unlock();transition('hangar');browse(aircraft.indexOf(chosen));
  $('roster').children[candidate].focus();
};
$('back-menu').onclick=home;
$('choose').onclick=()=>{
  chosen=aircraft[candidate];updateChoice();
  try{localStorage.setItem('sky.plane',chosen.id)}catch{}
  sound('select');home();$('go').focus();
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
  const area=table.getBoundingClientRect(),x=area.left+area.width/2,y=area.top+area.height/2;
  const plane=aircraft[candidate],r=min(area.width,area.height);
  ctx.clearRect(0,0,width,height);
  const bg=skyCtx.createRadialGradient(x,y,0,x,y,max(width,height)*.69);
  bg.addColorStop(0,'#426283');bg.addColorStop(.5,'#152b41');bg.addColorStop(1,'#071421');
  skyCtx.fillStyle=bg;skyCtx.fillRect(0,0,width,height);
  skyCtx.strokeStyle='#b3dcff1a';skyCtx.lineWidth=1;
  for(const size of [.44,.47]){
    skyCtx.beginPath();skyCtx.ellipse(x,y,r*size,r*size,0,0,2*PI);skyCtx.stroke();
  }
  const active=renderWorld?.preview(plane,spin,tilt,now*.001,area);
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
  transition('help');
  show('FLIGHT MANUAL','操作方法',
    row('上昇・下降','W / S ・ ↑ / ↓')+row('左旋回・右旋回','A / D ・ ← / →')+
    row('向きの微調整','Q / E')+row('加速・減速','＞ / ＜ または Shift / Z')+
    row('マウス操縦切替','M')+row('ミサイル','Space / 左クリック')+
    row('機関銃','F / 右クリック')+row('フレア','C')+
    row('一時停止・再開','P / Esc')+(renderWorld?row('機体を眺める','V'):'')+row('再出撃','R')+
    '<p>上下操作を離すと機首の角度を保持します。水平に戻すには逆方向に操作し、角度を0°に合わせます。減速中は上下左右ともゆっくり動きます。白い円は射線、緑の円は機関銃の予測照準、緑枠はミサイルの追尾先です。赤い被ロック警報が出たら旋回してください。</p><p>ゲームパッドは左スティックで操縦、LTで減速、RTで加速、Aで機関銃、Bでミサイル、Xでフレア。</p><p>左パッドで操縦し、右の大きな弾丸で機関銃、右上でミサイル、右下でフレア。＜で減速、＞で加速。フレアは敵のロックを切り、誘導弾をそらします。再使用まで6秒です。加減速を離すと巡航に戻ります。水色は味方、金色は主目標です。地面・海面・艦船や施設に接触すると墜落します。警報が出たら上昇してください。</p><p>ミサイルは前方1,500m以内で追尾し、3秒で1発補充。機関銃は射程930m。照準を合わせて短く連射すると過熱を防げます。</p>',
    [['閉じる',home]]);
  sensitivityControl();
}
function pause(){
  if(mode==='paused'||mode==='inspect'){transition('play');unlock();return}
  if(mode!=='play')return;
  transition('paused');
  show('PAUSED','一時停止',missions[selected][1],[['飛行を再開',pause],['再出撃',()=>start(selected)],['音声を'+(muted?'オン':'オフ'),toggleAudio],...(renderWorld?[['機体を眺める　V',inspect]]:[]),['作戦選択へ',home]]);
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
  $('sound').querySelector('use').setAttribute('href',muted?'#mute':'#audio');
  $('sound').setAttribute('aria-pressed',String(!muted));
  if(mode==='paused')$('actions').children[2].textContent='音声を'+(muted?'オン':'オフ');
  sound('select');
}
function report(){
  transition('result');
  const win=game.result==='win',next=win&&selected<missions.length-1;
  if(win)sound('win');
  show(win?'MISSION COMPLETE':'MISSION FAILED',win?(selected===missions.length-1?'全作戦完了':'任務成功'):(game.reason||'機体喪失'),
    row('作戦',missions[selected][0])+row('搭乗機',game.plane.name)+row('撃破数','自機 '+game.kills+'　味方 '+game.assists)+
    row('最大連撃',game.best)+row('作戦時間',game.time.toFixed(1)+' 秒'),
    [...(next?[['次の作戦へ',()=>start(selected+1)]]:[]),['再出撃',()=>start(selected)],['作戦選択へ',home]]);
}
$('go').onclick=()=>start(selected);
$('sound').onclick=toggleAudio;
$('help').onclick=help;
$('pause').onclick=pause;
panel.oncancel=e=>{e.preventDefault();if(mode==='paused')pause();else home()};
window.addEventListener('keydown',e=>{
  const k=e.code;
  if((mode==='paused'||mode==='help')&&e.target.type==='range'&&!['KeyP','KeyR'].includes(k))return;
  if((mode==='play'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(k))||(e.repeat&&k==='Space'&&game))e.preventDefault();
  if(mode==='hangar'){
    if(k==='Escape')home();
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
  if(k==='KeyR'&&game){start(selected);return}
  if(mode!=='play')return;
  if(k==='Escape'){pause();return}
  if(k==='KeyM'){mouse=!mouse;resetInput();return}
  if(k==='Space'||k==='KeyF')unlock();
  if(k==='Space')taps.add('fire');
  if(k==='KeyF')taps.add('gun');
  if(k==='KeyC')taps.add('flare');
  keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){if(mode==='play')pause()}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
window.addEventListener('resize',resize);
// A contact owns only the control it pressed. Capture loss is a fallback:
// pointerup, cancel and a missing mouse button all terminate a hold directly.
function updateStick(e){
  const box=$('stick').getBoundingClientRect(),r=box.width*.5;
  const x=(e.clientX-box.x-r)/r,y=(e.clientY-box.y-r)/r;
  const mag=max(1,hypot(x,y));
  steerX=x/mag;steerY=-y/mag;
  $('stick').firstElementChild.style.transform='translate('+steerX*r*.55+'px,'+(-steerY*r*.55)+'px)';
}
function endPointer(e){
  const contact=pointers.get(e.pointerId);
  if(!contact)return;
  pointers.delete(e.pointerId);
  if(contact.id==='stick'){
    steerX=steerY=0;
    $('stick').firstElementChild.style.transform='';
  }
  if(e.type==='pointercancel')taps.delete(contact.id);
}
for(const name of ['pointerup','pointercancel','lostpointercapture']){
  window.addEventListener(name,endPointer,true);
}
flight.onpointerdown=e=>{
  if(mode!=='play')return;
  const el=e.target.closest('#touch button,#stick')||e.target;
  const background=el===flight;
  if(background&&(e.pointerType!=='mouse'||![0,2].includes(e.button)))return;
  const id=background?'mouse':el.id;
  if(id!=='mouse'&&id!=='stick'&&!buttons.includes(id))return;
  if(id==='stick'&&[...pointers.values()].some(c=>c.id==='stick'))return;
  e.preventDefault();
  el.setPointerCapture(e.pointerId);
  pointers.set(e.pointerId,{id,el,buttons:e.buttons});
  if(id==='stick')updateStick(e);
  if(id==='mouse'||id==='fire'||id==='gun')unlock();
  taps.add(background?(e.button===0?'fire':'gun'):id);
};
window.addEventListener('pointermove',e=>{
  const contact=pointers.get(e.pointerId);
  if(contact){
    if(!e.buttons){endPointer(e);return}
    contact.buttons=e.buttons;
    if(contact.id==='stick'){updateStick(e);return}
    if(contact.id!=='mouse'){
      const r=contact.el.getBoundingClientRect();
      if(e.clientX<r.left-14||e.clientX>r.right+14||e.clientY<r.top-14||e.clientY>r.bottom+14)endPointer(e);
      return;
    }
  }
  if(mode!=='play'||!mouse||e.pointerType!=='mouse')return;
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
  $('gun').style.setProperty('--level',(100-game.heat*100)+'%');
  $('gun').classList.toggle('hot',game.hot);
  const ammo=String(game.player.ammo);
  if($('remaining').textContent!==ammo)$('remaining').textContent=ammo;
}
function controls(){
  const pad=Array.from(navigator.getGamepads?.()||[]).find(p=>p?.mapping==='standard');
  const axis=i=>pad?.axes[i]||0,button=i=>!!pad?.buttons[i]?.pressed;
  const contacts=[...pointers.values()];
  const held=(id,mask=0)=>contacts.some(c=>c.id===id||(c.id==='mouse'&&(c.buttons&mask)));
  const down=(...ids)=>Number(ids.some(k=>keys.has(k)));
  return {
    sensitivity,
    x:clamp(axis(0)+down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+steerX,-1,1),
    y:clamp(-axis(1)+down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+steerY,-1,1),
    fine:down('KeyE')-down('KeyQ'),
    thrust:(held('boost')||button(7)?1:down('Period')||(!down('Comma')&&down('ShiftLeft','ShiftRight')))-
      (held('brake')||button(6)?1:down('Comma','KeyZ','ControlLeft','ControlRight')),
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
  if(mode==='hangar')turntable(now);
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
        game.step(1/120,tick);
        taps.clear();
        lag-=1/120;
      }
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
    const cam=camera(game);
    scene(game,cam);
    instruments(game,cam,touch,mouse);
    if(outro>.9)report();
    if(mode==='play')setQuality(budget.sample(dt));
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

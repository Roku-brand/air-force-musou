'use strict';
const $=id=>document.getElementById(id);
const menu=$('menu'),flight=$('flight'),panel=$('panel');
let selected=0,mode='menu',game,mouse=false,muted=false;
const touch=matchMedia('(any-pointer:coarse)').matches;
const keys=new Set();
let steerX=0,steerY=0,firing=false;
let audio,volume,motor;
function unlock(){
  if(!window.AudioContext)return;
  if(!audio){
    audio=new AudioContext();
    volume=audio.createGain();volume.connect(audio.destination);
    const osc=audio.createOscillator(),gain=audio.createGain();
    osc.type='triangle';osc.frequency.value=60;gain.gain.value=0;
    osc.connect(gain);gain.connect(volume);osc.start();
    const wind=audio.createBufferSource(),low=audio.createBiquadFilter();
    const buffer=audio.createBuffer(1,audio.sampleRate*2,audio.sampleRate);
    const samples=buffer.getChannelData(0);
    for(let i=0;i<samples.length;i++)samples[i]=Math.random()*2-1;
    wind.buffer=buffer;wind.loop=true;low.frequency.value=650;
    wind.connect(low);low.connect(gain);wind.start();
    motor={osc,gain,low};
  }
  if(audio.state==='suspended')audio.resume().catch(()=>{});
  volume.gain.value=muted?0:.55;
}
function sound(id,combo=1){
  if(!audio||muted)return;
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
  if(id==='fire')note(620,50,.42,.18,'sawtooth');
  if(id==='alert'){note(850,750,.21,.2,'square');note(850,750,.21,.2,'square',.24)}
  if(id==='hit')note(150,44,.18,.37,'triangle');
  if(id==='damage'||id==='kill'){
    note(118,24,.85,.55,'sawtooth');
    if(id==='kill')note(min(1600,420*1.2**combo),880,.36,.25,'sine',.11);
  }
  if(id==='win')[440,554,660,880].forEach((hz,i)=>note(hz,hz,.7,.3,'triangle',i*.13));
}
function resetInput(){
  keys.clear();steerX=steerY=0;firing=false;
  $('stick').firstElementChild.style.transform='';
}
function select(i){
  selected=i;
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
select(0);
function transition(next){
  resetInput();
  mode=next;
  panel.close();
  menu.hidden=next!=='menu'&&next!=='help';
  flight.hidden=next!=='play';
  if(motor)motor.gain.gain.setTargetAtTime(next==='play'?.145:0,audio.currentTime,.05);
}
function start(i){
  unlock();
  select(i);
  game=new Sortie(i,sound);
  lag=0;budget=0;outro=0;
  transition('play');
  sound(game.target?'lock':'select');
}
function home(){
  transition('menu');game=null;
  quality=1;resize();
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
function help(){
  transition('help');
  show('FLIGHT MANUAL','操作方法',
    row('上昇・下降','W / S ・ ↑ / ↓')+row('左旋回・右旋回','A / D ・ ← / →')+
    row('向きの微調整','Q / E')+row('加速・減速','Shift / Ctrl')+
    row('マウス操縦切替','M')+row('発射・長押し連射','Space / 左クリック')+
    row('一時停止・再開','P / Esc')+row('再出撃','R')+
    '<p>タッチ操作は左のパッドで操縦、右のボタンで発射。前方1,500m以内の敵を自動ロック。ミサイルは3秒で1発補充されます。</p>',
    [['閉じる',home]]);
}
function pause(){
  if(mode==='paused'){transition('play');unlock();return}
  if(mode!=='play')return;
  transition('paused');
  show('PAUSED','一時停止',missions[selected][1],[['飛行を再開',pause],['再出撃',()=>start(selected)],['音声を'+(muted?'オン':'オフ'),toggleAudio],['作戦選択へ',home]]);
}
function toggleAudio(){
  muted=!muted;unlock();
  $('sound').querySelector('use').setAttribute('href',muted?'#mute':'#audio');
  $('sound').setAttribute('aria-pressed',String(!muted));
  if(mode==='paused')$('actions').children[2].textContent='音声を'+(muted?'オン':'オフ');
  sound('select');
}
function report(){
  transition('result');
  const win=game.result==='win',next=win&&selected<2;
  if(win)sound('win');
  show(win?'MISSION COMPLETE':'MISSION FAILED',win?(selected===2?'全作戦完了':'任務成功'):'機体喪失',
    row('作戦',missions[selected][0])+row('撃破数',game.kills+' / '+game.entities.length)+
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
  if(mode==='play'&&['Space','ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Escape'].includes(k))e.preventDefault();
  if(e.repeat)return;
  if((mode==='play'||mode==='paused')&&k==='KeyP'){pause();return}
  if(k==='KeyR'&&game){start(selected);return}
  if(mode!=='play')return;
  if(k==='Escape'){pause();return}
  if(k==='KeyM'){mouse=!mouse;resetInput();return}
  keys.add(k);
});
window.addEventListener('keyup',e=>keys.delete(e.code));
function suspend(){if(mode==='play')pause()}
window.addEventListener('blur',suspend);
document.addEventListener('visibilitychange',()=>{if(document.hidden)suspend()});
window.addEventListener('resize',resize);
flight.onpointermove=e=>{
  if(!mouse||e.pointerType!=='mouse')return;
  steerX=clamp((e.clientX-width/2)/(width*.35),-1,1);
  steerY=clamp((height/2-e.clientY)/(height*.35),-1,1);
};
flight.onpointerdown=e=>{
  if(e.target===flight&&e.button===0&&e.pointerType==='mouse'){
    flight.setPointerCapture(e.pointerId);firing=true;
  }
};
flight.onlostpointercapture=e=>{if(e.target===flight)firing=false};
function control(id,move,release){
  const el=$(id);
  el.onpointerdown=e=>{
    el.setPointerCapture(e.pointerId);move(e);
  };
  el.onpointermove=e=>{if(el.hasPointerCapture(e.pointerId))move(e)};
  el.onlostpointercapture=release;
}
control('fire',()=>firing=true,()=>firing=false);
control('stick',e=>{
  const box=$('stick').getBoundingClientRect(),r=box.width*.5;
  const x=(e.clientX-box.x-r)/r,y=(e.clientY-box.y-r)/r;
  const mag=max(.68,hypot(x,y));
  steerX=x/mag;steerY=-y/mag;
  $('stick').firstElementChild.style.transform='translate('+steerX*r*.55+'px,'+(-steerY*r*.55)+'px)';
},()=>{steerX=steerY=0;$('stick').firstElementChild.style.transform=''});
function controls(){
  const down=(...ids)=>Number(ids.some(k=>keys.has(k)));
  return {
    x:clamp(down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+steerX,-1,1),
    y:clamp(down('KeyW','ArrowUp')-down('KeyS','ArrowDown')+steerY,-1,1),
    fine:down('KeyE')-down('KeyQ'),
    thrust:down('ShiftLeft','ShiftRight')-down('ControlLeft','ControlRight'),
    fire:down('Space')||firing
  };
}
let before=performance.now(),lag=0,budget=0,outro=0;
function animate(now){
  const dt=clamp((now-before)*.001,0,.1);
  before=now;
  if(mode==='play'||mode==='outro'){
    const input=controls();
    if(mode==='play'){
      lag+=dt;
      while(lag>=1/120){game.step(1/120,input);lag-=1/120}
      if(motor){
        motor.osc.frequency.setTargetAtTime(36+game.player.speed*.32,audio.currentTime,.08);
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
    budget=max(0,budget+(dt>.032?1:-1));
    if(budget>36&&quality>.7){quality*=.81;resize();budget=0}
  }
  requestAnimationFrame(animate);
}
requestAnimationFrame(animate);

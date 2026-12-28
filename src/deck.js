import {gameX,gameY} from './viewport.ts';
const $=id=>document.getElementById(id);
const motion=()=>!matchMedia('(prefers-reduced-motion:reduce)').matches;
const star='<path d="M0-7 2-2 7-2 3 1 4 6 0 3-4 6-3 1-7-2-2-2Z"/>';
const wings='<path d="M-31-8h17l8 9-5 3-5-6h-10zM-24 0h7l6 7-5-1z"/>';
let stamp=0;
let lastGrade,promoted=false;
export function decorateRank(grade){
  if(lastGrade===grade)return;
  promoted=lastGrade!==undefined&&grade>lastGrade;
  lastGrade=grade;
  const badge=$('insignia'),tier=[3,8,11,14,18,19].findIndex(n=>grade<n);
  $('career').dataset.seniority=['crew','nco','officer','field','general','marshal'][tier];
  badge.innerHTML=rankArt(grade);
}
export function rankArt(grade){
  const tier=[3,8,11,14,18,19].findIndex(n=>grade<n);
  const count=grade-[0,3,8,11,14,18][tier]+1;
  const mirror=path=>path+'<g transform="scale(-1 1)">'+path+'</g>';
  let art=tier>=3?mirror(wings):'';
  if(tier<2){
    for(let i=0;i<count;i++)art+='<path transform="translate(0 '+((i-(count-1)/2)*5-4)+')" d="M-16-3 0 4 16-3V1L0 8-16 1Z"/>';
  }else if(tier===5){
    art+='<g transform="scale(1.45)">'+star+'</g>';
    for(let i=0;i<7;i++)art+=mirror('<ellipse transform="rotate('+(-64+i*18)+') translate(-14) rotate(38)" rx="1.7" ry="4"/>');
  }else{
    const spacing=tier===2?14:10;
    for(let i=0;i<count;i++)art+='<g transform="translate('+((i-(count-1)/2)*spacing)+' '+(tier>=3?-5:0)+') scale('+(tier===2?1:.73)+')">'+star+'</g>';
    if(tier>=3)art+='<path d="M-10 5 0 10 10 5v4L0 14-10 9Z"/>';
  }
  if(tier===1)art+='<path d="M-24-13h3v26h-3zm45 0h3v26h-3z"/>';
  const id='alloy-'+(++stamp);
  const colors=tier<2?['#fffde8','#abbfcf','#fdfbf6','#788ba2','#e8f2fb']:['#fff9c7','#dc9025','#fff6b0','#ac5e0c','#ffdd75'];
  return '<defs><linearGradient id="'+id+'" x1="0" y1="0" x2=".32" y2="1">'+colors.map((color,i)=>'<stop offset="'+i/4+'" stop-color="'+color+'"/>').join('')+'</linearGradient></defs><g fill="url(#'+id+')" stroke="'+(tier<2?'#6a7e94':'#a56312')+'" stroke-width=".48" stroke-linejoin="round">'+art+'</g>';
}
export function welcome(){
  if(promoted&&motion())$('insignia').animate([
    {transform:'scale(1.9) rotate(-12deg)',opacity:0},
    {transform:'scale(1.16)',filter:'drop-shadow(0 0 9px gold)',offset:.56},
    {transform:'scale(1)',opacity:1}
  ],{duration:1050,easing:'ease-out'});
  promoted=false;
}

export function deckControls(cycle,cue,unlock){
  const menu=$('menu'),zone=$('apron'),gallery=$('gallery');
  let start,span=0;
  const fingers=new Map();
  const view={heading:-2.48,zoom:1,active:false,last:0};
  function toggle(){
    const open=menu.classList.toggle('viewing');
    gallery.setAttribute('aria-pressed',String(open));
    gallery.setAttribute('aria-label',open?'鑑賞を終了':'機体鑑賞');
    cue(open?'open':'back');
    if(!open)view.zoom=1;
  }
  gallery.onclick=toggle;
  window.addEventListener('keydown',e=>{
    if(menu.hidden||e.repeat)return;
    if(e.code==='KeyV'||(e.code==='Escape'&&menu.classList.contains('viewing')))toggle();
  });
  const distance=()=>{
    const [a,b]=fingers.values();
    return Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
  };
  const zoom=n=>view.zoom=Math.max(.72,Math.min(2.4,n));
  zone.onwheel=e=>{e.preventDefault();zoom(view.zoom*Math.exp(-e.deltaY*.001))};
  zone.onpointerdown=e=>{
    if(e.button!==0)return;
    try{zone.setPointerCapture(e.pointerId)}catch{}
    fingers.set(e.pointerId,e);
    start=fingers.size===1?{x:gameX(e),y:gameY(e),t:e.timeStamp,heading:view.heading}:null;
    if(fingers.size===2)span=distance();
    view.active=true;unlock();
  };
  window.addEventListener('pointermove',e=>{
    const prev=fingers.get(e.pointerId);
    if(!prev)return;
    fingers.set(e.pointerId,e);
    if(fingers.size===1){
      if(start)start.moved=e.timeStamp;
      view.heading-=(gameX(e)-gameX(prev))*.013;
    }
    else if(fingers.size===2){
      const next=distance();
      if(span>8&&next>8)zoom(view.zoom*next/span);
      span=next;
    }
  });
  function finish(e){
    if(!fingers.delete(e.pointerId))return;
    view.active=!!fingers.size;view.last=performance.now();
    if(start&&!menu.hidden&&e.type==='pointerup'&&!menu.classList.contains('viewing')){
      const dx=gameX(e)-start.x,end=start.moved??e.timeStamp;
      const dt=end-start.t;
      if(dt<375&&e.timeStamp-end<180&&Math.abs(dx)>Math.max(54,dt*.45,Math.abs(gameY(e)-start.y)*2)){
        view.heading=start.heading;
        cycle(dx<0?1:-1);
      }
    }
    start=null;
  }
  for(const name of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(name,finish);
  window.addEventListener('blur',()=>{fingers.clear();start=null;view.active=false});
  return view;
}

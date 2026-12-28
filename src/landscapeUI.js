import {gameX,gameY} from './viewport.ts';

const $=id=>document.getElementById(id);

// A portrait browser can interpret a sideways swipe as a page scroll.
// Measure in playfield coordinates and suppress the tap after a drag.
function horizontalTrack(track,portrait){
  let drag=null,skip=false;
  const cards=()=>Array.from(track.children);
  const center=b=>b.offsetLeft+(b.offsetWidth-track.clientWidth)/2;
  const scroll=(left,smooth=true)=>track.scrollTo({left,behavior:smooth&&!matchMedia('(prefers-reduced-motion:reduce)').matches?'smooth':'instant'});
  track.addEventListener('pointerdown',e=>{
    if(!e.isPrimary||e.button!==0)return;
    skip=false;
    drag={id:e.pointerId,x:gameX(e),y:gameY(e),left:track.scrollLeft};
  });
  track.addEventListener('pointermove',e=>{
    if(drag?.id!==e.pointerId)return;
    const dx=drag.x-gameX(e),dy=drag.y-gameY(e);
    if(!drag.axis){
      if(Math.max(Math.abs(dx),Math.abs(dy))<7)return;
      drag.axis=Math.abs(dx)>Math.abs(dy)?'x':'y';
      skip=true;
      try{track.setPointerCapture(e.pointerId)}catch{}
    }
    if(drag.axis==='x')track.scrollLeft=drag.left+dx;
    else if(track.id==='missions'){
      $('page-scroll').scrollTop+=dy;
      drag.y=gameY(e);
    }
  });
  function end(e){
    if(drag?.id!==e.pointerId||(e.type==='lostpointercapture'&&e.target!==track))return;
    const start=drag;drag=null;
    if(start.axis!=='x'||track.id!=='missions')return;
    const max=track.scrollWidth-track.clientWidth;
    const points=cards().map(b=>Math.min(max,Math.max(0,center(b))));
    const nearest=x=>points.reduce((i,p,j)=>Math.abs(p-x)<Math.abs(points[i]-x)?j:i,0);
    const dx=start.x-gameX(e),i=nearest(start.left);
    let j=nearest(track.scrollLeft);
    if(j===i&&Math.abs(dx)>36&&e.type==='pointerup')j+=Math.sign(dx);
    scroll(points[Math.max(0,Math.min(points.length-1,j))]);
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])window.addEventListener(type,end,true);
  track.addEventListener('click',e=>{
    if(skip&&e.detail){e.preventDefault();e.stopImmediatePropagation()}
    skip=false;
  },true);
  portrait.addEventListener('change',()=>{drag=null;skip=false});
  return b=>scroll(center(b),false);
}

function installPicker(portrait){
  const picker=$('option-picker'),cards=$('option-cards');
  const reveal=horizontalTrack(cards,portrait);
  const step=direction=>cards.scrollBy({left:direction*(cards.children[0]?.offsetWidth+8),behavior:'smooth'});
  $('close-picker').onclick=()=>picker.close();
  $('prev-option').onclick=()=>step(-1);
  $('next-option').onclick=()=>step(1);
  const sync=()=>{
    $('prev-option').disabled=cards.scrollLeft<=1;
    $('next-option').disabled=cards.scrollLeft+cards.clientWidth>=cards.scrollWidth-1;
  };
  cards.onscroll=sync;
  const matches=target=>target instanceof HTMLSelectElement&&!target.disabled&&!target.multiple;
  document.addEventListener('mousedown',e=>{if(matches(e.target))e.preventDefault()},true);
  document.addEventListener('click',e=>{
    const select=e.target;
    if(!matches(select))return;
    e.preventDefault();
    const label=select.labels?.[0]?.firstChild;
    $('option-name').textContent=select.getAttribute('aria-label')||
      (label?.nodeType===Node.TEXT_NODE&&label.textContent.trim())||'項目を選択';
    cards.replaceChildren();
    for(const option of select.options){
      const item=document.createElement('button');
      item.textContent=option.label;
      item.disabled=option.disabled;
      item.setAttribute('aria-pressed',String(option.selected));
      item.onclick=()=>{
        picker.close();
        if(!select.isConnected||select.disabled||option.index===select.selectedIndex)return;
        select.selectedIndex=option.index;
        for(const type of ['input','change'])select.dispatchEvent(new Event(type,{bubbles:true}));
      };
      cards.append(item);
    }
    picker.showModal();
    const active=cards.children[select.selectedIndex];
    if(active){active.focus({preventScroll:true});reveal(active)}
    sync();
  },true);
  portrait.addEventListener('change',()=>requestAnimationFrame(()=>{
    if(!picker.open)return;
    const active=cards.querySelector('[aria-pressed=true]');
    if(active)reveal(active);
    sync();
  }));
  window.addEventListener('popstate',()=>picker.close());
}

export function installLandscapeUI(portrait){
  const lock=async()=>{
    try{await screen.orientation?.lock?.('landscape')}catch{/* The rotated layout stays available. */}
  };
  const full=()=>document.fullscreenElement||document.webkitFullscreenElement;
  const root=document.documentElement;
  const request=async()=>{
    if(full())return;
    try{
      if(document.fullscreenEnabled)await root.requestFullscreen({navigationUI:'hide'});
      else if(document.webkitFullscreenEnabled)await root.webkitRequestFullscreen();
    }catch{/* Fullscreen depends on the browser and a trusted gesture. */}
    await lock();
  };
  function sync(){
    const button=$('fullscreen-toggle');
    if(button)button.textContent=full()?'全画面を解除':'全画面でプレイ';
  }
  for(const event of ['fullscreenchange','webkitfullscreenchange'])document.addEventListener(event,sync);
  // Fullscreen requires a user gesture. Do not force it again after an exit.
  document.addEventListener('click',e=>{
    if(e.isTrusted&&!e.target.closest('input,select,textarea,#fullscreen-toggle'))request();
  },{capture:true,once:true});
  document.addEventListener('click',async e=>{
    if(!e.target.closest('#fullscreen-toggle'))return;
    if(!full())await request();
    else if(document.fullscreenElement)await document.exitFullscreen();
    else document.webkitExitFullscreen();
    sync();
  });
  lock();
  horizontalTrack($('missions'),portrait);
  installPicker(portrait);
}

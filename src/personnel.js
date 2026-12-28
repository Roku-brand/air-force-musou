import {gameRect,gameX,gameY} from './viewport.ts';
import {rankArt} from './deck.js';

const $=id=>document.getElementById(id);
const motifs={
 air:'M31 30L3 20 10 30 24 35 12 33 19 41 30 43 36 49 42 43 53 41 60 33 48 35 62 30 69 20 41 30 36 17Z',
 sea:'M36 18a6 6 0 1 1 .01 0M36 18V57M22 25H50M14 38Q17 53 36 58Q55 53 58 38M11 46L14 37 23 43M49 43L58 37 61 46',
 land:'M36 11L55 19V32Q55 49 36 59Q17 49 17 32V19ZM24 34L36 24 48 34M24 43L36 33 48 43',
 joint:'M36 9L43 26 63 28 48 41 53 61 36 50 19 61 24 41 9 28 29 26Z'
};
const leaves=Array.from({length:8},(_,i)=>'<ellipse cx="36" cy="5" rx="2" ry="5" transform="rotate('+(62+i*15)+' 36 36) rotate(35 36 5)"/>').join('');
export function arms(service,id){
  return '<svg class="crest" viewBox="0 0 72 72" aria-hidden="true"><g fill="currentColor">'+leaves+
    '<g transform="translate(72 0) scale(-1 1)">'+leaves+'</g></g><path d="'+motifs[service]+'" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="3" fill="'+(service==='air'||service==='joint'?'currentColor':'none')+'"/>'+
    (id==null?'':'<circle cx="36" cy="37" r="12" fill="#102f4b"/><text x="36" y="42" font-size="14" font-weight="800" text-anchor="middle" fill="#ffe4a2">'+String(id+1).padStart(2,'0')+'</text>')+'</svg>';
}
export function insignia(i){
  return '<svg class="stripes" viewBox="-32 -18 64 36" aria-hidden="true">'+rankArt(i)+'</svg>';
}
export function citation(title,detail,grade){
  $('citation')?.remove();
  const el=document.createElement('div');el.id='citation';el.setAttribute('role','status');
  el.innerHTML=insignia(grade)+'<div><b>'+title+'</b><span>'+detail+'</span></div>';
  document.body.append(el);
  setTimeout(()=>el.remove(),3000);
}
export function chartControls(state){
  const frame=$('org-frame'),chart=$('org-tree');
  const bounds=()=>({w:frame.clientWidth,h:frame.clientHeight});
  const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const groups=[...chart.querySelectorAll('.corps')];
  const tabs=[...document.querySelectorAll('[data-tree]')];
  // Coordinates stay in chart space even on the portrait fallback and at pinch zoom.
  function lineage(){
    chart.querySelector('.command-trace')?.remove();
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
    svg.setAttribute('class','command-trace');svg.setAttribute('aria-hidden','true');
    function centre(el){
      let x=el.offsetWidth/2,y=0;
      for(let p=el;p&&p!==chart;p=p.offsetParent){x+=p.offsetLeft;y+=p.offsetTop}
      return {x,y,h:el.offsetHeight};
    }
    let prev,d='';
    for(const el of chart.querySelectorAll('.lineage')){
      if(!el.offsetWidth||!el.getClientRects().length||el.closest('.folded .regiments'))continue;
      const here=centre(el);
      if(prev&&here.y>prev.y){
        const start=prev.y+prev.h;
        d+='M'+prev.x+' '+start+' V'+(start+here.y)/2+' H'+here.x+' V'+here.y;
      }
      prev=here;
    }
    svg.innerHTML='<path d="'+d+'" fill="none" stroke="#e8a11b" stroke-width="4" stroke-linejoin="round"/>';
    chart.append(svg);
  }
  function filter(value,fit=true){
    state.filter=value;
    groups.forEach(group=>{
      group.hidden=!!value&&group.dataset.corpsId!==value;
      if(fit&&!group.hidden){
        group.classList.remove('folded');
        const btn=group.querySelector('[data-fold]');
        btn.setAttribute('aria-expanded','true');btn.textContent='−';
      }
    });
    tabs.forEach(tab=>tab.setAttribute('aria-pressed',String(tab.dataset.tree===value)));
    chart.classList.toggle('one-service',!!value);
    lineage();
    if(fit)zoom(Math.min(frame.clientWidth/chart.offsetWidth,frame.clientHeight/chart.offsetHeight));
  }
  tabs.forEach(tab=>tab.onclick=()=>filter(tab.dataset.tree));
  filter(state.filter||'',false);
  function draw(){
    const {w,h}=bounds(),{z}=state;
    const x=chart.offsetWidth*z,y=chart.offsetHeight*z;
    state.x=x<w?(w-x)/2:clamp(state.x,w-x,0);
    state.y=y<h?(h-y)/2:clamp(state.y,h-y,0);
    chart.style.transform='translate('+state.x+'px,'+state.y+'px) scale('+z+')';
    $('org-scale').textContent=Math.round(z*100)+'%';
  }
  function zoom(scale,x=frame.clientWidth/2,y=frame.clientHeight/2){
    const next=clamp(scale,.15,1.55),ratio=next/state.z;
    state.x=x-(x-state.x)*ratio;state.y=y-(y-state.y)*ratio;
    state.z=next;draw();
  }
  function focus(el){
    const a=gameRect(frame),b=gameRect(el);
    state.x+=a.left+a.width/2-b.left-b.width/2;state.y+=a.top+a.height/2-b.top-b.height/2;draw();
  }
  function mine(){
    const current=chart.querySelector('.mine');
    const branch=current?.closest('.corps');
    if(state.filter&&(!branch||branch.hidden||current.closest('.joint-line')))filter('',false);
    if(branch?.classList.contains('folded')){
      branch.classList.remove('folded');
      const toggle=branch.querySelector('[data-fold]');
      toggle.setAttribute('aria-expanded','true');toggle.textContent='−';
    }
    if(!current)return;
    lineage();
    const row=current.closest('.regiment')?.offsetWidth??320;
    zoom(Math.min(1.15,Math.max(.8,frame.clientHeight/198),frame.clientWidth/(row+40)));
    focus(current);
  }
  $('org-mine').onclick=mine;
  $('org-all').onclick=()=>filter('');
  $('org-plus').onclick=()=>zoom(state.z*1.23);
  $('org-minus').onclick=()=>zoom(state.z/1.23);
  chart.querySelectorAll('[data-fold]').forEach(b=>{
    const group=b.closest('.corps');
    b.onclick=()=>{
      const folded=group.classList.toggle('folded');
      b.setAttribute('aria-expanded',String(!folded));b.textContent=folded?'＋':'−';
      lineage();draw();focus(b.parentElement);
    };
  });
  frame.onwheel=e=>{e.preventDefault();const b=gameRect(frame);zoom(state.z*Math.exp(-e.deltaY*.0014),gameX(e)-b.left,gameY(e)-b.top)};
  const fingers=new Map();
  let moved=false;
  function measure(){
    const [a,b=a]=fingers.values(),box=gameRect(frame);
    return {x:(a.x+b.x)/2-box.left,y:(a.y+b.y)/2-box.top,d:Math.hypot(a.x-b.x,a.y-b.y)};
  }
  frame.onpointerdown=e=>{
    if(e.button!==0)return;
    if(!fingers.size)moved=false;
    fingers.set(e.pointerId,{x:gameX(e),y:gameY(e)});
    e.target.setPointerCapture(e.pointerId);
  };
  frame.onpointermove=e=>{
    if(!fingers.has(e.pointerId))return;
    const before=measure(),p=fingers.get(e.pointerId),x=gameX(e),y=gameY(e);
    if(!moved&&fingers.size===1&&Math.hypot(x-p.x,y-p.y)<6)return;
    moved=true;fingers.set(e.pointerId,{x,y});
    const now=measure();
    state.x+=now.x-before.x;state.y+=now.y-before.y;
    zoom(before.d?state.z*now.d/before.d:state.z,now.x,now.y);
  };
  frame.onpointerup=frame.onpointercancel=e=>fingers.delete(e.pointerId);
  frame.addEventListener('click',e=>{if(moved&&e.detail){e.stopImmediatePropagation();e.preventDefault()}},true);
  if(!state.z){state.z=1;draw();mine()}else draw();
  frame.onkeydown=e=>{
    if(e.key.startsWith('Arrow')){
      e.preventDefault();
      state.x+=({ArrowRight:-90,ArrowLeft:90}[e.key]||0);
      state.y+=({ArrowDown:-90,ArrowUp:90}[e.key]||0);draw();
    }
  };
  frame.onfocusin=e=>{if(e.target.matches(':focus-visible.node'))focus(e.target)};
}

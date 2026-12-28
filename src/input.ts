import {gameX,gameY,gameRect} from './viewport.ts';
import {clamp,hypot,max} from './math.ts';

export const buttons=['gun','fire','brake','boost','flare'] as const;
type Button=typeof buttons[number];
type Binding=Button|'stick'|'mouse';
type Contact={
  id:Binding;kind:string;mask:number;box:DOMRect;active:boolean;
  x:number;y:number;sampled:boolean;
};

const element=(id:string)=>document.getElementById(id)!;
const distance=(x:number,y:number,b:DOMRect)=>hypot(x-b.left-b.width/2,y-b.top-b.height/2);
function hit(x:number,y:number,id:Binding,b:DOMRect){
  if(id==='boost'||id==='brake'){
    return hypot(max(0,b.left-x,x-b.right),max(0,b.top-y,y-b.bottom));
  }
  return max(0,distance(x,y,b)-b.width/2);
}

// Give the visible control priority. Only use the nearest rim for touches
// landing in the gaps, so enlarging one button never covers another.
function binding(e:PointerEvent):Binding|null{
  const el=(e.target as Element).closest('#touch button,#stick');
  if(el&&e.pointerType==='mouse')return el.id as Binding;
  if(e.pointerType==='mouse')return e.target===element('flight')&&[0,2].includes(e.button)?'mouse':null;
  if((e.target as Element).closest('#pause,#deck-action'))return null;
  // Touch browsers may retarget a tap to an adjacent button. Prefer the
  // actual screen coordinates, with the native target breaking overlaps.
  let result:Binding|null=null,best=Infinity;
  for(const id of ['stick',...buttons] as const){
    const b=gameRect(element(id));
    if(!b.width)continue;
    const d=hit(gameX(e),gameY(e),id,b);
    if(d===0&&el?.id===id)return id;
    if(d<best&&d<=(id==='stick'?24:16)){best=d;result=id}
  }
  return result;
}

export function bindPointers(flight:HTMLElement,playing:()=>boolean,unlock:()=>void){
  const contacts=new Map<number,Contact>();
  const stick=element('stick').firstElementChild as HTMLElement;
  const taps=new Set<Button>();
  let steering:Contact|undefined;
  let flick:Contact|undefined;
  function showStick(){
    const radius=steering?steering.box.width*.275:0;
    stick.style.transform=steering?'translate('+steering.x*radius+'px,'+(-steering.y*radius)+'px)':'';
  }
  function move(c:Contact,e:PointerEvent){
    const b=c.box;
    c.mask=e.buttons;
    if(c.id==='mouse')return;
    if(c.id==='stick'){
      const x=(gameX(e)-b.left)*2/b.width-1,y=1-(gameY(e)-b.top)*2/b.height;
      const magnitude=max(1,hypot(x,y));
      c.x=x/magnitude;c.y=y/magnitude;
      if(c===steering)showStick();
      return;
    }
    // Drift suspends a button but does not forget which finger owns it.
    const d=hit(gameX(e),gameY(e),c.id,b);
    c.active=d<=(c.active?24:16);
    if(!c.active)c.sampled=true;
  }
  function release(pointerId:number,cancelled:boolean){
    const c=contacts.get(pointerId);
    if(!c)return;
    contacts.delete(pointerId);
    if(c.id==='stick'){
      if(steering!==c)return;
      steering=undefined;
      for(const other of contacts.values())if(other.id==='stick')steering=other;
      if(!steering&&!cancelled&&!c.sampled)flick=c;
      showStick();
    }else if(!cancelled&&!c.sampled&&c.active){
      // Retain a short tap for one tick, even when down and up both arrived
      // between frames. Cancellation must never create a delayed shot.
      if(c.id==='mouse'){
        if(c.mask&1)taps.add('fire');
        if(c.mask&2)taps.add('gun');
      }else taps.add(c.id);
    }
  }
  flight.addEventListener('pointerdown',e=>{
    if(!playing())return;
    const id=binding(e);
    if(!id)return;
    e.preventDefault();
    release(e.pointerId,true);
    const el=id==='mouse'?flight:element(id);
    const c:Contact={id,kind:e.pointerType,mask:e.buttons,box:gameRect(el),
      active:true,x:0,y:0,sampled:false};
    contacts.set(e.pointerId,c);
    if(id==='stick'){steering=c;flick=undefined}
    move(c,e);
    // Some browsers reject capture on a short tap. Global listeners below
    // still own move and release, including events outside this element.
    try{el.setPointerCapture(e.pointerId)}catch{}
    if(id==='mouse'||id==='gun'||id==='fire')unlock();
  });
  window.addEventListener('pointermove',e=>{
    const c=contacts.get(e.pointerId);
    if(!c)return;
    if(c.kind==='mouse'&&!e.buttons){release(e.pointerId,false);return}
    move(c,e);
  },true);
  window.addEventListener('pointerup',e=>release(e.pointerId,false),true);
  window.addEventListener('pointercancel',e=>release(e.pointerId,true),true);
  window.addEventListener('lostpointercapture',e=>{
    if(e.pointerType==='mouse'&&!e.buttons)release(e.pointerId,false);
  },true);
  // Last-resort cleanup if a browser only delivered a touch termination.
  function touchEnd(e:TouchEvent){
    if(e.touches.length)return;
    for(const [i,c] of contacts)if(c.kind==='touch')release(i,e.type==='touchcancel');
  }
  window.addEventListener('touchend',touchEnd,true);
  window.addEventListener('touchcancel',touchEnd,true);
  return {
    remeasure(){
      for(const c of contacts.values())if(c.id!=='mouse')c.box=gameRect(element(c.id));
      showStick();
    },
    taps,
    reset(){contacts.clear();steering=flick=undefined;taps.clear();showStick()},
    get stick(){return steering||flick},
    held(id:Button,mask=0){
      for(const c of contacts.values()){
        if(c.active&&(c.id===id||(c.id==='mouse'&&(c.mask&mask))))return true;
      }
      return false;
    },
    consume(){
      for(const c of contacts.values())c.sampled=true;
      taps.clear();flick=undefined;
    }
  };
}

// An idle first controller must not mask a second one. Some embedded browsers
// expose the API but deny calls to it, in which case other inputs still work.
export function activePad():Gamepad|undefined{
  let pads;
  try{pads=navigator.getGamepads?.()}catch{return}
  let best:Gamepad|undefined,score=0;
  for(const pad of pads||[]){
    if(!pad||pad.connected===false||pad.axes.length<2)continue;
    const pressed=[0,1,2,3,6,7].some(i=>pad.buttons[i]?.pressed||pad.buttons[i]?.value>.5);
    const value=(pressed?2:0)+max(Math.abs(pad.axes[0]),Math.abs(pad.axes[1]));
    if(value>score){best=pad;score=value}
  }
  return best;
}

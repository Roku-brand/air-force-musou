import {arms} from './personnel.js';
import {sites,patrolArea} from './sites.js';
import {units,unitLabel,command,posting} from './organization.js';
import {gameX,gameY,gameRect} from './viewport.ts';

const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const $=id=>document.getElementById(id);

export function createAtlas(facility,visit,a,rank){
  let selected=0,zoom=1,x=.5,y=.5;
  function map(){
    const mine=posting(a,rank()).unit.id;
    const stats=units.map(({id})=>{
      const c=command(a,rank(),id),ready=c.ready.reduce((x,y)=>x+y,0);
      return {low:id>1&&(!ready||ready<c.limit*.8),label:id>1?'　'+c.limit+c.suffix:''};
    });
    const pins=sites.map(({x,y,name,branch,type},i)=>
      '<button data-site="'+i+'" class="'+branch+'" style="left:'+x/10+'%;top:'+y/6+'%" aria-label="'+name+' '+type+'"><b style="--scale:'+Math.min(1.32,.88+.11*sites[i].ids.length)+'">'+arms(branch)+(sites[i].ids.includes(mine)?'<em>★</em>':'')+(sites[i].ids.some(id=>stats[id].low)?'<i>!</i>':'')+'</b><span>'+name+'</span></button>').join('');
    const options=sites.map(({name,type},i)=>'<option value="'+i+'">'+name+'　'+type+'</option>').join('');
    facility('マップ','<div id="atlas"><div id="terrain"><div id="sheet">'+
      '<svg viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">'+
      '<defs><pattern id="mesh" width="100" height="100" patternUnits="userSpaceOnUse"><path d="M100 0H0V100" fill="none" stroke="#fff" opacity=".28"/></pattern></defs><rect width="1000" height="600" fill="url(#mesh)"/>'+
      '<path d="M109 60L138 126 103 173 130 219 116 278 143 354 114 409 134 460 101 503 M890 66L864 126 895 171 873 226 902 305 866 352 889 408 873 485" fill="none" stroke="#ffda8b" stroke-width="4" stroke-dasharray="10 5"/>'+
      '<text x="500" y="53">北　海</text><text x="492" y="564">南　海</text><text x="69" y="281">西部国境</text><text x="940" y="289">東部国境</text></svg>'+pins+'<button id="patrol-pin" style="left:'+patrolArea.x/10+'%;top:'+patrolArea.y/6+'%" aria-label="南部海岸の作戦指令を開く"><i></i></button></div>'+
      '<div id="north">N<br>▲</div><div id="magnify"><button aria-label="拡大">＋</button><button aria-label="縮小">−</button><button aria-label="全域を表示">全域</button></div></div>'+
      '<div id="garrison"><select aria-label="基地・拠点を選択">'+options+'</select><div id="site-detail"></div></div></div>');
    const panel=$('site-detail'),terrain=$('terrain'),sheet=$('sheet'),select=$('garrison').firstElementChild;
    const buttons=sheet.querySelectorAll('[data-site]');
    $('patrol-pin').onclick=e=>{if(!moved||!e.detail)visit('staff')};
    function draw(){
      const bound=.5/zoom;
      x=clamp(x,bound,1-bound);y=clamp(y,bound,1-bound);
      Object.assign(sheet.style,{width:zoom*100+'%',height:zoom*100+'%',left:50-100*x*zoom+'%',top:50-100*y*zoom+'%'});
    }
    function show(i){
      selected=i;select.value=i;
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
      const {ids,note}=sites[i];
      panel.innerHTML='<p>'+note+'</p><strong>所在部隊　'+ids.length+'</strong>'+ids.map(id=>
        '<button data-base-unit="'+id+'">'+arms(units[id].branch,id)+'<span>'+unitLabel(units[id])+stats[id].label+'</span></button>').join('');
      panel.querySelectorAll('button').forEach(b=>b.onclick=()=>visit('unit',+b.dataset.baseUnit));
      panel.scrollTop=0;
    }
    select.onchange=()=>{
      show(+select.value);x=sites[selected].x/1000;y=sites[selected].y/600;draw();
    };
    const [plus,minus,reset]=$('magnify').children;
    plus.onclick=()=>{zoom=Math.min(4,zoom*1.5);x=sites[selected].x/1000;y=sites[selected].y/600;draw()};
    minus.onclick=()=>{zoom=Math.max(1,zoom/1.5);draw()};
    reset.onclick=()=>{zoom=1;draw()};
    const pointers=new Map();
    let start,moved;
    function gesture(){
      const [a,b=a]=pointers.values();
      return {cx:(a[0]+b[0])/2,cy:(a[1]+b[1])/2,d:Math.hypot(a[0]-b[0],a[1]-b[1])};
    }
    const begin=()=>{start={...gesture(),zoom,x,y,box:gameRect(terrain)}};
    sheet.onpointerdown=e=>{
      if(!pointers.size)moved=false;
      pointers.set(e.pointerId,[gameX(e),gameY(e)]);
      e.target.setPointerCapture(e.pointerId);
      begin();
    };
    sheet.onpointermove=e=>{
      if(!pointers.has(e.pointerId))return;
      pointers.set(e.pointerId,[gameX(e),gameY(e)]);
      const {cx,cy,d}=gesture(),{box}=start;
      if(!moved&&Math.hypot(cx-start.cx,cy-start.cy)<6&&!d)return;
      moved=true;
      if(start.d)zoom=clamp(start.zoom*d/start.d,1,4);
      const mx=box.left+box.width/2,my=box.top+box.height/2;
      x=start.x+((start.cx-mx)/start.zoom-(cx-mx)/zoom)/box.width;
      y=start.y+((start.cy-my)/start.zoom-(cy-my)/zoom)/box.height;
      draw();
    };
    sheet.onpointerup=sheet.onpointercancel=e=>{
      pointers.delete(e.pointerId);
      if(pointers.size)begin();
    };
    buttons.forEach((b,i)=>b.onclick=e=>{if(!moved||!e.detail)show(i)});
    show(selected);draw();
    const track=a.forces?.exercise?.track;
    if(track?.length){
      const open=document.createElement('button');
      open.textContent='航跡';
      $('magnify').append(open);
      open.onclick=()=>{
        const replay=document.createElement('div');
        replay.id='replay';
        replay.innerHTML='<div>直近の練習　<span style="color:#8ff">▲ 僚機</span>　<span style="color:#fd8">◆ 艦隊</span>　<output></output></div><svg viewBox="0 0 600 360"></svg><div><button>再生</button><input aria-label="経過時間" type="range" min="0" max="'+(track.length-1)+'" value="0"><button>閉じる</button></div>';
        terrain.append(replay);
        const range=replay.querySelector('input'),[play,close]=replay.querySelectorAll('button');
        const xy=([,x,z])=>clamp(300+x*.074,6,594)+','+clamp(310-z*.065,6,354);
        function paint(){
          const [t,...points]=track[+range.value];
          replay.querySelector('output').textContent=t+' 秒';
          const trail=track.slice(0,+range.value+1).map(frame=>frame.slice(1).find(p=>p[0]===15)).filter(Boolean);
          replay.querySelector('svg').innerHTML='<polyline points="'+trail.map(xy).join(' ')+'" fill="none" stroke="#fc7" stroke-width="2"/>'+points.map(p=>'<path transform="translate('+xy(p)+')" '+(p[0]<13?'fill="#8ff" d="M0 -7L5 5H-5Z"':'fill="#fd8" d="M0 -8L5 0 0 8 -5 0Z"')+'/>').join('');
        }
        let timer;
        function stop(){clearInterval(timer);timer=null;play.textContent='再生'}
        play.onclick=()=>{
          if(timer)return stop();
          if(range.value===range.max)range.value=0;
          paint();play.textContent='停止';
          timer=setInterval(()=>{
            if(!replay.isConnected||range.value===range.max)return stop();
            range.stepUp();paint();
          },350);
        };
        close.onclick=()=>{stop();replay.remove()};
        range.oninput=paint;paint();
      };
    }
  };
  map.patrol=()=>{selected=sites.findIndex(s=>s.ids.includes(22));zoom=1.9;x=patrolArea.x/1000;y=patrolArea.y/600;map()};
  map.locate=id=>{
    selected=Math.max(0,sites.findIndex(s=>s.ids.includes(id)));
    zoom=1.5;x=sites[selected].x/1000;y=sites[selected].y/600;
  };
  return map;
}

import {gameX,gameY,gameRect} from './viewport.ts';
import {defaults} from './campaign.js';
const $=id=>document.getElementById(id);
const padNames={stick:'操縦',fire:'ミサイル',gun:'機銃',flare:'フレア',boost:'加速',brake:'減速'};
export function layout(c){
  const root=$('flight');
  for(const id in padNames){
    const b=$(id),pos=c.positions?.[id];
    const scale=(id==='stick'?c.stickSize:c.keySize)/100;
    b.style.scale=scale;b.style.opacity=c.opacity/100;
    b.style.translate='';
    if(pos&&root.clientWidth){
      const rect=gameRect(root),r=gameRect(b);
      const dx=Math.max(r.width/2,Math.min(rect.width-r.width/2,rect.width*pos.x));
      const dy=Math.max(r.height/2,Math.min(rect.height-r.height/2,rect.height*pos.y));
      b.style.translate=(dx+rect.left-r.left-r.width/2)+'px '+(dy+rect.top-r.top-r.height/2)+'px';
    }
  }
}
export function editPad(c,save){
  const root=$('flight'),previous=structuredClone(c.positions||{});
  root.hidden=false;root.classList.add('editing');
  const bar=document.createElement('div');bar.className='edit-bar';
  bar.innerHTML='<b>ドラッグで移動</b><button>標準配置</button><button>取消</button><button class="primary">保存</button>';
  root.append(bar);
  const bind=new AbortController(),opt={signal:bind.signal};
  const end=cancel=>{
    if(cancel)c.positions=previous;else save();
    root.hidden=true;root.classList.remove('editing');bar.remove();bind.abort();layout(c);
  };
  const [reset,cancel,done]=bar.querySelectorAll('button');
  reset.onclick=()=>{c.positions={};layout(c)};cancel.onclick=()=>end(true);done.onclick=()=>end(false);
  window.addEventListener('keydown',e=>{if(e.key==='Escape'){e.stopImmediatePropagation();end(true)}},{...opt,capture:true});
  window.addEventListener('popstate',()=>end(true),opt);
  for(const id in padNames){
    const b=$(id);
    b.addEventListener('pointerdown',e=>{e.preventDefault();b.setPointerCapture(e.pointerId)},opt);
    b.addEventListener('pointermove',e=>{
      if(!b.hasPointerCapture(e.pointerId))return;
      const r=gameRect(root);
      (c.positions??={})[id]={x:(gameX(e)-r.left)/r.width,y:(gameY(e)-r.top)/r.height};
      layout(c);
    },opt);
  }
  layout(c);
}
export function preferences(c,fields,save,apply,show,sensitivity,cheats,manual){
  const names=['基本設定','データ管理','チート解放'];
  const binary=['オフ','オン'];
  function draw(i){
    show('設定','<div class="tabs">'+names.map((n,j)=>'<button aria-pressed="'+(j===i)+'">'+n+'</button>').join('')+'</div><div class="columns"><section id="display"></section><section id="controls"></section></div><p class="hint">変更は自動保存されます。安全余白は文字と操作ボタンだけに適用されます。</p>');
    document.querySelectorAll('.tabs button').forEach((b,j)=>b.onclick=()=>draw(j));
    const a=$('display'),b=$('controls');
    function slider(title,key,min,max,target,unit='%'){
      const label=document.createElement('label');
      label.className='setting row';label.textContent=title;
      const s=document.createElement('input'),out=document.createElement('output');
      s.type='range';s.min=min;s.max=max;s.value=c[key];s.setAttribute('aria-label',title);
      out.textContent=s.value+unit;
      s.oninput=()=>{c[key]=+s.value;out.textContent=s.value+unit;save();apply()};
      label.append(s,out);target.append(label);
    }
    const button=(holder,title,fn)=>{const el=document.createElement('button');el.textContent=title;el.onclick=fn;holder.append(el)};
    if(i===0){
      fields([['プレイヤー名','pilot'],['ホーム','site',['空母甲板','航空基地','格納庫','司令部前']],['時間帯','time',['端末の時刻','朝','昼','夕方','夜']]],a);
      fields([['上部の安全余白','inset',[['自動',0],['最低 24 px',24],['最低 44 px',44],['最低 60 px',60]]],['振動','vibration',binary]],b);
      slider('全体音量','volume',0,100,b);
    }
    if(i===0){
      sensitivity();b.append($('info').querySelector('.sensitivity'));
      fields([['画質','quality',[['自動',1],['低',.65],['中',.82],['高',1.1],['最高',2]]]],a);
      button(a,'操作方法',manual);a.lastChild.id='help';
      if(matchMedia('(any-pointer:coarse)').matches&&(document.fullscreenEnabled||document.webkitFullscreenEnabled)){
        const toggle=document.createElement('button');toggle.id='fullscreen-toggle';
        toggle.textContent=document.fullscreenElement||document.webkitFullscreenElement?'全画面を解除':'全画面でプレイ';
        a.append(toggle);
      }
      button(b,'ボタン配置を編集',()=>editPad(c,save));
    }
    if(i===2){cheats(a,b);$('info').querySelector('.hint').remove()}
    if(i===1){
      a.innerHTML='<h3>端末内のセーブデータ</h3><p>戦績・保有資金・機体と作戦の設定をJSON形式で書き出します。</p>';
      button(a,'バックアップを保存',()=>{
        save();const url=URL.createObjectURL(new Blob([localStorage.getItem('sky.base.v1')],{type:'application/json'}));
        const link=document.createElement('a');link.href=url;link.download='sky-base.json';link.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
      });
      b.innerHTML='<p>戦績と機体を残して、操作・音量・画質を初期値に戻します。</p>';
      button(b,'設定を初期化',()=>{Object.assign(c,defaults,{volume:80,ambient:45,layout:0,quality:1,site:0,autoSite:true,time:2,positions:{},inset:0});sensitivity();const s=$('info').querySelector('.sensitivity input');s.value=65;s.dispatchEvent(new Event('input'));save();apply();draw(0)});
    }
  }
  draw(0);
}

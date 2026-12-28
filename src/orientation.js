import {setRotation} from './viewport.ts';
import flight from '../flight.css?raw';
import daylight from '../daylight.css?raw';
import deck from '../deck.css?raw';
import organization from '../organization.css?raw';

// CSS transforms do not rotate viewport units or media queries. Mirror the
// same stylesheets for a sideways viewport, including offline file:// use.
function sideways(css){
  const edges={top:'right',right:'bottom',bottom:'left',left:'top'};
  return css.replace(/(\d)(d?v[hw])\b/g,(_,n,unit)=>n+(unit.endsWith('w')?'dvh':'vw'))
    .replace(/safe-area-inset-(top|right|bottom|left)/g,(_,edge)=>'safe-area-inset-'+edges[edge])
    .replace(/@media[^{]+/g,query=>query
      .replace(/(max|min)-(width|height)/g,(_,bound,axis)=>bound+'-'+(axis==='width'?'height':'width'))
      .replace(/orientation:\s*(portrait|landscape)/g,(_,o)=>'orientation:'+(o==='portrait'?'landscape':'portrait'))
      .replace(/(max|min)-aspect-ratio:\s*(\d+)\/(\d+)/g,(_,bound,w,h)=>(bound==='max'?'min':'max')+'-aspect-ratio:'+h+'/'+w));
}
const portrait=matchMedia('(any-pointer: coarse) and (orientation: portrait)');
const sheets=Array.from(document.querySelectorAll('link[rel="stylesheet"]'));
let styles;
function orient(){
  const rotate=portrait.matches;
  setRotation(rotate);
  if(rotate&&!styles){
    styles=document.createElement('style');
    styles.textContent=sideways([flight,daylight,deck,organization].join('\n'))+
      '\nhtml{overflow:hidden}body{position:fixed;left:0;top:0;width:100dvh;height:100vw;transform-origin:0 0;transform:translateX(100vw) rotate(90deg);overflow:hidden}'+
      '\n#panel:modal{position:fixed;inset:50% auto auto 50%;margin:0;transform:translate(-50%,-50%) rotate(90deg);width:min(450px,90dvh);max-width:calc(var(--vw) - 16px);max-height:calc(var(--vh) - 16px)}';
  }
  for(const link of sheets)link.disabled=rotate;
  if(rotate)document.head.append(styles);
  else styles?.remove();
  document.documentElement.classList.toggle('sideways',rotate);
}
if(matchMedia('(any-pointer: coarse)').matches){
  orient();
  portrait.addEventListener('change',orient);
  const lock=async()=>{
    try{await screen.orientation?.lock?.('landscape')}catch{/* The layout already handles portrait. */}
  };
  lock();
  document.addEventListener('pointerdown',lock,{once:true});
}

import command from '../command.css?raw';
import {installLandscapeUI} from './landscapeUI.js';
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
if(matchMedia('(any-pointer: coarse)').matches){
  // Keep both layouts installed. Changing orientation must never unload CSS
  // or let the phone render a portrait layout for an intermediate frame.
  const css=[flight,daylight,deck,organization,command].join('\n').replace(/(\d)vh\b/g,'$1dvh');
  const styles=document.createElement('style');
  styles.textContent='@media (orientation:landscape){'+css+'}\n'+
    '@media (orientation:portrait){'+sideways(css)+
    '\nbody{position:fixed;left:0;top:0;width:100dvh;height:100vw;transform-origin:0 0;transform:translateX(100vw) rotate(90deg)}'+
    '\n#panel:modal{position:fixed;inset:50% auto auto 50%;margin:0;transform:translate(-50%,-50%) rotate(90deg);width:min(450px,90dvh);max-width:calc(var(--vw) - 16px);max-height:calc(var(--vh) - 16px)}}';
  document.head.append(styles);
  for(const link of sheets)link.disabled=true;
  const orient=()=>{
    setRotation(portrait.matches);
    document.documentElement.classList.toggle('sideways',portrait.matches);
  };
  orient();
  portrait.addEventListener('change',orient);
  installLandscapeUI(portrait);
}

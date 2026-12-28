import {units} from './organization.js';
const $=id=>document.getElementById(id);
const sections={
  fighters:['戦闘機','AIRCRAFT'],gear:['追加装備','SUPPLIES'],product:['機体詳細','AIRFRAME'],stages:['練習','TRAINING'],shop:['軍備管理','ARSENAL'],arsenal:['軍備管理','INVENTORY'],hangar:['整備工場','HANGAR'],
  planning:['編成指揮','FORMATION'],service:['所属軍','SERVICE'],org:['軍組織構成','COMMAND STRUCTURE'],unit:['組織詳細','UNIT'],map:['マップ','BASE MAP'],staff:['参謀本部','OPERATIONS'],
  history:['戦績','RECORDS'],settings:['設定','SYSTEM'],career:['階級','SERVICE'],
  notice:['通知','DISPATCH'],briefing:['作戦詳細','BRIEFING'],help:['操作方法','MANUAL'],command:['指揮監督','COMMAND']
};
export function createStation({transition,mode,home,uiCue,selected,mission,plane,planeIndex,toggleAudio}){
  const station=$('station'),tabs=document.querySelectorAll('[data-personnel]');
  let routes,current;
  const parents={arsenal:'shop',unit:'org',help:'settings',product:'fighters',fighters:'shop',gear:'shop',briefing:'stages',command:'stages'};
  const active=()=>['station','hangar'].includes(mode());
  function visit(key,n=key==='hangar'||key==='gear'?planeIndex():selected(),restore=false){
    if(!Object.hasOwn(sections,key)||!Number.isInteger(n)||n<0||n>=(['planning','unit'].includes(key)?units.length:mission.length))return;
    const hash='#base/'+key+'/'+n;
    const parent=restore?history.state?.parent??parents[key]:
      key==='map'&&active()&&current?.key==='staff'?'staff':
      key==='planning'&&current?.key==='arsenal'?'arsenal':
      key==='planning'&&current?.key==='shop'?'shop':
      key==='planning'?(['map','staff'].includes(current?.parent)?current.parent:'org'):
      key==='unit'&&active()&&['map','staff'].includes(current?.key)?current.key:
      key==='unit'&&active()&&['map','staff'].includes(current?.parent)?current.parent:
      key==='gear'&&mode()==='hangar'?'hangar':
      key==='briefing'&&active()&&['map','history','notice'].includes(current?.key)?current.key:parents[key];
    current={key,n,parent};
    if(!restore){
      // One browser entry for the whole base, even when switching tabs.
      const method=location.hash.startsWith('#base/')?'replaceState':'pushState';
      history[method]({base:true,parent},'',hash);
    }
    transition(key==='hangar'?'hangar':'station');
    uiCue('open');
    station.dataset.screen=key;
    $('page-content').append($('info'),$('actions'));
    $('stages').hidden=key!=='stages';
    $('page-content').hidden=key==='stages';
    $('section-code').textContent=sections[key][1]+'   /   07';
    $('page-title').textContent=sections[key][0];
    $('base-profile').textContent=$('rank').textContent+'　 '+$('money').textContent;
    $('page-context').textContent=plane().name+'　/　'+mission[selected()][0];
    $('personnel').hidden=!['org','career','service'].includes(key);
    for(const tab of tabs)tab.setAttribute('aria-current',tab.dataset.personnel===key?'page':'false');
    $('page-scroll').scrollTop=0;
    routes[key]?.(n);
    $('bar-title').textContent=$('page-title').textContent;
    if(!matchMedia('(prefers-reduced-motion:reduce)').matches)
      $('page').animate([{opacity:.5,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:235});
    if(key!=='hangar')$('page-title').focus({preventScroll:true});
  }
  function back(){
    if(current?.key==='planning'&&current.parent==='arsenal')visit('arsenal',['air','sea','land'].indexOf(units[current.n].branch));
    else if(current?.key==='planning'&&current.parent==='shop')visit('shop');
    else if(current?.key==='planning')visit('unit',current.n);
    else if(current?.key==='unit')visit(['map','staff'].includes(current.parent)?current.parent:'org');
    else if(current?.parent)visit(current.parent,current.n);
    else home();
  }
  function restore(){
    if(!active()&&mode()!=='menu')return;
    const match=location.hash.match(/^#base\/([a-z]+)\/(\d+)$/);
    if(match)visit(match[1],Number(match[2]),true);
    else if(active())back();
  }
  function leave(){
    if(location.hash.startsWith('#base/'))history.replaceState(null,'',location.href.split('#')[0]);
  }
  function init(handlers){
    routes=handlers;
    for(const id of ['shop','org','map','staff','history','settings','career','notice']){
      $(id).onclick=()=>visit(id);
    }
    for(const tab of tabs)tab.onclick=()=>visit(tab.dataset.personnel);
    $('wallet').onclick=()=>visit('shop');
    $('base-profile').onclick=()=>visit('career');
    $('base-audio').onclick=toggleAudio;
    $('page-back').onclick=back;
    $('stage-toggle').onclick=()=>visit('stages');
    $('briefing').onclick=()=>visit('briefing');
    $('command').onclick=()=>visit('command');
    $('open-hangar').onclick=$('loadout').onclick=()=>visit('hangar');
    window.addEventListener('popstate',restore);
    restore();
  }
  return {visit,back,init,leave};
}

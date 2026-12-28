import {units,posting,positions,rosters,command,highestGrade} from './organization.js';
import {insignia,arms} from './personnel.js';
import {clock,progress,servicing,expedite,repairPrice,thresholds} from './progression.js';
import {sum} from './strength.js';
import {sites} from './sites.js';
import {gameX} from './viewport.ts';

const $=id=>document.getElementById(id);
const tiers=[['兵',0],['下士官',4],['准士官',7],['尉官',8],['佐官',11],['将官',14],['元帥',18]];
const divisions=[3,7,10,14,17,20,24,28,31];
const site=id=>sites.find(s=>s.ids.includes(id)).name;
const sections=id=>rosters(id).filter(g=>g.unit.id===id&&g.roles.length);
const action=(id,name)=>'<button id="'+id+'">'+name+'　›</button>';
const heading=(name,note)=>'<div class="dir-heading"><b>'+name+'</b><span>'+note+'</span></div>';
function photo(u,index){
  if(index<0||u.branch==='joint')return 'background:url(art/headquarters.png) center 40% / cover';
  let col=divisions.indexOf(u.id);
  if(col<0)col=index%3;
  const row=['air','sea','land'].indexOf(u.branch);
  if(u.parent===0&&row>=0)return 'background-image:url(art/branches.png);background-size:300% auto;background-position:'+row*50+'% 27%';
  return 'background-image:url(art/divisions.png);background-size:306% 306%;background-position:'+((col%3)*49+1)+'% '+(row*49+1)+'%';
}
function card(u,i,attr,label,note,active,detail=''){
  return '<button class="unit-art '+u.branch+'" '+attr+' aria-pressed="'+active+'"><i style="'+photo(u,i)+'"></i>'+
    (active?'<em>所属中</em>':'')+'<div>'+arms(u.branch,u.id)+'<small>'+note+'</small><b>'+label+'</b>'+detail+'</div></button>';
}
function carousel(items,start,change,cue){
  const rail=$('rail'),buttons=[...rail.children];
  let index=start,origin,moved=false;
  function focus(i,sound=true){
    if(i<0||i>=items.length)return;
    index=i;
    buttons.forEach((b,j)=>{
      const delta=j-i;
      b.style.setProperty('--offset',Math.max(-2,Math.min(2,delta)));
      b.inert=Math.abs(delta)>1;
      b.setAttribute('aria-current',String(!delta));
    });
    $('prev-grade').disabled=i===0;$('next-grade').disabled=i===items.length-1;
    change(i);if(sound)cue('switch');
  }
  buttons.forEach((b,i)=>b.onclick=e=>{if(!moved||!e.detail)focus(i)});
  $('prev-grade').onclick=()=>focus(index-1);
  $('next-grade').onclick=()=>focus(index+1);
  rail.onpointerdown=e=>{
    if(!e.isPrimary||e.button!==0)return;
    origin=gameX(e);moved=false;
    e.target.setPointerCapture(e.pointerId);
  };
  rail.onpointerup=e=>{
    if(origin==null||!e.isPrimary)return;
    const dx=gameX(e)-origin;origin=null;
    if(Math.abs(dx)>26){moved=true;focus(index-Math.sign(dx))}
  };
  rail.onpointercancel=()=>{origin=null};
  rail.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight'].includes(e.key)){
      e.preventDefault();focus(index+(e.key==='ArrowRight'?1:-1));buttons[index].focus();
    }
  };
  focus(start,false);return focus;
}
const track=html=>'<div class="rank-rail"><button id="prev-grade" aria-label="前へ">‹</button><div id="rail">'+html+'</div><button id="next-grade" aria-label="次へ">›</button></div>';

export function directoryPages({a,rank,facility,refresh,visit,personnel,cue,ranks,map}){
  let group;
  const current=()=>posting(a,rank());
  const serving=r=>r.grade===rank()&&r.key===current().key;
  function page(title,top,body,footer){
    facility(title,'<div class="directory">'+top+body+'<div class="dir-actions">'+footer+'</div></div>');
    document.querySelectorAll('.directory [data-unit]').forEach(b=>b.onclick=()=>visit('unit',+b.dataset.unit));
  }
  function unitCard(u,i){
    const c=command(a,rank(),u.id);
    let own=current().unit;
    while(own&&own!==u)own=units[own.parent];
    return card(u,i,'data-unit="'+u.id+'"',u.name,site(u.id)+'　'+c.limit+c.suffix,!!own);
  }
  function org(){
    const mine=current().unit;
    page('軍組織構成','<div class="joint-row">'+units.slice(0,2).map(u=>'<button data-unit="'+u.id+'">'+arms(u.branch,u.id)+u.name+'　›</button>').join('')+'</div>',
      '<div class="unit-gallery">'+[2,13,23].map((id,i)=>unitCard(units[id],i)).join('')+'</div>',
      '<button data-unit="'+mine.id+'">所属　'+mine.name+'　›</button>'+action('tree-open','全軍組織図'));
    $('tree-open').onclick=()=>visit('tree');
  }
  function unit(id){
    const u=units[id],c=command(a,rank(),id),parts=sections(id);
    const cards=c.direct.length?c.direct.map(unitCard):parts.map((g,i)=>
      card(u,i===0?-1:i%3,'data-section="'+i+'"',g.name,g.roles.length+' 役職',g.roles.some(serving)));
    page(u.name,heading(units[u.parent]?.name||'三軍統括',site(id)+(id>1?'　配備 '+c.limit+c.suffix+'　稼働 '+sum(c.ready)+c.suffix:'')),
      '<div class="unit-gallery">'+cards.join('')+'</div>',
      action('about-open','組織概要')+action('roster-open','役職一覧')+(id===1?action('staff-open','作戦指示'):
      action('plan-open',(c.direct.length?'編成指揮':'出撃体制')+(c.editable?'':'　閲覧'))));
    $('about-open').onclick=()=>visit('about',id);
    if($('plan-open'))$('plan-open').onclick=()=>visit('planning',id);
    if($('staff-open'))$('staff-open').onclick=()=>visit('staff');
    $('roster-open').onclick=()=>{group=null;visit('roster',id)};
    document.querySelectorAll('[data-section]').forEach(b=>b.onclick=()=>{
      group={id,index:+b.dataset.section};visit('roster',id);
    });
  }
  function about(id){
    const u=units[id],c=command(a,rank(),id),scheduled=servicing(a.forces,id);
    const offline=c.limit-sum(c.ready);
    page('組織概要',heading(u.name,site(id)),
      '<div class="unit-bio"><i style="'+photo(u,0)+'"></i>'+arms(u.branch,id)+'<div><b>'+ranks[u.grade]+'　'+positions(u.grade).find(p=>p.unit===u).title+'</b><p>'+u.description+'</p>'+
      (id>1?'配備 '+c.limit+c.suffix+'　稼働 '+sum(c.ready)+c.suffix+'　整備中 '+offline+c.suffix:'')+
      (scheduled.length?'　残り '+clock(Math.min(...scheduled.map(v=>v.until))-Date.now()):'')+'</div></div>',
      (scheduled.length&&c.editable?'<button id="expedite" '+(a.forces.funds[u.branch]<repairPrice*scheduled.length?'disabled':'')+'>即時整備　'+scheduled.length+'億円</button>':'')+
      (offline>scheduled.length&&c.editable&&!c.direct.length?action('restore-unit','整備を完了（無料）'):'')+action('locate','基地を確認'));
    $('locate').onclick=()=>{map.locate(id);visit('map')};
    if($('expedite'))$('expedite').onclick=()=>{
      if(expedite(a,scheduled,Date.now(),u.branch)){refresh();about(id);cue('tool')}
    };
    if($('restore-unit'))$('restore-unit').onclick=()=>{delete a.forces.repairs[id];refresh();about(id);cue('tool')};
  }
  function roster(id){
    const u=units[id],parts=sections(id),one=group?.id===id&&parts[group.index];
    const outside=u.branch!=='joint'&&u.branch!==a.branch,top=highestGrade(a);
    const list=(one?[one]:parts).flatMap(g=>g.roles.map(r=>({...r,section:g.name}))).sort((a,b)=>b.grade-a.grade);
    facility('役職一覧',heading(u.name+(one&&one.name!==u.name?'　'+one.name:''),outside?'転属が必要':'最高階級　'+ranks[top])+
      '<div id="unit-roles">'+list.map((r,i)=>{
        const current=serving(r),can=!outside&&r.grade<=top;
        return '<button data-role-index="'+i+'" class="'+(current?'serving':'')+'" '+(current||!can?'disabled':'')+'>'+
          insignia(r.grade)+'<span>'+ranks[r.grade]+'</span><b><small>'+r.section+'</small>'+r.role+'</b><strong>'+(current?'就任中':outside?'他軍':can?'就任する':'未到達')+'</strong></button>';
      }).join('')+'</div>');
    document.querySelectorAll('[data-role-index]').forEach(b=>b.onclick=()=>{
      const r=list[+b.dataset.roleIndex];
      if(personnel.appoint(r.key,r.grade))roster(id);
    });
  }
  function career(initial){
    const active=rank(),top=highestGrade(a),bar=progress(a);
    const cards=ranks.map((name,i)=>'<button data-grade="'+i+'" class="patch '+(i>top?'pending':'')+'">'+
      insignia(i)+'<b>'+name+'</b><small>'+(i===active?'現階級':i===top?'最高階級':i>top?thresholds[i].toLocaleString()+' 評価':'到達済み')+'</small></button>').join('');
    page('階級表','<div class="tier-row">'+tiers.map(([name,i])=>'<button data-tier="'+i+'">'+name+'</button>').join('')+'</div>',
      track(cards),'<div class="grade-progress"><b>最高階級　'+ranks[top]+'</b><progress max="'+bar.span+'" value="'+bar.value+'"></progress>'+
      (top===18?'全階級に到達':ranks[top+1]+'まで '+(bar.span-bar.value)+' 評価')+'</div>'+action('roles-open','役職を選択'));
    const tabs=[...document.querySelectorAll('[data-tier]')];
    const focus=carousel(ranks,initial??active,i=>{
      tabs.forEach((b,j)=>b.setAttribute('aria-pressed',String(i>=tiers[j][1]&&i<(tiers[j+1]?.[1]??19))));
      $('roles-open').onclick=()=>{visit('roles',i)};
      $('roles-open').textContent=ranks[i]+(i>top?'の役職を見る':'の役職を選択')+'　›';
    },cue);
    tabs.forEach(b=>b.onclick=()=>focus(+b.dataset.tier));
  }
  function roles(grade){
    const choices=positions(grade,a.branch),saved=posting(a,grade);
    const cards=choices.map(({unit:u,title,key},i)=>{
      const c=command(a,rank(),u.id);
      return card(u,i,'data-post="'+key+'"',grade===u.grade?title:title.replace(u.name,'')||title,u.name,grade===rank()&&key===saved.key,
        '<small>'+site(u.id)+(u.id>1?'　配備 '+c.limit+c.suffix:'')+'</small>');
    }).join('');
    page('役職選択',heading(ranks[grade],choices.length+' 役職　'+(grade>highestGrade(a)?'未到達':'就任可能')),track(cards),'<b id="post-name"></b>'+action('appoint','就任する'));
    carousel(choices,choices.findIndex(p=>p.key===saved.key),i=>{
      const p=choices[i],locked=grade>highestGrade(a),own=grade===rank()&&saved.key===p.key;
      $('post-name').textContent=p.title;
      $('appoint').disabled=locked||own;
      $('appoint').textContent=locked?'未到達':own?'就任中':'就任する';
      $('appoint').onclick=()=>{if(personnel.appoint(p.key,grade)){visit('career')}};
    },cue);
  }
  return {org,unit,about,roster,career,roles};
}

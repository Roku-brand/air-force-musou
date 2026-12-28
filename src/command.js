import {aimAngle,clamp,len,sub,wrap} from './math.ts';

export function orders(g,bar=document.getElementById('orders')){
  bar.replaceChildren();
  function selector(name,field,choices){
    const label=document.createElement('label');
    label.textContent=name;
    const box=document.createElement('select');
    for(const value of choices)box.add(new Option(value,value));
    box.value=g[field];
    box.onchange=()=>g[field]=box.value;
    label.append(box);
    bar.append(label);
  }
  if(g.limited&&!g.carrier){
    if(g.airOrder==='母艦護衛')g.airOrder='自由交戦';
    if(g.fleetOrder==='母艦護衛')g.fleetOrder='自由交戦';
    selector('飛行隊','airOrder',['自由交戦','艦隊攻撃']);
    selector('第四区艦隊','fleetOrder',['自由交戦','集中攻撃']);
    return;
  }
  selector('飛行隊','airOrder',['自由交戦','母艦護衛','艦隊攻撃']);
  selector('護衛艦','fleetOrder',['自由交戦','母艦護衛','集中攻撃']);
}
export function autoPilot(g){
  const p=g.player;
  if(!g.priority?.hp){
    const candidates=g.objectivesMet?g.entities:g.objectives;
    g.priority=candidates.filter(o=>o.hp).sort((a,b)=>len(sub(a,p))-len(sub(b,p)))[0];
  }
  const target=g.priority;
  if(!target)return {x:.58,y:clamp((320-p.y)*.004-p.pitch*3,-1,1),thrust:0,fine:0,fire:false};
  const r=len(sub(target,p));
  const floor=r>1600||!g.visible(p,target)?(g.level===3?135:290):90;
  const pitch=g.clearance<90||g.warning>0?.28:clamp((Math.max(floor,target.y+35)-p.y)/Math.max(380,r),-.36,.45);
  const stick=v=>Math.sign(v)*(.105+.895*Math.abs(clamp(v,-1,1))**(1/1.54));
  // A tight orbit inside the turning circle never restores the sight line.
  if(g.level===6&&(target.primary||target.commandShip)&&r<360&&g.time>=(g.extendUntil??0))
    g.extendUntil=g.time+7;
  if(g.time<g.extendUntil)
    return {x:0,y:stick((.12-p.pitch)*2-g.pitchRate*.6),thrust:1,fine:0,fire:false};
  const weave=g.plane.id!=='zero'?0:g.level===3?-.4*Math.cos(g.time*1.5):0;
  return {
    x:stick(weave+wrap(aimAngle(p,target)-p.yaw)*2.5-g.turn*.55),
    y:stick((pitch-p.pitch)*2.8-g.pitchRate*.64),fine:0,
    thrust:r>1250||g.plane.id==='zero'?1:0,
    fire:g.target&&g.target.hp>g.shots.filter(s=>s.target===g.target).length,
    gun:g.aim().assisted,flare:g.shots.some(s=>s.target===p&&len(sub(s.pos,p))<750)
  };
}
export function chart(g){
  const canvas=document.getElementById('chart');
  const w=canvas.clientWidth,h=canvas.clientHeight;
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  const c=canvas.getContext('2d');
  c.fillStyle='#061c2b';c.fillRect(0,0,w,h);
  const scale=Math.min((w-42)/4200,(h-65)/4950);
  const X=x=>w/2+x*scale,Y=z=>h/2+(1570-z)*scale;
  if(g.level===6){
    c.fillStyle='#193f43';
    c.fillRect(0,0,X(-1500),h);c.fillRect(X(1500),0,w,h);
  }
  c.strokeStyle='#8fd9f320';c.beginPath();
  for(let i=-10;i<=10;i++){
    c.moveTo(X(i*500),0);c.lineTo(X(i*500),h);
    c.moveTo(0,Y(i*500));c.lineTo(w,Y(i*500));
  }
  c.stroke();
  if(g.route?.length){
    c.strokeStyle='#ffcb46';c.beginPath();c.moveTo(X(g.player.x),Y(g.player.z));
    for(const point of g.route)c.lineTo(X(point.x),Y(point.z));
    c.stroke();
  }
  if(g.focus?.hp){c.strokeStyle='#ffcb46';c.beginPath();c.arc(X(g.focus.x),Y(g.focus.z),18,0,Math.PI*2);c.stroke()}
  const labels=[g.carrier,...g.objectives].filter(Boolean);
  const landscape=w>h*1.3;
  for(const o of [...g.units,g.player]){
    if(!o.hp)continue;
    const mine=o===g.player,jet=mine||o.type==='jet';
    const size=mine||o.primary?8:5;
    c.save();c.translate(X(o.x),Y(o.z));
    c.fillStyle=mine?'#fff':o.ally?'#56daff':'#ff735e';
    if(o.required||o.primary){
      c.beginPath();c.arc(0,0,12,0,Math.PI*2);c.strokeStyle=o.ally?'#65eaff':'#ffd45e';c.stroke();
      c.font='bold 11px sans-serif';
      c.fillText(String(labels.indexOf(o)+1),-3,-15);
    }
    c.rotate(o.yaw);
    if(jet){
      c.beginPath();c.moveTo(0,-size);c.lineTo(size*.77,size);c.lineTo(-size*.77,size);c.fill();
    }else c.fillRect(-3,-size,6,size*2);
    if(o.hp<o.maxHp){c.fillStyle='#ffca4c';c.fillRect(-6,size+2,12*o.hp/o.maxHp,2)}
    c.restore();
  }
  for(const s of g.shots){
    c.fillStyle=s.ally||s.kind==='fox'?'#caffff':'#ffa379';
    c.fillRect(X(s.pos.x),Y(s.pos.z),3,3);
  }
  if(g.objectivesMet){
    const point=g.returnPoint;
    c.save();c.translate(X(point.x),Y(point.z));
    c.strokeStyle='#ffed38';c.lineWidth=3;
    c.strokeRect(-10,-10,20,20);
    c.fillStyle='#ffed38';c.font='bold 13px sans-serif';
    c.fillText('帰還',15,5);c.restore();
  }
  if(g.limited){
    c.fillStyle='#b7e8ff';c.font='bold 12px sans-serif';
    c.fillText('ミサイル '+g.player.ammo+'　機銃弾 '+g.gunAmmo,14,148);
  }
  labels.forEach((o,i)=>{
    c.fillStyle=o.ally?'#62dbff':'#ff9a83';
    c.font='bold 12px sans-serif';
    const x=landscape?14:12+(i%2)*w/2;
    const y=landscape?55+i*22:55+Math.floor(i/2)*22;
    c.fillText((i+1)+'  '+o.name+' '+Math.ceil(o.hp/o.maxHp*100)+'%',x,y);
  });
  c.fillStyle='white';c.font='bold 14px sans-serif';
  c.fillText(g.objectivesMet?(g.carrier?'目標達成　手動着艦で終了':'目標達成　操縦に切り替え黄色の地点へ'):'指揮監督　残り '+g.objectives.filter(o=>o.hp).length+' 目標',14,25);
  c.fillText('自機 '+Math.ceil(g.player.hp/g.plane.hp*100)+'%　味方 '+g.allies.filter(o=>o.hp).length+'　敵 '+g.entities.filter(o=>o.hp).length,14,h-12);
}

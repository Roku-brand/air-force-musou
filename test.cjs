'use strict';
const assert = require('node:assert/strict');
const {Sortie,aircraft}=require('./src/sortie.ts');
const {autoPilot}=require('./src/command.js');
const {sub,len,clamp,aimAngle,wrap}=require('./src/math.ts');
const idle={x:0,y:0,fine:0,thrust:0,fire:false};
const dt=1/120;

// Map a desired response to the default nonlinear stick curve.
const stick=a=>Math.sign(a)*(.105+.895*Math.abs(clamp(a,-1,1))**(1/1.54));
// Test pilot only: fly back with the same axes and brakes as a player.
function flyHome(g){
  const p=g.player,b=g.returnPoint;
  const z=b.z-p.z;
  const x=b.x-(g.carrier?6:0);
  if(g.carrier&&Math.hypot(x-p.x,z-1400)<260)g.onApproach=true;
  const final=g.onApproach;
  const heading=final?Math.atan2(x-p.x,clamp(z-130,50,280)):
    Math.atan2(x-p.x,z-(g.carrier?1400:0));
  const altitude=final?clamp(26+(z-150)*.135,26,185):g.carrier&&z>700?185:480;
  const pitch=clamp((altitude-p.y)/Math.max(35,p.speed*.72),-.48,.5);
  return {...idle,x:stick(wrap(heading-p.yaw)*2.6-g.turn*.5),
    y:stick((pitch-p.pitch)*3.5-g.pitchRate*.65),thrust:final?(g.plane.id==='zero'?0:-1):1,
    flare:g.shots.some(s=>s.target===p&&len(sub(s.pos,p))<750)};
}
// Fly each route through the ordinary steering and weapon inputs.
for(const plane of aircraft)for(let level=0;level<8;level++){
  const g=new Sortie(level,undefined,plane);
  if(level===7){
    const {deploy}=require('./src/organization.js');
    deploy(g,{branch:'land',xp:0,team:{pilot:0}},0,true);
    assert.equal(g.objectives.length,3);
    assert.ok(g.objectives.every(e=>e.type==='ship'&&e.required));
    assert.equal(g.allies.filter(e=>e.unitId===22).length,4);
    assert.equal(g.allies.filter(e=>e.unitId===11).length,10);
    assert.equal(g.allies.length,14);
    const cap=require('./src/base.js').capacity[plane.id];
    g.limited=true;g.player.ammo=cap.ammo;g.gunAmmo=cap.bullets;
  }
  let target;
  for(let frame=0;!g.result&&frame<30000;frame++){
    const p=g.player;
    if(g.objectivesMet){g.step(dt,flyHome(g));continue}
    if(level===6){g.step(dt,autoPilot(g));continue}
    if(!target?.hp){
      target=g.objectives.filter(e=>e.hp).sort((a,b)=>len(sub(a,p))-len(sub(b,p)))[0];
    }
    // Extend before another pass if a low target is inside the turning circle.
    if(level===0&&g.time>45&&g.time%18<6){
      g.step(dt,{...idle,y:stick((.12-p.pitch)*2-g.pitchRate*.6),thrust:1});
      continue;
    }
    // Avoid flying straight into overlapping ship fire in the unarmoured Zero.
    const weave=plane.id!=='zero'?0:level===5?.15*Math.sin(g.time*1.6):level===3?-.4*Math.cos(g.time*1.5):0;
    const x=stick(weave+wrap(aimAngle(p,target)-p.yaw)*2.5-g.turn*.55);
    const r=len(sub(target,p));
    const floor=r>1600||!g.visible(p,target)?(level===3?135:290):90;
    const pitch=g.clearance<90||g.warning>0 ? .28 :
      clamp((Math.max(floor,target.y+35)-p.y)/Math.max(380,r),-.36,.45);
    // Elevator now commands a rate. Stop rotating as the requested angle nears.
    const y=stick((pitch-p.pitch)*2.8-g.pitchRate*.64);
    const fire=g.target&&g.target.hp>g.shots.filter(s=>s.target===g.target).length;
    const flare=g.shots.some(s=>s.target===p&&len(sub(s.pos,p))<750);
    g.step(dt,{x,y,fire,flare,deck:g.deck==='parked',thrust:r>1250||plane.id==='zero'?1:0,gun:g.aim().assisted,fine:0});
  }
  assert.equal(g.result,'win',plane.id+' mission '+(level+1)+' '+(g.reason||g.time));
  assert.ok(g.objectivesMet);
  if(g.carrier)assert.equal(g.deck,'landed');
  assert.ok(g.objectives.every(e=>e.hp===0));
  assert.ok(g.kills>0);
  if(plane.id==='falcon'&&level===4)assert.ok(g.best>=2);
  if(level===0)assert.equal(g.kills+g.assists,6);
  if(level===3)assert.ok(g.carrier.hp>0);
  if(level===4)assert.equal(g.objectives.length,4);
  if(level===5)assert.ok(g.objectives.length===3&&g.carrier.hp>0);
  const time=g.time;
  g.step(dt,idle);
  assert.equal(g.time,time);
  console.log(plane.name,'Mission',level+1,'passed',g.kills,'kills in',time.toFixed(1),'s');
}
// Combo timing is independent of whether an escort is on the route to an objective.
const combo=new Sortie(0);
combo.hit(combo.entities[0],3);
combo.time+=3.8;
combo.hit(combo.entities[1],3);
assert.equal(combo.best,2);
combo.time+=4.1;
combo.hit(combo.entities[2],3);
assert.equal(combo.combo,1);
assert.equal(combo.best,2);
const loss=new Sortie(2);
for(let i=0;i<120*45;i++)loss.step(dt,idle);
assert.equal(loss.result,'loss');
assert.equal(loss.player.hp,0);
const ammo=new Sortie(0);
ammo.player.yaw=Math.PI;
while(ammo.player.ammo&&ammo.time<15)ammo.step(dt,{...idle,fire:true});
assert.equal(ammo.player.ammo,0);
for(let i=0;i<360;i++)ammo.step(dt,idle);
assert.equal(ammo.player.ammo,1);
console.log('Defeat and ammo regeneration passed');
// A cannon burst must not spend a missile or create a missile smoke trail.
const gun=new Sortie(0);
// Isolate damage and overheating from the formations' evasive turn.
Object.assign(gun.entities.find(e=>e.type==='sam'),{x:0,y:205,z:595});
for(let i=0;i<380;i++)gun.step(dt,{...idle,gun:true});
assert.equal(gun.player.ammo,20);
assert.ok(gun.kills>0&&gun.hot);
assert.equal(gun.shots.filter(s=>s.kind==='fox').length,0);
const before=gun.heat;
gun.step(dt,{...idle,gun:true,fire:true});
assert.ok(gun.heat<before&&gun.player.ammo===19);
for(let i=0;i<240;i++)gun.step(dt,idle);
assert.ok(!gun.hot&&gun.heat===0);
const run=(game,n,input={})=>{
  for(let i=0;i<n;i++)game.step(dt,{...idle,...input});
};
const handling=new Sortie(0);
assert.equal(handling.player.speed,112);
run(handling,12,{x:1});
assert.ok(handling.player.yaw>0&&handling.player.yaw<.024);
run(handling,100,{x:1,thrust:1});
assert.ok(handling.player.speed>150&&handling.player.speed<205);
assert.ok(handling.turn>.69&&handling.turn<.78);
run(handling,200,{thrust:-1});
assert.ok(handling.player.speed<100&&handling.player.speed>70);
run(handling,400);
assert.ok(Math.abs(handling.player.speed-112)<5);
assert.ok(Math.abs(handling.turn)<.001);
console.log('Progressive controls and throttle return passed');

const dive=new Sortie(0);
run(dive,195,{y:-1,thrust:1});
assert.ok(dive.warning>0&&!dive.result);
run(dive,300,{y:-1,thrust:1});
assert.equal(dive.result,'loss');
assert.equal(dive.reason,'海面に衝突');
const ridge=new Sortie(0);
Object.assign(ridge.player,{x:-370,y:37,z:160});
run(ridge,480);
assert.equal(ridge.reason,'地面に衝突');
const bank=new Sortie(0);
Object.assign(bank.player,{y:5,roll:.8});
run(bank,1);
assert.equal(bank.reason,'海面に衝突');
const ship=new Sortie(3);
Object.assign(ship.player,{x:-80,y:19,z:367});
run(ship,1);
assert.equal(ship.reason,'艦船に衝突');
const fort=new Sortie(4);
assert.equal(fort.heightAt(-60,2720),203);
Object.assign(fort.player,{x:-923,y:21,z:2110});
run(fort,1);
assert.equal(fort.reason,'施設に衝突');
console.log('Sea, terrain, wingtip, ship, airfield and warning passed');

const fleet=new Sortie(3);
run(fleet,120*8);
assert.ok(fleet.shots.some(s=>s.kind==='naval'&&s.ally));
assert.ok(fleet.shots.some(s=>s.kind==='naval'&&!s.ally));
assert.ok(!fleet.acquire()?.ally);
// The opening salvo can be intercepted. Observe the follow-up volley as well.
run(fleet,120*20);
assert.ok(fleet.ships.some(s=>s.ally&&s.hp<s.maxHp));
assert.ok(fleet.ships.some(s=>!s.ally&&s.hp<s.maxHp));
const sunk=new Sortie(3);
sunk.carrier.hp=0;
run(sunk,1);
assert.equal(sunk.reason,'味方空母が沈没');
const siege=new Sortie(4);
siege.boss.hp=0;
run(siege,1);
assert.ok(!siege.result);
console.log('Fleet combat, defense failure and fortress objectives passed');
// Check response in both directions, without starting close to either limit.
for(const direction of [-1,1]){
  const g=new Sortie(0);
  g.player.y=510;
  run(g,120*2.3,{y:direction});
  const peak=direction*g.player.pitch;
  assert.ok(peak>1.03&&peak<=Math.PI/3);
  run(g,240);
  assert.equal(direction*g.player.pitch,peak);
  assert.equal(g.pitchRate,0);
}
const recover=new Sortie(0);
run(recover,150,{y:-1});
run(recover,240,{y:1});
assert.ok(recover.player.pitch>0&&!recover.result);
for(const plane of aircraft)for(const thrust of [0,-1]){
  const g=new Sortie(0,undefined,plane);
  run(g,110,{x:.75,y:-.75,thrust});
  assert.ok(Math.abs(g.turn+g.pitchRate)<1e-9);
  const heldPitch=g.player.pitch;
  run(g,250,{thrust});
  assert.equal(g.player.pitch,heldPitch);
}
console.log('Matched yaw/pitch rates, pitch hold, 60 degree limit and dive recovery passed');

assert.equal(aircraft.length,5);
for(const plane of aircraft){
  const g=new Sortie(0,undefined,plane);
  assert.equal(g.player.hp,plane.hp);
  assert.equal(g.player.speed,plane.cruise);
  run(g,1,{fire:true,gun:true});
  assert.equal(g.player.ammo,19);
  assert.ok(g.shots.some(s=>s.kind==='cannon'));
  run(g,210,{x:1,thrust:1});
  assert.ok(g.turn>plane.turn*.96&&g.player.speed>plane.cruise&&g.player.speed<plane.fast);
}
const bomber=new Sortie(3,undefined,aircraft.find(p=>p.id==='b2'));
Object.assign(bomber.player,{y:14,roll:.75});
run(bomber,1);
assert.equal(bomber.reason,'海面に衝突');
console.log('All five airframes, loadouts and flying wing clearance passed');

const {FrameBudget}=require('./src/performance.ts');
const budget=new FrameBudget();
for(let i=0;i<160;i++)budget.sample(.062);
assert.equal(budget.sample(.06),.64);
for(let i=0;i<2200;i++)budget.sample(1/60);
assert.equal(budget.sample(.016),1);
const speeds=[-1,0,1].map(y=>{
  const g=new Sortie(0);
  run(g,146,{y});
  return g.player.speed;
});
assert.ok(speeds[0]>speeds[1]&&speeds[1]>speeds[2]);
const slowTurn=new Sortie(0);
run(slowTurn,400,{x:1,thrust:-1});
assert.ok(slowTurn.stall>.05);
run(slowTurn,170,{thrust:1});
assert.equal(slowTurn.stall,0);
console.log('Climb, dive, stall recovery and adaptive resolution passed');

// Small stick drift should be ignored. Precision mode retains a shallow dive.
const trim=new Sortie(0);
run(trim,80,{x:.09,y:-.095});
assert.equal(trim.player.yaw,0);
assert.equal(trim.player.pitch,0);
run(trim,60,{y:-1,thrust:-1});
run(trim,40,{thrust:-1});
const held=trim.player.pitch;
assert.ok(held<-.08&&held>-.18);
run(trim,220,{thrust:-1});
assert.ok(Math.abs(trim.player.pitch-held)<.001);
assert.ok(trim.player.speed<trim.plane.slow&&trim.stall===0);
const turns=[.3,.65,1].map(sensitivity=>{
  const g=new Sortie(0);
  run(g,80,{x:.5,sensitivity});
  return g.player.yaw;
});
assert.ok(turns[0]<turns[1]&&turns[1]<turns[2]);
console.log('Stick dead zone, adjustable sensitivity and precision trim passed');

const {closest,add,vec}=require('./src/math.ts');
// Contacts are actual mesh intersections, not entry into the old 24 m sphere.
const {airContact}=require('./src/collision.ts');
const collision=new Sortie(0);
const body=collision.entities[0];
Object.assign(body,{x:0,y:205,z:500,yaw:0});
const through=(x,y=0)=>airContact(vec(x,205+y,470),vec(x,205+y,530),body,collision.plane,vec(),0);
assert.equal(through(12),Infinity);
assert.equal(through(0,8),Infinity);
assert.ok(through(1.5)>.3&&through(1.5)<.36);
assert.ok(through(6)<.5); // wing
body.bank=Math.PI/2;
assert.equal(through(6),Infinity);
assert.ok(through(0,-6)<.5);
body.bank=0;
for(const plane of aircraft){
  const contact=airContact(vec(0,205,-40),vec(0,205,40),collision.player,plane,vec(),0);
  assert.ok(contact>0&&contact<1,plane.id);
}
function testShot(x,y,z,vz,vy=0){
  collision.shots.push({pos:vec(x,y,z),dir:vec(0,vy,vz),kind:'fox',speed:600,life:3,smoke:0});
}
testShot(15,205,474,1);
for(let i=0;i<11;i++)collision.projectiles(dt);
assert.equal(body.hp,body.maxHp);
assert.equal(collision.impacts.length,0);
collision.shots=[];
testShot(1.5,205,474,1);
for(let i=0;i<4;i++)collision.projectiles(dt);
assert.equal(body.hp,body.maxHp-1);
const contact=collision.impacts[0];
assert.equal(contact.kind,'hit');
assert.ok(contact.pos.z>489&&contact.pos.z<490);
testShot(0,3,-120,0,-1);
collision.projectiles(dt);
assert.equal(collision.impacts.at(-1).kind,'water');
assert.ok(Math.abs(collision.impacts.at(-1).pos.y)<.01);
testShot(-370,collision.heightAt(-370,500)+3,500,0,-1);
collision.projectiles(dt);
assert.equal(collision.impacts.at(-1).kind,'ground');
for(let i=0;i<120;i++)collision.effects(dt);
assert.equal(collision.impacts.length,0);
const eye=vec(-370,60,0);
Object.assign(body,{x:-370,y:55,z:870});
assert.equal(collision.visible(eye,body),false);
body.y=280;
assert.equal(collision.visible(eye,body),true);
collision.boxes.push({x:-370,z:120,y:125,rx:35,rz:5});
assert.equal(collision.visible(eye,body),false);
console.log('Aircraft skins, banked wings, near misses, impact points and occlusion passed');

// Both missile rails and the cannon should meet the sight on a diving pass.
for(const plane of aircraft)for(const distance of [100,380,790]){
  const g=new Sortie(0,undefined,plane);
  g.heightAt=()=>0;
  g.player.pitch=-Math.atan2(g.player.y,distance);
  g.target=null;
  const {point}=g.aim();
  assert.ok(Math.abs(point.y)<.15&&Math.abs(point.z-distance)<.6);
  g.cannon(dt,true);
  for(let i=0;i<2;i++){
    g.launch(g.player,null,'fox');
    g.player.ammo--;
  }
  for(const shot of g.shots)assert.ok(closest(shot.pos,add(shot.pos,shot.dir,930),point)<.001);
}
// A crossing, descending jet needs lead on both axes.
const lead=new Sortie(0);
const jet=lead.entities[0];
Object.assign(jet,{x:0,y:190,z:650,velocity:vec(140,-35,0)});
lead.target=lead.acquire();
const sight=lead.aim();
assert.ok(sight.assisted&&sight.point.x>70&&sight.point.y<175);
lead.cannon(dt,true);
while(lead.shots.length){
  Object.assign(jet,add(jet,jet.velocity,dt));
  lead.projectiles(dt);
}
assert.equal(jet.hp,jet.maxHp-.125);
lead.heightAt=(_,z)=>z>250&&z<350?400:0;
assert.equal(lead.acquire(),null);
console.log('Weapon convergence, moving intercept and terrain masking passed');

const cues=[];
const battle=new Sortie(3,(id,n,source)=>cues.push({id,time:battle.time,source}));
let firstMissile=Infinity;
for(let i=0;i<120*32;i++){
  battle.step(dt,idle);
  if(battle.shots.some(s=>s.kind==='airMissile'&&s.target===battle.player))firstMissile=Math.min(firstMissile,battle.time);
}
assert.ok(Number.isFinite(firstMissile));
assert.ok(cues.some(c=>c.id==='threat'&&c.time<firstMissile-1));
for(const id of ['airGun','shipGun','salvo','launch'])assert.ok(cues.some(c=>c.id===id&&c.source),id);
assert.ok(cues.some(c=>c.id==='salvo'&&c.source.ally));
assert.ok(battle.entities.some(e=>e.type==='jet'&&e.breakUntil>0));
console.log('Lock warning before launch, evasive breaks and positional combat cues passed');
// A pulse breaks tracking, diverts only guided weapons and cannot auto-repeat.
const flares=new Sortie(0);
const enemy=flares.entities[0];
enemy.tracked=flares.player;enemy.tracking=1.1;enemy.cd=.12;
flares.launch(enemy,flares.player,'airMissile');
flares.launch(enemy,flares.player,'sam');
flares.launch(enemy,flares.player,'gun');
const [air,sam,bullet]=flares.shots;
run(flares,1,{flare:true});
assert.equal(flares.lockedBy.length,0);
assert.equal(enemy.tracking,0);
assert.ok(flares.decoys.includes(air.target)&&flares.decoys.includes(sam.target));
assert.equal(bullet.target,flares.player);
run(flares,320);
assert.equal(flares.decoys.length,0);
run(flares,1,{flare:true});
assert.equal(flares.decoys.length,0);
run(flares,410,{flare:true});
assert.equal(flares.flareCooldown,0);
assert.equal(flares.decoys.length,0);
run(flares,1);
run(flares,1,{flare:true});
assert.equal(flares.decoys.length,8);
console.log('Flare diversion, cooldown and single press passed');
const duel=new Sortie(0);
const shooter=duel.entities[0],wing=duel.allies[0];
assert.ok(shooter.hp>wing.hp&&shooter.hp<wing.hp*1.3);
assert.equal(shooter.r,wing.r);
for(const fighter of [shooter,wing]){
  Object.assign(fighter,{x:0,y:205,z:780,yaw:Math.PI,cd:0,gunWait:0});
  const target=fighter===shooter?duel.player:{...duel.player};
  duel.shots.length=0;
  for(let i=0;i<240;i++){
    const n=duel.shots.length;
    duel.time+=dt;
    duel.engage(fighter,0,target,780,dt);
    assert.ok(duel.shots.length-n<=1);
  }
  assert.equal(duel.shots.filter(s=>s.kind==='airMissile').length,1);
  assert.equal(duel.shots.filter(s=>s.kind==='gun').length,5);
  assert.ok(duel.shots.every(s=>s.ally===!!fighter.ally));
}
const pass=new Sortie(0);
let nearest=Infinity;
for(let i=0;i<120*16;i++){
  pass.step(dt,idle);
  for(const e of pass.entities)if(e.type==='jet'&&e.hp)nearest=Math.min(nearest,len(sub(e,pass.player)));
}
assert.ok(nearest>200);
console.log("Minimum pass separation",Math.round(nearest),"m");
const rocket=new Sortie(0);
rocket.player.yaw=Math.PI;
rocket.launch(rocket.player,null,'fox');
for(let i=0;i<135;i++)rocket.projectiles(dt);
assert.ok(rocket.shots.length&&rocket.trails.length===0);
console.log('Symmetric single missiles, staggered gun bursts, separation and burnout passed');
const {launchInterval,manageCarrier}=require('./src/carrier.ts');
for(const plane of aircraft){
  const sortie=new Sortie(5,undefined,plane);
  const p=sortie.player;
  run(sortie,10);
  assert.equal(sortie.deck,'parked');
  assert.equal(p.z,sortie.carrier.z-102);
  assert.equal(p.speed,0);
  run(sortie,1,{deck:true});run(sortie,760);
  assert.equal(sortie.deck,null);
  assert.ok(p.y>80&&p.z>300);
  run(sortie,1,{deck:true});
  for(let i=0;i<120*60&&!sortie.result&&sortie.deck!=='landed';i++)sortie.step(dt,idle);
  assert.equal(sortie.deck,'landed',plane.id+' assisted landing');
  p.hp=1;p.ammo=0;
  sortie.carrier.hp=9;
  run(sortie,121*6);
  assert.equal(p.hp,plane.hp);
  assert.equal(p.ammo,20);
  assert.ok(sortie.carrier.hp<=9);
  run(sortie,2,{thrust:1});
  assert.equal(sortie.deck,'launch');
}
const landing=new Sortie(3);
Object.assign(landing.player,{x:landing.carrier.x-6,z:landing.carrier.z-112,y:27,speed:83,pitch:-.09});
run(landing,1);
assert.equal(landing.deck,'landed');
const touchdownZ=landing.player.z;
run(landing,1);
assert.ok(landing.player.z>touchdownZ&&landing.player.z-touchdownZ<1);
run(landing,150);
assert.equal(landing.player.speed,0);
const pattern=new Sortie(5);
pattern.deck=null;
const red=pattern.enemyCarrier;
const airborne=()=>pattern.entities.filter(j=>j.type==='jet'&&j.hp).length;
const first=airborne();
pattern.time=red.nextLaunch;
manageCarrier(pattern,red);
assert.equal(airborne(),first+1);
pattern.time=red.nextLaunch-.01;
manageCarrier(pattern,red);
assert.equal(airborne(),first+1);
pattern.time=red.nextLaunch;
manageCarrier(pattern,red);
assert.equal(airborne(),first+2);
pattern.time+=50;
manageCarrier(pattern,red);
assert.equal(airborne(),first+2);
assert.equal(pattern.surface(-481,3618).y,23.5);
assert.equal(pattern.surface(-740,3153).y,27.5);
const raid=new Sortie(5);
raid.time=25;
manageCarrier(raid,raid.carrier);
assert.equal(raid.carrier.lastLaunch,undefined);
raid.deck=null;
for(const a of [raid.carrier,raid.enemyCarrier]){
  const squad=a.ally?raid.allies:raid.entities;
  a.hp-=2;
  const hull=a.hp;
  for(let wave=0;wave<14;wave++){
    for(const jet of squad.filter(j=>j.type==='jet')){jet.hp=0;jet.damagedAt=raid.time}
    raid.time+=25;
    manageCarrier(raid,a);
    assert.equal(squad.filter(j=>j.type==='jet'&&j.hp).length,1);
    assert.equal(a.hp,hull);
    const interval=a.nextLaunch-raid.time;
    assert.ok(interval>=6&&interval<=20);
    manageCarrier(raid,a);
    assert.equal(squad.filter(j=>j.type==='jet'&&j.hp).length,1);
  }
  a.hp=0;
  for(const jet of squad.filter(j=>j.type==='jet'))jet.hp=0;
  raid.time+=100;manageCarrier(raid,a);
  assert.ok(!squad.some(j=>j.type==='jet'&&j.hp));
}
const smoke=new Sortie(5);
const delay=launchInterval(smoke,smoke.enemyCarrier);
smoke.player.hp=1;
assert.ok(launchInterval(smoke,smoke.enemyCarrier)>delay);
for(const e of [smoke.boss,smoke.carrier,smoke.enemyCarrier,smoke.allies[0],smoke.entities.find(e=>e.type==='jet')])e.hp=e.maxHp*.35;
smoke.effects(dt);
assert.ok(smoke.smoke.length>=6);
assert.ok(smoke.entities.filter(e=>e.site==='battery').length>=4);
assert.equal(smoke.ships.filter(e=>e.moored).length,3);
assert.equal(smoke.heightAt(800,3380),0);
assert.equal(smoke.heightAt(-1008,3560),9);
console.log('Deck launch, manual and assisted landings, aircraft repairs, reinforcements, hull damage and smoke passed');

// Head-on and oblique missile interception, including same-side protection.
const {intercept,navalActions}=require('./src/naval.ts');
const defense=new Sortie(3);
defense.launch(vec(23,201,510),defense.player,'airMissile');
assert.ok(defense.aim().intercept);
defense.cannon(dt,true);
for(let i=0;i<60;i++)defense.projectiles(dt);
assert.equal(defense.intercepts,1);
assert.equal(defense.shots.length,0);
assert.equal(defense.impacts[0].kind,'intercept');
assert.equal(defense.player.hp,defense.plane.hp);
const passThrough=new Sortie(0);
passThrough.shots=[
  {pos:vec(0,100,3),dir:vec(0,0,-1),kind:'fox',speed:565,life:1,smoke:0},
  {pos:vec(0,100,-3),dir:vec(0,0,1),kind:'cannon',speed:1150,life:1,smoke:0}
];
intercept(passThrough,dt);
assert.ok(passThrough.shots.every(s=>s.life));
passThrough.shots[0].kind='sam';
passThrough.shots[0].pos.x=6;
intercept(passThrough,dt);
assert.ok(passThrough.shots.every(s=>s.life));
passThrough.shots[0].pos.x=0;
intercept(passThrough,dt);
assert.equal(passThrough.intercepts,1);

const channel=new Sortie(6);
for(const side of [channel.entities,channel.allies]){
  assert.equal(side.filter(e=>e.type==='ship').length,13);
  assert.equal(side.filter(e=>e.type==='jet'&&e.hp).length,10);
  for(const site of ['battery','fortress'])assert.equal(side.filter(e=>e.site===site).length,4);
}
assert.equal(channel.objectives.length,3);
assert.ok(channel.objectives.includes(channel.enemyCarrier));
assert.equal(channel.heightAt(0,1800),0);
assert.equal(channel.heightAt(-1800,1320),72);
assert.equal(channel.heightAt(1800,1320),72);
const escort=channel.ships.find(e=>e.ally&&!e.primary);
const startZ=escort.z;
escort.salvo=0;
channel.shots.push({pos:vec(escort.x,20,startZ+382),dir:vec(0,0,-1),kind:'naval',speed:205,life:2,smoke:0,target:escort});
navalActions(channel,escort,0,dt);
assert.ok(channel.shots.some(s=>s.ally&&s.kind==='naval'));
assert.ok(channel.shots.some(s=>s.ally&&s.ciws));
assert.ok(escort.dodge>channel.time&&escort.z>startZ);
let defended=false;
for(let i=0;i<120*36;i++){
  channel.time+=dt;
  for(const [j,e] of channel.units.entries())if(e.hp&&(e.type==='ship'||e.site==='battery'))navalActions(channel,e,j,dt);
  channel.projectiles(dt);
  if(i<80&&channel.impacts.some(s=>s.kind==='intercept'))defended=true;
}
assert.ok(defended);
assert.ok(channel.ships.some(e=>e.hp&&e.ally&&e.z>1800));
assert.ok(channel.ships.some(e=>e.hp&&!e.ally&&e.z<1800));
assert.ok(channel.ships.every(e=>!channel.heightAt(e.x,e.z)));
assert.ok(channel.ships.some(e=>e.hp<e.maxHp));
console.log('Strait crossings, fire while defending, CIWS and player interceptions passed');
for(const side of [channel.allies,channel.entities]){
  const hulls=side.filter(e=>e.type==='ship');
  assert.ok(hulls.reduce((n,e)=>n+e.hp,0)>.7*hulls.reduce((n,e)=>n+e.maxHp,0));
  assert.ok(side.some(e=>e.site==='fortress'&&e.hp<e.maxHp));
  assert.ok(side.some(e=>e.site==='battery'&&e.hp<e.maxHp));
  const front=hulls.filter(e=>e.screen),rear=hulls.filter(e=>e.commandShip);
  const position=group=>group.reduce((n,e)=>n+e.z*(e.ally?1:-1),0)/group.length;
  assert.ok(position(front)>position(rear)+500);
}
const orders=new Sortie(6);
orders.focus=orders.entities.find(e=>e.site==='fortress');
const pair=orders.ships.filter(o=>o.ally&&o.screen).slice(0,2);
for(const e of pair){e.salvo=0;navalActions(orders,e,0,dt)}
assert.equal(orders.shots.filter(s=>s.target===orders.focus).length,1);
console.log('Fleet spacing, shore strikes, coordinated salvos and opening attrition passed');

// A detached pair must break the pursuit and fly back under their own power.
const remote=new Sortie(0);
const pairAtRange=[remote.entities[0],remote.allies[0]];
for(const [i,o] of pairAtRange.entries())Object.assign(o,{x:4700+i*600,z:900,yaw:Math.PI/2});
for(let i=0;i<34*30;i++){
  remote.time+=1/30;remote.squadron(1/30);
  if(!i)assert.ok(pairAtRange.every(o=>o.x>4700));
}
for(const o of pairAtRange)assert.ok(Math.hypot(o.x,o.z-remote.sector.z)<2200);
const completionCues=[];
const continued=new Sortie(3,id=>completionCues.push(id));
continued.enemyCarrier.hp=0;
const survivor=continued.entities.find(o=>o.type==='jet'&&o.hp);
const initialZ=survivor.z;
continued.launch(continued.player,null,'fox');
const round=continued.shots[0];
continued.step(dt,idle);
assert.ok(continued.objectivesMet&&continued.shots.includes(round));
assert.equal(continued.returnPoint,continued.carrier);
continued.step(dt,{...idle,deck:true,fire:true,x:1});
assert.equal(continued.deck,null);
assert.ok(continued.turn>0&&survivor.z!==initialZ&&continued.player.ammo===19);
assert.equal(continued.result,undefined);
assert.equal(completionCues.filter(id=>id==='objective').length,1);
continued.carrier.hp=0;
continued.step(dt,idle);
assert.equal(continued.result,'loss');
const beacon=new Sortie(0);
beacon.entities.forEach(o=>o.hp=0);
beacon.step(dt,idle);
assert.ok(beacon.objectivesMet&&!beacon.result);
Object.assign(beacon.player,{...beacon.beacon,x:181});
beacon.step(dt,idle);
assert.equal(beacon.result,undefined);
beacon.player.x=179;
beacon.step(dt,idle);
assert.equal(beacon.result,'win');
console.log('Combat, player control, carrier loss and manual extraction after objectives passed');
{
// A crossing target must initially pull the track behind its current
// position. Both axial passes should stay on the sight line.
for(const yaw of [0,Math.PI/2,Math.PI]){
  const g=new Sortie(0),jet=g.entities[0];
  g.units.forEach(o=>o.hp=0);
  Object.assign(jet,{hp:3,x:0,y:205,z:980,yaw,pitch:0,velocity:vec(130*Math.sin(yaw),0,130*Math.cos(yaw))});
  g.launch(g.player,jet,'fox');
  const missile=g.shots[0],initial=missile.speed;
  for(let n=0;g.shots.length&&n<600;n++){
    jet.x+=jet.velocity.x*dt;jet.z+=jet.velocity.z*dt;g.projectiles(dt);
    if(n===42){
      assert.ok(missile.speed>initial);
      if(yaw===Math.PI/2)assert.ok(missile.dir.x<0&&jet.x>0);
      else assert.ok(Math.abs(missile.dir.x)<.01);
    }
  }
  assert.equal(jet.hp,2);
}
const rails=new Sortie(0);
rails.player.roll=.55;
rails.launch(rails.player,null,'fox');rails.launch(rails.player,null,'fox');
const [leftRail,rightRail]=rails.shots;
assert.ok(leftRail.pos.x<0&&rightRail.pos.x>0&&leftRail.pos.y>rightRail.pos.y);
const sounds=[];
const incoming=new Sortie(0,id=>sounds.push([id,incoming.time]));
incoming.launch(vec(0,201,-780),incoming.player,'airMissile');
for(let i=0;i<480;i++){incoming.time+=dt;incoming.projectiles(dt)}
const beeps=sounds.filter(([id])=>id==='incoming').map(([,t])=>t);
assert.ok(beeps.length>=5&&beeps[1]-beeps[0]>beeps.at(-1)-beeps.at(-2));
for(const cue of ['flyby','missileHit'])assert.equal(sounds.filter(([id])=>id===cue).length,1);
assert.equal(incoming.player.hp,incoming.plane.hp-1);
assert.equal(incoming.strike,undefined);
console.log('Tail chase, axial passes, banked release, accelerating alarm and impact passed');
}
{
  const base=require('./src/base.js');
  Object.assign(base.stock,{missiles:4,bullets:200});
  Object.assign(base.kit('falcon'),{paint:1,wing:true,part:3});
  assert.equal(base.role('二等兵'),'第一航空機動隊要撃機後席員');
  assert.equal(base.role('中尉'),'第一航空機動隊編隊長');
  assert.equal(base.role('少将'),'空軍司令部参謀長');
  assert.ok(base.allocate('falcon','ammo',3));
  assert.ok(!base.allocate('f35','ammo',2));
  assert.ok(base.allocate('falcon','ammo',2));
  assert.ok(base.allocate('falcon','bullets',8));
  assert.ok(!base.allocate('falcon','bullets',-1));
  assert.deepEqual(base.stock,{missiles:2,bullets:192});
  const practice=new Sortie(0);
  base.equip(practice);
  assert.equal(practice.plane.hp,aircraft[0].hp);
  assert.equal(practice.player.ammo,20);
  assert.equal(practice.paint,1);
  assert.deepEqual(base.stock,{missiles:2,bullets:192});
  const live=new Sortie(0);
  assert.equal(base.equip(live,undefined,true),true);
  assert.equal(base.issue(live),false);
  assert.equal(base.loadout('falcon').ammo,0);
  assert.deepEqual(base.stock,{missiles:2,bullets:192});
  for(let i=0;i<480;i++)live.step(dt,{...idle,gun:true,fire:true});
  assert.deepEqual(live.rounds,[8,2]);
  assert.equal(live.player.ammo,0);
  assert.equal(live.gunAmmo,0);
  const unowned=new Sortie(0,undefined,aircraft[2]);
  assert.equal(base.issue(unowned),false);
  const patrol=new Sortie(7);
  assert.ok(base.equip(patrol,undefined,true));
  assert.equal(patrol.player.ammo,20);
  assert.equal(base.equip(new Sortie(7),undefined,true),false);
  assert.ok(base.allocate('falcon','ammo',2));
  const retry=new Sortie(7);
  assert.ok(base.equip(retry,undefined,true));
  assert.equal(retry.player.ammo,2);
  assert.equal(base.loadout('falcon').ammo,0);
  assert.ok(base.beginBattle(practice));
  assert.equal(base.fuel().value,5);
  assert.ok(base.beginBattle(retry));
  assert.equal(base.fuel().value,4);
  retry.player.ammo=1;
  retry.result='win';
  assert.match(base.reward(retry),/初回/);
  assert.equal(base.firstBonus(7),0);
  assert.equal(base.loadout('falcon').ammo,1);
  assert.equal(base.fuel().value,5);
  assert.ok(retry.newMedals.includes('南部海岸防衛章'));
  console.log('Shared stock, purchase requirement, training and limited ammunition passed');
}
{
  const {units,positions,posting,formation,command,issueOrder,deploy,rosters,takeOffice,sortieRoster}=require('./src/organization.js');
  for(const u of units){
    const cards=rosters(u.id);
    assert.ok(cards.every(card=>card.roles.length),u.name);
    const own=cards.filter(card=>card.unit===u).flatMap(card=>card.roles.map(r=>r.grade+'@'+r.key)).sort();
    const expected=Array.from({length:19},(_,g)=>positions(g).filter(p=>p.unit===u).map(p=>g+'@'+p.key)).flat().sort();
    assert.deepEqual(own,expected,u.name);
  }
  const guard={xp:4950,branch:'land',team:{pilot:0}};
  assert.ok(!takeOffice(guard,14,'30-0'));
  assert.ok(!takeOffice(guard,10,'4-0'));
  assert.ok(takeOffice(guard,10,'25-1'));
  assert.equal(guard.selectedGrade,10);
  assert.equal(posting(guard,10).title,'近衛師団警備中隊長');
  assert.ok(takeOffice(guard,13,'25-0'));
  assert.equal(guard.selectedGrade,undefined);
  assert.ok(command(guard,13,25).editable);
  assert.ok(issueOrder(guard,13,25,[2]));
  const patrolAccount={xp:18200,branch:'sea',team:{pilot:0}};
  assert.ok(issueOrder(patrolAccount,18,22,[2]));
  assert.ok(issueOrder(patrolAccount,18,11,[3]));
  const coastal=new Sortie(7);
  deploy(coastal,patrolAccount,18,true);
  assert.equal(coastal.allies.filter(e=>e.type==='ship').length,2);
  assert.equal(coastal.allies.filter(e=>e.type==='jet').length,3);
  assert.deepEqual(coastal.friendlyRoster.map(o=>o.id),[11,22]);
  const lineup=sortieRoster(guard,13);
  assert.equal(lineup.length,20);
  assert.equal(lineup.find(v=>v.id===25).size,2);
  const live=new Sortie(6);
  deploy(live,guard,13,true);
  assert.deepEqual(live.friendlyRoster,lineup);
  for(const v of lineup)assert.ok(live.allies.filter(e=>e.hp&&e.unitId===v.id).length<=v.size);
  assert.equal(units.length,34);
  for(const u of units){
    assert.ok(u.parent===null?u.id===0:u.parent<u.id);
    assert.ok(positions(u.grade).some(p=>p.unit.id===u.id));
  }
  for(let g=0;g<19;g++){
    const posts=positions(g);
    assert.ok(posts.every(p=>!/[・•]/.test(p.title)));
    assert.ok(posts.length>=2);
    assert.equal(new Set(posts.map(p=>p.title)).size,posts.length);
    for(const p of posts)assert.equal(posting({posts:{[g]:p.key}},g).title,p.title);
  }
  assert.equal(new Set(Array.from({length:10},(_,g)=>posting({},g).title)).size,10);
  assert.equal(posting({branch:'sea'},15).title,'海軍司令部参謀長');
  for(const branch of ['air','sea','land']){
    for(let grade=0;grade<=18;grade++){
      const choices=positions(grade,branch);
      assert.ok(choices.length>0,branch+' '+grade);
      assert.ok(choices.every(p=>p.unit.branch===(grade>=17?'joint':branch)));
      const account={branch,posts:{[grade]:'4-0'},postUnit:4};
      assert.ok(choices.some(p=>p.key===posting(account,grade).key));
    }
  }
  assert.ok(!issueOrder({branch:'sea',posts:{10:'4-0'}},10,4,[3]));
  const {sites}=require('./src/sites.js');
  assert.deepEqual(sites.flatMap(s=>s.ids).sort((a,b)=>a-b),units.map(u=>u.id));
  const sub=id=>units.filter(u=>u.parent===id).map(u=>u.name);
  assert.deepEqual(sub(2),['中央航空連隊','第一航空連隊','第二航空連隊']);
  assert.deepEqual(sub(13),['中央艦隊','北海艦隊','南海艦隊']);
  assert.deepEqual(sub(17),['第一区艦隊','第二区艦隊']);
  assert.equal(posting({branch:'land',posts:{15:'28-0'}},15).title,'東部方面総監');
  assert.equal(posting({branch:'land',posts:{15:'24-0'}},15).title,'中央総隊司令官');
  assert.deepEqual(sub(23),['中央総隊','東部方面隊','西部方面隊']);
  assert.deepEqual(sub(24),['近衛師団','特殊作戦隊','補給作戦隊']);
  for(const [branch,count] of [['air',7],['sea',6],['land',7]]){
    const leaves=units.filter(u=>u.branch===branch&&!sub(u.id).length);
    assert.equal(leaves.length,count);
    for(const u of leaves){
      const a={branch,posts:{[u.grade]:u.id+'-0'}};
      assert.ok(command(a,u.grade,u.id).editable);
      assert.ok(!command(a,u.grade-1,u.id).editable);
    }
  }
  assert.equal(posting({branch:'sea',posts:{13:'15-0'}},13).title,'機動艦隊空母艦長');
  assert.equal(posting({branch:'land',posts:{10:'29-1'}},10).title,'第一師団高射中隊長');
  assert.equal(posting({branch:'land',posts:{11:'29-0'}},11).title,'第一師団歩兵大隊長');
  assert.equal(posting({branch:'land',posts:{13:'25-0'}},13).title,'近衛師団長');
  const v2={branch:'land',postUnit:27,servicePosts:{land:{11:'27-0'},sea:{12:'15-0'}},
    forces:{structure:2,air:72,sea:36,land:48,budget:10000,orders:{
      0:[4000,3500,2500],13:[15,14,6],14:[2,3,10],18:[2,3,9],22:[4,2],
      25:[12,18,18],26:[6,4,2],30:[2,6,10],34:[2,6,10],32:[3]}}};
  assert.deepEqual(command(v2,11,28).amounts,[8,10]);
  assert.deepEqual(command(v2,11,29).amounts,[5]);
  assert.deepEqual(command(v2,11,13).amounts,[6,15,14]);
  assert.equal(v2.servicePosts.sea[12],'18-0');
  assert.equal(v2.postUnit,25);
  assert.equal(v2.forces.structure,3);
  const prior={posts:{16:'23-0',10:'18-0'},postUnit:18,forces:{budget:10000,air:72,sea:36,land:48,
    orders:{0:[4000,3500,2500],2:[32,20,20],13:[15,10,10],14:[3,12],17:[6,4],20:[6,4],
      23:[16,20,12],24:[8,8],27:[12,8],30:[6,6]}}};
  assert.deepEqual(command(prior,16,23).amounts,[12,16,20]);
  assert.ok(command(prior,16,23).editable);
  assert.equal(posting(prior,10).title,'陸戦隊陸戦中隊長');
  assert.equal(command(prior,10,16).limit,6);
  const legacy={activeUnit:4,formations:{4:{size:2,position:1,reserve:0}}};
  assert.equal(formation(legacy,10).squad,'第一航空機動隊');
  assert.equal(formation(legacy,9).size,2);
  const a={posts:{18:'0-0',16:'2-0',13:'3-0',10:'4-0'},team:{pilot:0}};
  // Highest achieved rank applies even with a junior grade selected.
  const junior={branch:'air',xp:4950,posts:{3:'5-0',13:'3-0'}};
  assert.ok(issueOrder(junior,3,4,[5]));
  assert.ok(issueOrder(junior,3,5,[6]));
  assert.ok(!issueOrder(junior,3,3,[12,12,8]));
  assert.ok(!issueOrder(junior,3,16,[1]));
  assert.ok(issueOrder(junior,13,3,[12,12,8]));
  assert.ok(!issueOrder(junior,13,7,[10,10]));
  assert.ok(!issueOrder(junior,3,2,[32,20,20]));
  junior.xp=18200;
  assert.ok(issueOrder(junior,3,16,[2]));
  assert.ok(!command(junior,3,1).editable);
  assert.ok(command(junior,3,0).editable);
  junior.xp=210;
  assert.ok(!issueOrder(junior,3,4,[3]));
  assert.ok(issueOrder(a,18,2,[32,20,20]));
  assert.ok(!issueOrder(a,16,0,[3000,3000,4000]));
  assert.ok(!issueOrder(a,10,5,[1]));
  assert.ok(!issueOrder(a,9,4,[1]));
  assert.ok(!issueOrder(a,18,0,[5000,3000,3000]));
  assert.ok(issueOrder(a,18,0,[25,45,30]));
  assert.equal(command(a,16,2).limit,72);
  assert.ok(!issueOrder(a,16,2,[33,20,20]));
  assert.ok(issueOrder(a,16,2,[20,15,15]));
  assert.ok(issueOrder(a,13,3,[6,8,6]));
  assert.ok(!issueOrder(a,10,4,[7]));
  assert.ok(issueOrder(a,10,4,[5]));
  const {completeExercise}=require('./src/strength.js');
  const {recordTrack}=require('./src/wing.ts');
  const options={mission:'護衛',stance:'慎重',shape:'横隊',reinforce:'半数損失時'};
  const assigned=command(a,10,4);
  a.forces.matrices={4:[[1],[0],[0],[0],[0]]};
  a.forces.tactics={4:options};
  assert.equal(formation(a,10).size,5);
  assert.ok(!a.forces.matrices);
  const wing=new Sortie(0);
  deploy(wing,a,10);
  assert.equal(wing.allies.filter(e=>e.type==='jet'&&e.hp).length,5);
  assert.deepEqual(wing.wingOrders,options);
  const active=wing.allies.filter(e=>e.type==='jet'&&e.hp);
  assert.deepEqual(assigned.available,assigned.pool.map((_,i)=>active.filter(e=>e.equipment===i).length));
  recordTrack(wing);
  active[0].hp--;
  completeExercise(a,wing);
  assert.equal(a.forces.exercise.track[0].length,6);
  assert.equal(formation(a,10).size,5); // One ready reserve fills the opening.
  assert.ok(issueOrder(a,10,4,[6]));
  assert.equal(formation(a,10).size,5);
  assert.ok(issueOrder(a,10,4,[5]));
  assert.equal(command(a,10,3).ready.reduce((n,x)=>n+x),19);
  a.forces.repairs[4].until=Date.now()-1;
  assert.equal(formation(a,10).size,5);
  assert.ok(!issueOrder(a,18,0,[0,0,0]));
  assert.ok(issueOrder(a,18,0,[0,100,0]));
  assert.equal(command(a,10,4).amounts[0],5);
  for(const id of [2,13,23])assert.ok(issueOrder(a,18,id,[0,0,0]));
  assert.equal(command(a,10,4).amounts[0],0);
  const empty=new Sortie(6);
  deploy(empty,a,10);
  assert.equal(empty.allies.filter(e=>e.type==='jet'||e.type==='sam').length,0);
  assert.deepEqual(empty.ships.filter(e=>e.ally),[empty.carrier]);
  assert.ok(issueOrder(a,18,0,[40,35,25]));
  assert.ok(issueOrder(a,18,2,[20,15,15]));
  assert.equal(command(a,10,4).amounts[0],5);
  assert.ok(issueOrder(a,10,4,[0]));
  assert.equal(formation(a,10).size,0);
  assert.ok(!issueOrder({posts:{18:'0-1'}},18,0,[1,2,3]));
  console.log('Organization, rank selection and legacy formations passed');
}
{
  const {consume,fuelStatus,interval,highestGrade,migrateGrade,startDuty,finishDuty,serviceStatus,servicing}=require('./src/progression.js');
  const a={forces:{},xp:6500};
  migrateGrade(a);assert.equal(highestGrade(a),13);
  assert.equal(highestGrade({xp:320}),4);
  for(let i=0;i<5;i++)assert.ok(consume(a,i*12000));
  assert.ok(!consume(a,interval-1));
  assert.equal(fuelStatus(a,interval).value,1);
  assert.equal(fuelStatus(a,interval*5).value,5);
  a.cheats=a.unlimitedFuel=true;
  assert.ok(consume(a,interval*6));assert.equal(a.fuel.value,5);
  const sortie={limited:true,plane:{id:'falcon'},allies:[{hp:2,unitId:11},{hp:1,unitId:22},{hp:0,unitId:22}]};
  for(let i=1;i<=5;i++){
    startDuty(a,sortie);
    assert.equal(finishDuty(a,1000*i),i===5?3:0);
    assert.equal(finishDuty(a,1000*i),0);
  }
  assert.equal(serviceStatus(a,'falcon',5000).wait,interval);
  assert.equal(servicing(a.forces,22,5000).length,1);
  assert.equal(servicing(a.forces,11,interval+5000).length,0);
  assert.equal(serviceStatus(a,'falcon',interval+5000).wait,0);
  console.log('Fuel, progressive grades and service rotation passed');
}
{
  const {expedite,repairPrice,finishDuty,interval}=require('./src/progression.js');
  const a={maintenance:{falcon:{uses:4}},forces:{funds:{air:repairPrice-1}},duty:{id:'falcon',dispatched:{11:1}}};
  const battle={player:{hp:0},allies:[{unitId:11,losses:1}]};
  assert.equal(finishDuty(a,1000,battle),2);
  const item=a.maintenance.falcon;
  assert.equal(item.until,1000+interval+300000);
  assert.equal(a.forces.service[11][0].until,301000);
  assert.ok(!expedite(a,[item],1001));
  a.forces.funds.air++;
  assert.ok(expedite(a,[item],1001));
  assert.equal(item.until,0);assert.equal(a.forces.funds.air,0);
  assert.ok(!expedite(a,[item],1002));
  const {strengthReport}=require('./src/report.js');
  const {reserveFlight,coordinate}=require('./src/battle.ts');
  const jet={x:0,y:170,z:0,hp:1,maxHp:5,type:'jet',ally:true,losses:1};
  const g={allies:[jet],player:{hp:1},objectives:[],shots:[],time:50,carrier:{hp:1,x:0,z:0},wingOrders:{},lockedBy:[{x:10,y:160,z:0}]};
  assert.equal(coordinate(g,jet,null,900),g.lockedBy[0]);
  assert.ok(reserveFlight(g,jet,0,.01));
  assert.equal(jet.hp,0);
  assert.equal(strengthReport(g)[0].back,1);
  assert.equal(strengthReport(g)[0].lost,1);
  jet.hp=5;jet.retreat=0;jet.endurance=0;g.objectives=[jet];
  assert.ok(!reserveFlight(g,jet,0,.01));
  console.log('Emergency repairs, wing cover, withdrawal and replacement accounting passed');
}
{
  const {holdings,issueOrder,command}=require('./src/organization.js');
  const {totalFunds,credit,spend,procure}=require('./src/treasury.js');
  const {census}=require('./src/arsenal.js');
  const a={cash:5000000000003,branch:'air',xp:18200};
  holdings(a);holdings(a);
  assert.equal(totalFunds(a),5000000000003);
  assert.ok(issueOrder(a,18,0,[0,75,25]));
  assert.deepEqual(credit(a,100),[0,75,25]);
  assert.equal(totalFunds(a),5000000000103);
  assert.ok(!procure(a,'sea',1,14));
  assert.ok(procure(a,'air',3,18));
  assert.equal(totalFunds(a),4970000000103);
  assert.ok(spend(a,'air',a.forces.funds.air));
  assert.ok(!procure(a,'air',1,18));
  assert.equal(command(a,18,2).limit,75);
  a.forces.service={11:[{uses:0,until:Date.now()+60000}]};
  a.duty={dispatched:{11:3}};
  assert.deepEqual(census(a,18,'air').counts,[68,3,1,3]);
  assert.ok(!issueOrder(a,18,10,[0,10]));
  console.log('Budget migration, branch purchases and exclusive readiness states passed');
}

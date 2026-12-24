'use strict';
const assert = require('node:assert/strict');
const {Sortie,aircraft}=require('./src/sortie.ts');
const {sub,len,clamp,aimAngle,wrap}=require('./src/math.ts');
const idle={x:0,y:0,fine:0,thrust:0,fire:false};
const dt=1/120;

// Fly each route through the ordinary steering and weapon inputs.
for(const plane of aircraft)for(let level=0;level<5;level++){
  const g=new Sortie(level,undefined,plane);
  let target;
  while(!g.result&&g.time<100){
    const p=g.player;
    if(!target?.hp){
      target=g.objectives.filter(e=>e.hp).sort((a,b)=>len(sub(a,p))-len(sub(b,p)))[0];
    }
    const x=clamp(wrap(aimAngle(p,target)-p.yaw)*4,-1,1);
    const y=clamp((Math.max(level===3?265:150,target.y+75)-p.y)/Math.max(320,len(sub(target,p)))*1.7,-1,1);
    const fire=g.target&&g.target.hp>g.shots.filter(s=>s.target===g.target).length;
    const gun=plane.id==='zero';
    g.step(dt,{...idle,x,y,fire,gun,thrust:gun&&level===1?1:0});
  }
  assert.equal(g.result,'win');
  assert.ok(g.objectives.every(e=>e.hp===0));
  assert.ok(g.kills>0);
  if(plane.id==='falcon')assert.ok(g.best>=2);
  if(level===0)assert.equal(g.kills+g.assists,6);
  if(level===3)assert.ok(g.carrier.hp>0);
  if(level===4)assert.equal(g.objectives.length,4);
  const time=g.time;
  g.step(dt,idle);
  assert.equal(g.time,time);
  console.log(plane.name,'Mission',level+1,'passed',g.kills,'kills in',time.toFixed(1),'s');
}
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
run(fleet,120*14);
assert.ok(fleet.ships.some(s=>s.ally&&s.hp<s.maxHp));
assert.ok(fleet.ships.some(s=>!s.ally&&s.hp<s.maxHp));
fleet.carrier.hp=0;
run(fleet,1);
assert.equal(fleet.reason,'味方空母が沈没');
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
  run(g,24);
  const early=direction*g.player.pitch;
  assert.ok(early<peak&&early>peak*.9);
  run(g,120);
  assert.ok(direction*g.player.pitch>0&&direction*g.player.pitch<peak*.49);
  run(g,240);
  assert.ok(Math.abs(g.player.pitch)<.02);
}
const recover=new Sortie(0);
run(recover,150,{y:-1});
run(recover,165,{y:1});
assert.ok(recover.player.pitch>0&&!recover.result);
console.log('60 degree pitch, gradual leveling and dive recovery passed');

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

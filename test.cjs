'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {Sortie,sub,len,clamp,aimAngle,wrap}=vm.runInNewContext(
  fs.readFileSync(__dirname+'/src/sortie.js','utf8')+'\n;({Sortie,sub,len,clamp,aimAngle,wrap})'
);
const idle={x:0,y:0,fine:0,thrust:0,fire:false};
const dt=1/120;

// Fly each route through the ordinary steering and weapon inputs.
for(let level=0;level<3;level++){
  const g=new Sortie(level);
  let target;
  while(!g.result&&g.time<65){
    const p=g.player;
    if(!target?.hp){
      target=g.boss||g.entities.filter(e=>e.hp).sort((a,b)=>len(sub(a,p))-len(sub(b,p)))[0];
    }
    const x=clamp(wrap(aimAngle(p,target)-p.yaw)*4,-1,1);
    const y=clamp((target.y-p.y)/Math.max(320,len(sub(target,p)))*1.7,-1,1);
    const fire=g.target&&g.target.hp>g.shots.filter(s=>s.target===g.target).length;
    g.step(dt,{...idle,x,y,fire});
  }
  assert.equal(g.result,'win');
  if(!level)assert.equal(g.kills,6);
  else {
    assert.equal(g.boss.hp,0);
    assert.ok(g.kills<g.entities.length);
  }
  assert.ok(g.best>=2);
  const time=g.time;
  g.step(dt,idle);
  assert.equal(g.time,time);
  console.log('Mission',level+1,'passed',g.kills,'kills in',time.toFixed(1),'s');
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
assert.equal(gun.trails.length,0);
const before=gun.heat;
gun.step(dt,{...idle,gun:true,fire:true});
assert.ok(gun.heat<before&&gun.player.ammo===19);
for(let i=0;i<240;i++)gun.step(dt,idle);
assert.ok(!gun.hot&&gun.heat===0);
const dive=new Sortie(0);
for(let i=0;i<540;i++)dive.step(dt,{...idle,y:-1,thrust:1});
assert.equal(dive.player.y,28);
assert.equal(dive.player.speed,350);
assert.ok(Math.abs(dive.player.pitch)<.01&&dive.boost>.95);
console.log('Cannon, cooldown, boost and dive recovery passed');
const ridge=new Sortie(0);
ridge.heightAt=(x,z)=>z>=50?238:0;
ridge.step(dt,{...idle,y:-1});
assert.ok(ridge.player.y>238);
for(let i=0;i<120;i++)ridge.step(dt,{...idle,y:-1});
assert.ok(ridge.player.y>=266);
console.log('Terrain clearance passed');

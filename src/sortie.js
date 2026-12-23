'use strict';
const missions = [
  ['沿岸迎撃戦','敵機と沿岸SAMを全滅'],
  ['港湾強襲','主艦オケアノスを撃沈'],
  ['山岳司令部','司令本部バスティオンを破壊']
];
const rules = {hp:3, ammo:20, refill:3, cooldown:.42, damage:1, combo:4, range:1500, safe:2.3,
  gunInterval:1/18,gunSpeed:1150,gunRange:930,gunDamage:.125};
const {sin,cos,atan2,hypot,abs,min,max,sqrt,PI}=Math;
const clamp=(x,l,h)=>min(h,max(l,x));
const wrap=a=>atan2(sin(a),cos(a));
const vec=(x=0,y=0,z=0)=>({x,y,z});
const sub=(a,b)=>vec(a.x-b.x,a.y-b.y,a.z-b.z);
const add=(a,b,k=1)=>vec(a.x+b.x*k,a.y+b.y*k,a.z+b.z*k);
const dot=(a,b)=>a.x*b.x+a.y*b.y+a.z*b.z;
const len=a=>hypot(a.x,a.y,a.z);
const norm=a=>add(vec(),a,1/(len(a)||1));
const forward=(yaw,pitch=0)=>vec(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
const aimAngle=(a,b)=>atan2(b.x-a.x,b.z-a.z);
function closest(a,b,p){
  const d=sub(b,a);
  return len(sub(add(a,d,clamp(dot(sub(p,a),d)/(dot(d,d)||1),0,1)),p));
}
class Sortie {
  constructor(level,sound=()=>{}){
    this.level=level;
    this.sound=sound;
    this.player={...vec(0,205,0),yaw:0,pitch:0,roll:0,speed:172,hp:rules.hp,ammo:rules.ammo};
    this.time=this.combo=this.best=this.kills=this.next=this.safe=this.refill=this.flash=0;
    this.last=-100;
    this.entities=[];
    this.shots=[];
    this.sparks=[];
    this.wrecks=[];
    this.trails=[];
    this.camYaw=this.camPitch=this.camRoll=0;
    this.heat=this.gunDelay=this.boost=this.kick=0;
    this.hot=false;
    const enemy=(type,name,x,y,z,hp=1,primary=false)=>{
      const i=this.entities.length;
      const e={...vec(x,y,z),type,name,hp,maxHp:hp,primary,yaw:PI,cd:4+i*.95,hit:0,r:{jet:24,sam:25,ship:56,hq:70}[type]};
      if(type==='sam')e.cd=4+i%3;
      this.entities.push(e);
      if(primary)this.boss=e;
    };
    if(level===1){
      enemy('ship','オケアノス',1670,15,2810,4,true);
      enemy('ship','ヒュドラ',1170,12,2690,2);
      enemy('ship','ネレウス',1830,12,2240,2);
    }
    if(level===2)enemy('hq','バスティオン',-2110,78,3670,5,true);
    const formation=[
      [[-80,209,850],[170,245,1100],[-880,160,1510],[1025,220,1790]],
      [[-420,275,1130],[280,215,1020],[1260,250,1960],[420,200,2400]],
      [[-420,280,1050],[390,260,1140],[-950,320,2640],[-1920,315,3270]]
    ][level];
    formation.forEach(([x,y,z],i)=>{
      enemy('jet','敵戦闘機 0'+(i+1),x,y,z);
      this.entities.at(-1).yaw=PI+(i%2?.55:-.55);
    });
    const sites=[[[-1240,1980],[1490,2390]],[[260,1540],[1300,1730]],[[-730,1610],[430,1720],[-1220,3030],[-2040,2800]]][level];
    sites.forEach(([x,z],i)=>enemy('sam','SAM 0'+(i+1),x,level===2?48:16,z));
    this.target=this.acquire();
  }
  acquire(){
    const p=this.player,f=forward(p.yaw,p.pitch);
    let pick=null,score=-Infinity;
    for(const e of this.entities){
      const d=sub(e,p),r=len(d),a=dot(f,d)/r;
      if(!e.hp||r>rules.range||a<.84)continue;
      const inbound=this.shots.filter(s=>s.target===e).length;
      const s=a-r*.000027+(e===this.target?.018:0)+(e.primary?.026:0)-(inbound>=e.hp?.17:0);
      if(s>score){score=s;pick=e}
    }
    return pick;
  }
  burst(pos,count,size,color){
    for(let i=0;i<count;i++){
      const r=Math.random;
      this.sparks.push({pos:vec(pos.x,pos.y,pos.z),v:vec(r()-.5,r()-.32,r()-.5),life:.36+r()*.86,size:size*(.3+r()),color:i%3?color:'#343841'});
    }
  }
  hit(e,damage=rules.damage){
    e.hp=max(0,e.hp-damage);
    e.hit=.23;
    this.burst(e,e.hp?6:26,e.hp?7:23,'#ffae39');
    if(e.hp){this.sound('hit');return}
    this.wrecks.push({...e,age:0,smoke:0});
    this.kills++;
    this.combo=this.time-this.last<rules.combo?this.combo+1:1;
    this.best=max(this.best,this.combo);
    this.last=this.time;
    this.sound('kill',this.combo);
  }
  gunSolution(){
    const p=this.player,f=forward(p.yaw,p.pitch);
    let best=.987,dir=f;
    for(const e of this.entities){
      if(!e.hp)continue;
      const offset=sub(e,p),range=len(offset);
      if(range>rules.gunRange)continue;
      const line=dot(norm(offset),f);
      if(line<=best)continue;
      best=line;
      const lead=e.type==='jet'?add(offset,forward(e.yaw),109*range/rules.gunSpeed):offset;
      dir=norm(lead);
    }
    return dir;
  }
  cannon(dt,pressed){
    this.gunDelay-=dt;
    this.kick=max(0,this.kick-dt*16);
    if(!pressed||this.hot){
      this.heat=max(0,this.heat-dt*.54);
      if(this.heat<.24)this.hot=false;
      return;
    }
    if(this.gunDelay>0)return;
    this.gunDelay=rules.gunInterval;
    this.kick=1;
    this.heat=min(1,this.heat+.019);
    if(this.heat>=1)this.hot=true;
    const p=this.player,dir=this.gunSolution();
    const pos=add(add(p,forward(p.yaw,p.pitch),5),forward(p.yaw+PI/2),1.2);
    this.shots.push({pos,dir,kind:'cannon',speed:rules.gunSpeed,life:rules.gunRange/rules.gunSpeed});
    this.sound('cannon');
  }
  launch(from,target,kind){
    const player=kind==='fox',p=this.player;
    const pos=player?add(p,forward(p.yaw+PI/2),p.ammo%2?9:-9):vec(from.x,from.y+4,from.z);
    const dir=player?forward(p.yaw,p.pitch):norm(sub(target,pos));
    this.shots.push({pos,dir,target,kind,speed:player?565:kind==='gun'?395:248,life:player?5:7,smoke:0});
  }
  enemies(dt){
    const p=this.player;
    this.entities.forEach((e,i)=>{
      if(!e.hp)return;
      e.hit-=dt;
      const d=len(sub(e,p));
      if(e.type==='jet'){
        if(d<215)e.breakUntil=this.time+2.5;
        const away=e.breakUntil>this.time;
        const heading=away?e.yaw+.16:aimAngle(e,p)+.3*sin(this.time+i);
        const turn=clamp(wrap(heading-e.yaw)/dt,-.72,.72);
        e.bank=(e.bank||0)+(turn*1.3-(e.bank||0))*dt*3;
        e.yaw+=turn*dt;
        e.x+=sin(e.yaw)*109*dt;
        e.z+=cos(e.yaw)*109*dt;
        e.y+=cos(this.time*.6+i)*16*dt;
        if(this.heightAt)e.y=max(e.y,this.heightAt(e.x,e.z)+23);
      }
      e.cd-=dt;
      if(e.cd>0||d>1350||d<130||e.type==='hq')return;
      if(e.type==='jet'&&abs(wrap(e.yaw-aimAngle(e,p)))>.57)return;
      e.cd=7+(i%4)*1.3;
      if(e.type==='sam'){
        this.launch(e,p,'sam');
        this.sound('alert');
      }else{
        for(let j=-1;j<=1;j++){
          const lead=add(p,forward(p.yaw,p.pitch),max(0,d/480*p.speed+j*45));
          lead.y+=j*12;
          this.launch(e,lead,'gun');
        }
      }
    });
  }
  projectiles(dt){
    const p=this.player;
    for(const s of this.shots){
      const old=s.pos;
      const mine=s.kind==='fox'||s.kind==='cannon';
      const missile=s.kind==='fox'||s.kind==='sam';
      if(missile&&s.target?.hp){
        const toward=norm(sub(s.target,old));
        const turn=mine?12:1.18;
        s.dir=norm(add(s.dir,sub(toward,s.dir),min(1,turn*dt)));
      }
      s.pos=add(old,s.dir,dt*s.speed);
      s.life-=dt;
      if(missile)s.smoke-=dt;
      if(missile&&s.smoke<=0){
        s.smoke=.026;
        this.trails.push({pos:old,life:.75,mine,prev:s.lastSmoke});
        s.lastSmoke=old;
      }
      if(mine){
        for(const e of this.entities){
          if(e.hp&&closest(old,s.pos,e)<e.r){
            this.hit(e,s.kind==='cannon'?rules.gunDamage:rules.damage);s.life=0;break;
          }
        }
      }else if(closest(old,s.pos,p)<(s.kind==='gun'?13:23)){
        s.life=0;
        if(this.safe<=0){
          this.safe=rules.safe;this.flash=.46;p.hp--;
          this.sound('damage');
        }
      }
      if(s.pos.y<0)s.life=0;
    }
    this.shots=this.shots.filter(s=>s.life>0);
    this.trails=this.trails.filter(t=>(t.life-=dt)>0);
    this.effects(dt);
  }
  effects(dt){
    this.wrecks=this.wrecks.filter(w=>{
      w.age+=dt;
      w.smoke-=dt;
      if(w.type==='jet'){
        Object.assign(w,add(w,forward(w.yaw),dt*84));
        w.y-=dt*w.age*105;
      }
      if(w.smoke<=0){
        this.burst(w,3,13,'#ff7923');
        w.smoke=.075;
      }
      return w.age<1.7&&w.y>0;
    });
    this.sparks=this.sparks.filter(s=>{
      s.pos=add(s.pos,s.v,dt*84);
      s.v.y-=dt*.48;
      return (s.life-=dt)>0;
    });
  }
  step(dt,input){
    if(this.result)return;
    this.time+=dt;
    const p=this.player;
    const approach=(a,b,s)=>a+(b-a)*(1-Math.exp(-dt*s));
    p.roll=approach(p.roll,input.x*.93,5);
    p.yaw+=dt*(input.x*1.26+input.fine*.49);
    const terrain=this.heightAt;
    let floor=28;
    if(terrain){
      // Anticipate ridges so the chase camera clears them too.
      for(const distance of [-38,0,26,55,100,155]){
        const elevation=terrain(p.x+sin(p.yaw)*distance,p.z+cos(p.yaw)*distance);
        floor=max(floor,elevation+28-max(0,distance)*.36);
      }
    }
    const limit=input.y<0?clamp((p.y-floor)/75,0,1):clamp((850-p.y)/75,0,1);
    p.pitch=approach(p.pitch,input.y*.77*limit,4);
    this.boost=approach(this.boost,input.thrust>0?1:0,4);
    p.speed=clamp(p.speed+input.thrust*148*dt,95,350);
    Object.assign(p,add(p,forward(p.yaw,p.pitch),dt*p.speed));
    p.y=clamp(p.y,floor,850);
    if((p.y===floor&&p.pitch<0)||(p.y===850&&p.pitch>0))p.pitch=0;
    this.camYaw=approach(this.camYaw,p.yaw,8);
    this.camPitch=approach(this.camPitch,p.pitch*.86,8);
    this.camRoll=approach(this.camRoll,p.roll*.43,6);
    this.safe-=dt;this.flash-=dt;this.next-=dt;
    if(p.ammo<rules.ammo){
      this.refill+=dt;
      if(this.refill>=rules.refill){p.ammo++;this.refill-=rules.refill}
    }else this.refill=0;
    this.enemies(dt);
    this.projectiles(dt);
    const lock=this.acquire();
    if(lock&&lock!==this.target)this.sound('lock');
    this.target=lock;
    this.cannon(dt,input.gun);
    if(input.fire&&p.ammo&&this.next<=0){
      this.launch(p,lock,'fox');p.ammo--;this.next=rules.cooldown;
      this.sound('fire');
    }
    if(!p.hp)this.result='loss';
    else if(this.boss?!this.boss.hp:this.kills===this.entities.length)this.result='win';
  }
}

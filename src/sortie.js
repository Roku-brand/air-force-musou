'use strict';
const missions = [
  ['沿岸迎撃戦','敵機と沿岸SAMを全滅'],
  ['港湾強襲','主艦オケアノスを撃沈'],
  ['山岳司令部','司令本部バスティオンを破壊'],
  ['空母艦隊海戦','味方空母を守り敵空母を撃沈'],
  ['二〇三高地要塞戦','SAM 3基と山頂司令部を破壊']
];
// Arcade flight envelopes, engine outlets and contact probes in game metres.
const aircraft=[
  {id:'falcon',name:'F-07',title:'ファルコン',role:'双発戦闘機',info:'安定した旋回と加速。初めての出撃に。',
    slow:70,cruise:112,fast:205,turn:.77,hp:3,size:1,tip:[8.4,-4.8],nose:12,tail:-8.7,engines:[-1.18,1.18],exhaust:-8.69,
    shape:'M0 -44 Q6 -36 7 -14 L37 13 37 22 15 16 23 35 7 32 0 36 -7 32 -23 35 -15 16 -37 22 -37 13 -7 -14 Q-6 -36 0 -44'},
  {id:'f35',name:'F-35A',title:'ライトニング II',role:'ステルス戦闘機',info:'素直な機動性と加速。敵の射撃開始距離が短い。',
    slow:68,cruise:115,fast:216,turn:.81,hp:3,size:.73,tip:[5.35,-2.75],nose:8.3,tail:-7.4,engines:[0],exhaust:-6.58,signature:.84,
    shape:'M0 -44 Q6 -38 7 -22 L13 -17 13 -11 32 6 32 17 13 13 24 28 23 38 6 32 5 36 -5 36 -6 32 -23 38 -24 28 -13 13 -32 17 -32 6 -13 -11 -13 -17 -7 -22 Q-6 -38 0 -44'},
  {id:'b2',name:'B-2',title:'スピリット',role:'ステルス爆撃機',info:'大型の全翼機。艦船と地上目標へのミサイル威力が2倍。',
    slow:64,cruise:96,fast:162,turn:.53,hp:5,size:2.55,tip:[25.8,-9.4],nose:10.4,tail:-10,engines:[],signature:.72,
    shape:'M0 -19 47 18 24 10 17 16 9 9 0 16 -9 9 -17 16 -24 10 -47 18Z'},
  {id:'zero',name:'零戦',title:'零式艦上戦闘機',role:'艦上戦闘機',info:'低速での旋回が得意。機関銃の威力が2倍。',
    slow:46,cruise:80,fast:144,turn:.97,hp:2,size:.63,tip:[5.85,-.2],nose:4.5,tail:-4.7,engines:[],
    shape:'M-5 -31 H5 L7 -15 38 -9 Q49 -5 39 5 L5 9 3 24 15 29 Q19 35 14 36 L2 36 0 42 -2 36 -14 36 Q-19 35 -15 29 L-3 24 -5 9 -39 5 Q-49 -5 -38 -9 L-7 -15 -5 -31Z'},
  {id:'shade',name:'X-01',title:'影鴉',role:'次世代ステルス機・架空',info:'無尾翼の高速機。敵の射撃開始距離が最も短い。',
    slow:75,cruise:120,fast:238,turn:.74,hp:3,size:1.1,tip:[9.9,-4.7],nose:12.5,tail:-8,engines:[-1.38,1.38],exhaust:-7.66,signature:.62,
    shape:'M0 -44 11 -16 40 12 38 20 23 17 10 32 0 26 -10 32 -23 17 -38 20 -40 12 -11 -16Z'}
];
const powerLevel=g=>(g.player.speed-g.plane.slow)/(g.plane.fast-g.plane.slow);
const rules = {ammo:20, refill:3, cooldown:.42, damage:1, combo:4, range:1500, safe:2.3,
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
  constructor(level,sound=()=>{},plane=aircraft[0]){
    this.plane=plane;
    this.level=level;
    this.sky=[0,1,2,1,0][level];
    this.sound=sound;
    this.player={...vec(0,205,0),yaw:0,pitch:0,roll:0,speed:plane.cruise,hp:plane.hp,ammo:rules.ammo};
    this.time=this.combo=this.best=this.kills=this.next=this.safe=this.refill=this.flash=0;
    this.last=-100;
    this.entities=[];
    this.allies=[];
    this.assists=this.turn=this.pitchRate=this.warning=0;
    this.boxes=scenery(level);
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
      if(type==='ship')e.yaw=level===1?-.96:PI;
      if(primary)this.boss=e;
      return e;
    };
    if(level===1){
      enemy('ship','オケアノス',1670,15,2810,4,true);
      enemy('ship','ヒュドラ',1170,12,2690,2);
      enemy('ship','ネレウス',1830,12,2240,2);
    }
    if(level===2)enemy('hq','バスティオン',-2110,78,3670,5,true);
    if(level===3){
      enemy('ship','敵空母 タイタン',260,18,3460,9,true);
      enemy('ship','防空艦 01',-470,12,2990,4);
      enemy('ship','防空艦 02',830,12,2910,4);
      enemy('ship','防空艦 03',80,12,2520,4);
    }
    if(level===4){
      this.player.y=335;
      enemy('hq','山頂司令部',-60,206,2720,6,true);
      enemy('ship','湾岸護衛艦 01',818,12,2260,3);
      enemy('ship','湾岸護衛艦 02',1120,12,2630,3);
    }
    const formation=[
      [[-80,209,850],[170,245,1100],[-880,160,1510],[1025,220,1790]],
      [[-420,275,1130],[280,215,1020],[1260,250,1960],[420,200,2400]],
      [[-420,280,1050],[390,260,1140],[-950,320,2640],[-1920,315,3270]],
      [[-170,227,1340],[320,247,1460],[-610,288,2180],[640,235,2450],[250,300,2900]],
      [[-410,347,1280],[270,319,1670],[-920,340,2240],[920,277,2510]]
    ][level];
    formation.forEach(([x,y,z],i)=>{
      enemy('jet','敵戦闘機 0'+(i+1),x,y,z);
      this.entities.at(-1).yaw=PI+(i%2?.55:-.55);
    });
    const sites=[[[-1240,1980],[1490,2390]],[[260,1540],[1300,1730]],[[-730,1610],[430,1720],[-1220,3030],[-2040,2800]],[],[[-407,2040,94],[286,2170,119],[239,3000,149]]][level];
    sites.forEach(([x,z,y],i)=>enemy('sam','SAM 0'+(i+1),x,y??(level===2?48:16),z,level===4?2:1));
    this.terrain=landscape(level,this.entities);
    this.heightAt=this.terrain.heightAt;
    for(const e of this.entities){
      if(e.type==='sam'||e.type==='hq')e.y=max(e.y,this.heightAt(e.x,e.z)+3);
    }
    const ally=(type,name,x,y,z,hp,primary=false)=>{
      const unit={...vec(x,y,z),type,name,hp,maxHp:hp,primary,ally:true,hit:0,
        yaw:0,cd:2+this.allies.length*1.25,r:type==='jet'?22:56};
      this.allies.push(unit);
      return unit;
    };
    ally('jet','僚機 02',-64,this.player.y-10,76,3);
    if(level>=3)ally('jet','僚機 03',72,this.player.y+8,92,3);
    if(level===3){
      this.carrier=ally('ship','味方空母 あさひ',-80,18,367,12,true);
      ally('ship','護衛艦 11',-540,12,730,4);
      ally('ship','護衛艦 12',486,12,660,4);
      ally('ship','護衛艦 13',-110,12,990,4);
    }
    this.units=[...this.entities,...this.allies];
    this.ships=this.units.filter(e=>e.type==='ship');
    this.objectives=this.entities.filter(e=>!this.boss||e.primary||(level===4&&e.type==='sam'));
    if(level===4)for(const e of this.objectives)e.required=true;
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
  hit(e,damage=rules.damage,byPlayer=true){
    e.hp=max(0,e.hp-damage);
    e.hit=.23;
    this.burst(e,e.hp?6:26,e.hp?7:23,'#ffae39');
    if(e.hp){this.sound('hit');return}
    this.wrecks.push({...e,age:0,smoke:0});
    if(!byPlayer){
      if(!e.ally)this.assists++;
      return;
    }
    this.kills++;
    this.combo=this.time-this.last<rules.combo?this.combo+1:1;
    this.best=max(this.best,this.combo);
    this.last=this.time;
    this.sound('kill',this.combo);
  }
  muzzle(){
    const p=this.player;
    return add(add(p,forward(p.yaw,p.pitch),min(5,this.plane.nose*.77)),forward(p.yaw+PI/2),1.2);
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
      const lead=e.type==='jet'?add(offset,forward(e.yaw),92*range/rules.gunSpeed):offset;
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
    const pos=this.muzzle(),dir=this.gunSolution();
    this.shots.push({pos,dir,kind:'cannon',speed:rules.gunSpeed,life:rules.gunRange/rules.gunSpeed});
    this.sound('cannon');
  }
  launch(from,target,kind){
    const player=kind==='fox',p=this.player;
    const pos=player?add(p,forward(p.yaw+PI/2),(p.ammo%2?1:-1)*min(9,this.plane.tip[0]*.8)):vec(from.x,from.y+4,from.z);
    const dir=player?forward(p.yaw,p.pitch):norm(sub(target,pos));
    this.shots.push({pos,dir,target,kind,speed:player?565:kind==='gun'?395:248,life:player?5:7,smoke:0});
  }
  squadron(dt){
    const p=this.player;
    for(const [i,e] of this.units.entries()){
      if(!e.hp||e.type==='hq')continue;
      e.hit-=dt;
      e.cd-=dt;
      const ship=e.type==='ship';
      const opponents=e.ally?this.entities:this.allies;
      if(ship&&this.carrier){
        // The fleets close on one another and exchange long-range salvos.
        e.z+=(e.ally?1:-1)*dt*(this.time<54?10:0);
        e.salvo=(e.salvo??(3+i%4*1.45))-dt;
        if(e.salvo<=0){
          const fleet=opponents.filter(o=>o.hp&&o.type==='ship');
          const flagship=e.ally?this.boss:this.carrier;
          const target=(e.volley||0)%2===1?flagship:fleet[i%fleet.length];
          if(target?.hp){
            const pos=vec(e.x,e.y+18,e.z);
            this.shots.push({pos,dir:norm(sub(target,pos)),kind:'naval',ally:e.ally,
              target,speed:205,life:22,smoke:0});
          }
          e.volley=(e.volley||0)+1;
          e.salvo=11+i%3;
        }
      }
      let target=e.ally?null:p;
      let dist=target?len(sub(target,e)):Infinity;
      for(const o of opponents){
        if(!o.hp||o.type!=='jet')continue;
        const range=len(sub(o,e));
        if(range<dist*(e.ally?1:.88)){target=o;dist=range}
      }
      if(!target){
        // Rejoin on the player's wing after clearing the skies.
        const side=this.allies.indexOf(e)===0?-1:1;
        target=add(add(p,forward(p.yaw),65),forward(p.yaw+PI/2),side*72);
      }
      if(e.type==='jet'){
        if(dist<184)e.breakUntil=this.time+2.3;
        const away=e.breakUntil>this.time;
        const heading=away?e.yaw+.16:aimAngle(e,target)+.26*sin(this.time+i);
        const turn=clamp(wrap(heading-e.yaw)/dt,-.72,.72);
        e.bank=(e.bank||0)+(turn*1.3-(e.bank||0))*dt*3;
        e.yaw+=turn*dt;
        const speed=e.ally?clamp(p.speed+(len(sub(e,target))-200)*.04,85,158):92;
        e.x+=sin(e.yaw)*speed*dt;
        e.z+=cos(e.yaw)*speed*dt;
        e.y+=clamp((target.y-e.y)*.29+cos(this.time*.6+i)*12,-32,32)*dt;
        e.y=max(e.y,this.heightAt(e.x,e.z)+32);
      }
      const signature=target===p?this.plane.signature||1:1;
      if(e.cd>0||dist>1350*signature||dist<130)continue;
      if(ship&&!e.ally&&this.carrier&&dist>980)continue;
      if(e.type==='jet'&&abs(wrap(e.yaw-aimAngle(e,target)))>.62)continue;
      e.cd=(ship?10:7)+(i%4)*1.3;
      if(e.type==='sam'){
        this.launch(e,target,'sam');
        if(target===p)this.sound('alert');
      }else if(e.ally){
        this.shots.push({pos:vec(e.x,e.y+6,e.z),dir:norm(sub(target,e)),kind:'support',
          ally:true,target,speed:374,life:5,smoke:0});
      }else{
        for(let j=-1;j<=1;j++){
          const lead=add(target,forward(target.yaw,target.pitch),max(0,dist/480*(target.speed||110)+j*55));
          lead.y+=j*12;
          this.launch(e,lead,'gun');
        }
      }
    }
  }
  projectiles(dt){
    const p=this.player;
    for(const s of this.shots){
      const old=s.pos;
      const mine=s.kind==='fox'||s.kind==='cannon';
      const missile=s.kind!=='gun'&&s.kind!=='cannon';
      if(missile&&s.target?.hp){
        const toward=norm(sub(s.target,old));
        const turn=mine?12:s.kind==='sam'?1.18:4;
        s.dir=norm(add(s.dir,sub(toward,s.dir),min(1,turn*dt)));
      }
      s.pos=add(old,s.dir,dt*s.speed);
      s.life-=dt;
      if(missile&&(s.smoke-=dt)<=0){
        s.smoke=s.kind==='naval'?.075:.036;
        this.trails.push({pos:old,life:.75,mine:mine||s.ally,prev:s.lastSmoke});
        s.lastSmoke=old;
      }
      const targets=mine||s.ally?this.entities:this.allies;
      for(const e of targets){
        if(!e.hp||closest(old,s.pos,e)>=e.r)continue;
        let damage=s.kind==='cannon'?rules.gunDamage:rules.damage;
        if(s.kind==='cannon'&&this.plane.id==='zero')damage*=2;
        if(s.kind==='fox'&&this.plane.id==='b2'&&e.type!=='jet')damage*=2;
        this.hit(e,damage,mine);
        s.life=0;break;
      }
      if(!mine&&!s.ally&&s.life>0&&closest(old,s.pos,p)<(s.kind==='gun'?13:23)){
        s.life=0;
        if(this.safe<=0){
          this.safe=rules.safe;this.flash=.46;p.hp--;
          this.sound('damage');
        }
      }
      if(s.pos.y<=this.heightAt(s.pos.x,s.pos.z))s.life=0;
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
  surface(x,z){
    let y=this.heightAt(x,z),name=y>0?'地面':'海面';
    for(const b of this.boxes){
      if(abs(x-b.x)<=b.rx&&abs(z-b.z)<=b.rz&&b.y>y){y=b.y;name='施設'}
    }
    for(const e of this.units){
      if(!e.hp||e.type==='jet')continue;
      let dx=abs(x-e.x),dz=abs(z-e.z),top=0;
      if(e.type==='ship'){
        if(dx>160||dz>160)continue;
        const lateral=(x-e.x)*cos(e.yaw)-(z-e.z)*sin(e.yaw);
        dz=abs((x-e.x)*sin(e.yaw)+(z-e.z)*cos(e.yaw));
        dx=abs(lateral);
        if(dz<(e.primary?151:106)&&dx<(e.primary?35:14))top=e.primary?21:12;
        if(abs(lateral-(e.primary?24:0))<10&&dz<31)top+=32;
      }else if(e.type==='hq'){
        if(dx<92&&dz<60)top=e.y+(dx<60&&dz<42?55:17);
      }else if(dx<15&&dz<9)top=e.y+18;
      if(top>y){y=top;name=e.type==='ship'?'艦船':'施設'}
    }
    return {y,name};
  }
  contact(dir){
    const p=this.player;
    const right=forward(p.yaw+PI/2),up=forward(p.yaw,p.pitch+PI/2);
    // Probe fuselage, nose, tail and both banked wing tips at 120 Hz.
    const wing=add(add(vec(),right,cos(p.roll)),up,-sin(p.roll));
    const {tip:[span,station],nose,tail}=this.plane;
    const root=add(p,dir,station);
    const probes=[p,add(p,dir,nose),add(p,dir,tail),add(root,wing,span),add(root,wing,-span)];
    if(span>15)for(const k of [-.7,-.4,.4,.7])probes.push(add(add(p,dir,-3),wing,k*span));
    for(const point of probes){
      const ground=this.surface(point.x,point.z);
      if(point.y<=ground.y+1.1){
        this.reason=ground.name+'に衝突';
        this.result='loss';p.hp=0;this.flash=.49;
        this.sound('damage');
        this.burst(p,44,13,ground.name==='海面'?'#ace6ff':'#ff7626');
        return;
      }
    }
    if(this.time<(this.scanAt||0))return;
    this.scanAt=this.time+.08;
    this.clearance=p.y-this.surface(p.x,p.z).y;
    for(let i=1;i<=12;i++){
      const ahead=add(p,dir,i*p.speed*.14);
      if(ahead.y-this.surface(ahead.x,ahead.z).y<11){
        if(this.warning<=0)this.sound('alert');
        this.warning=.32;
        break;
      }
    }
  }
  step(dt,input){
    if(this.result)return;
    this.time+=dt;
    const p=this.player;
    const approach=(a,b,s)=>a+(b-a)*(1-Math.exp(-dt*s));
    const stick=v=>Math.sign(v)*clamp((abs(v)-.065)/.935,0,1)**1.35;
    const bank=stick(input.x);
    p.roll=approach(p.roll,bank*.81,3.8);
    this.turn=approach(this.turn,bank*this.plane.turn+input.fine*.235,bank?3.6:6.3);
    p.yaw+=dt*this.turn;
    // Critically damped pitch: preserve angular velocity as the stick is
    // released, but let an explicit pull-up override the slower auto-level.
    const elevator=stick(input.y),maxPitch=PI/3;
    const ceiling=clamp((850-p.y)/max(110,p.speed*1.1),0,1);
    const angle=elevator*maxPitch*(elevator>0?ceiling:1);
    const response=elevator?4.6:2.4;
    const error=clamp(angle-p.pitch,-.46,.46);
    this.pitchRate+=(response*response*error-2*response*this.pitchRate)*dt;
    p.pitch=clamp(p.pitch+this.pitchRate*dt,-maxPitch,maxPitch);
    if(abs(p.pitch)>=maxPitch)this.pitchRate=0;
    this.boost=approach(this.boost,input.thrust>0?1:0,3);
    const desired=input.thrust>0?this.plane.fast:input.thrust<0?this.plane.slow:this.plane.cruise;
    p.speed=approach(p.speed,desired,input.thrust ? .86 : .62);
    const dir=forward(p.yaw,p.pitch);
    Object.assign(p,add(p,dir,dt*p.speed));
    if(p.y>=850){p.y=850;p.pitch=min(0,p.pitch);this.pitchRate=min(0,this.pitchRate)}
    this.warning=max(0,this.warning-dt);
    this.contact(dir);
    if(this.result)return;
    this.camYaw=approach(this.camYaw,p.yaw,10);
    this.camPitch=approach(this.camPitch,p.pitch,11);
    this.camRoll=approach(this.camRoll,p.roll*.43,6);
    this.safe-=dt;this.flash-=dt;this.next-=dt;
    if(p.ammo<rules.ammo){
      this.refill+=dt;
      if(this.refill>=rules.refill){p.ammo++;this.refill-=rules.refill}
    }else this.refill=0;
    this.squadron(dt);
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
    else if(this.carrier&&!this.carrier.hp){
      this.result='loss';this.reason='味方空母が沈没';
    }else if(this.objectives.every(e=>!e.hp))this.result='win';
  }
}

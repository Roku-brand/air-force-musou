import {coordinate,reserveFlight} from './battle.ts';
import {assignedTarget,recordTrack} from './wing.ts';
import {station,mounted,rackSize,chasePoint} from './ordnance.ts';
import {gunSolution,intercept,navalActions} from './naval.ts';
import {straitFleet,straitSky} from './strait.ts';
import {park,tryLanding,deckFlight,launchWing,manageCarrier,type DeckPhase} from './carrier.ts';
import {baseTargets,raidSAM} from './raid.ts';
import {PI,sqrt,abs,cos,sin,max,min,hypot,clamp,vec,add,sub,norm,len,forward,dot,aimAngle,closest,wrap} from './math.ts';
import {airContact,sceneryContact,structureContact} from './collision.ts';
import {scenery,landscape,terrainClear} from './terrain.ts';
import {advanceFlight,approach} from './physics.ts';
import type {Aircraft,Vec,Player,Unit,Target,Shot,Trail,Wreck,Spark,PilotInput,SoundCue} from './types.ts';
export const missions = [
  ['沿岸迎撃戦','敵機と沿岸SAMを全滅'],
  ['港湾強襲','主艦オケアノスを撃沈'],
  ['山岳司令部','司令本部バスティオンを破壊'],
  ['空母艦隊海戦','味方空母を守り敵空母を撃沈'],
  ['二〇三高地要塞戦','SAM 3基と山頂司令部を破壊'],
  ['海軍基地奇襲作戦','火薬庫・要塞・司令部を破壊'],
  ['海峡海戦','敵空母と指揮巡洋艦2隻を撃沈']
];
// Staff orders have a separate entry point and never appear in practice.
export const southern={level:7,title:'南部海岸・領海侵犯',objective:'侵犯艦3隻を撃沈し、黄色の帰還点へ',fleet:22,wing:11};
export const missionAt=(level:number)=>level===southern.level?[southern.title,southern.objective]:missions[level];
// Arcade flight envelopes, engine outlets and contact probes in game metres.
export const aircraft:Aircraft[]=[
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
export const powerLevel=(g:Sortie)=>clamp((g.player.speed-g.plane.slow)/(g.plane.fast-g.plane.slow),0,1);
export const rules = {ammo:20, refill:3, cooldown:.42, damage:1, combo:4, range:1500, safe:2.3,
  flareReload:6,burnTime:.24,gunInterval:1/18,gunSpeed:1150,gunRange:930,gunDamage:.125};
export class Sortie {
  deck:DeckPhase=null;deckHeld=false;deckTime=0;
  enemyCarrier?:Unit;
  objectivesMet=false;
  readonly sector:Vec;
  private regrouping=new WeakSet<Unit>();
  get returnPoint(){return this.carrier??this.beacon}
  readonly beacon=vec(0,320,-600);
  decoration={};
  trial=false;difficulty=1;
  rounds=[0,0];hits=[0,0];detail=1;shadows=true;reflection=true;
  waypoint:Vec|null=null;focus:Unit|null=null;wingSkill=1;
  aircraftKills=0;
  shipKills=0;
  wingOrders?:{mission:string;shape:string;stance:string;reinforce:string};
  strain=0;command=false;
  wingStrength=0;wingReserve?:number;replacing=false;
  track:[number,...number[][]][]=[];nextSample=0;
  airOrder='自由交戦';
  fleetOrder='自由交戦';
  limited=false;gunAmmo=Infinity;
  capacity=rules.ammo;
  fx=true;
  paint=0;
  intercepts=0;
  impacts:{lost?:boolean;pos:Vec;age:number;mine:boolean;kind:'hit'|'kill'|'water'|'ground'|'intercept'}[]=[];
  smokeAt=0;smoke:{pos:Vec;size:number;age:number;life:number;drift:number}[]=[];
  plane:Aircraft;level:number;sky:number;sound:SoundCue;player:Player;
  entities:Unit[];allies:Unit[];units:Unit[];ships:Unit[];objectives:Unit[];
  boss?:Unit;carrier?:Unit;target:Unit|null;
  shots:Shot[];trails:Trail[];wrecks:Wreck[];sparks:Spark[];
  result?:'loss'|'win';reason?:string;
  terrain:ReturnType<typeof landscape>;heightAt:ReturnType<typeof landscape>['heightAt'];boxes:ReturnType<typeof scenery>;
  time:number;combo:number;best:number;kills:number;next:number;safe:number;refill:number;flash:number;last:number;
  assists:number;turn:number;pitchRate:number;warning:number;camYaw:number;camPitch:number;camRoll:number;
  heat:number;gunDelay:number;boost:number;kick:number;hot:boolean;
  precision=false;
  flareCooldown=0;flareActive=0;flarePressed=false;
  decoys:(Vec & {v:Vec;hp:number;life:number})[]=[];
  gunReady=new WeakMap<Target,number>();
  missileReady=new WeakMap<Target,number>();
  railReady=Array(6).fill(0);
  nextBeep=0;
  strike?:{age:number;bearing:number};
  lockedBy:Unit[]=[];nextThreat=0;
  scanAt=0;clearance=Infinity;stall=0;
  orbit?:{yaw:number;pitch:number;distance:number}|null;
  constructor(level:number,sound:SoundCue=()=>{},plane=aircraft[0]){
    this.plane=plane;
    this.level=level;
    this.sky=[0,1,2,1,0,1,0,1][level];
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
    const enemy=(type:Unit["type"],name:string,x:number,y:number,z:number,hp=1,primary=false)=>{
      const i=this.entities.length;
      hp=Math.round(hp*1.18*8)/8;
      const e:Unit={...vec(x,y,z),type,name,hp,maxHp:hp,primary,yaw:PI,cd:4+i*.95,hit:0,r:{jet:24,sam:25,ship:56,hq:70}[type]};
      if(type==='sam')e.cd=4+i%3;
      this.entities.push(e);
      if(type==='ship')e.yaw=level===1?-.96:PI;
      if(primary)this.boss=e;
      return e;
    };
    if(level===1){
      enemy('ship','オケアノス',1670,15,2810,4,true);
      enemy('ship','ヒュドラ',1170,12,2690,2);
      enemy('ship','ネレウス',1590,12,2240,2);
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
    if(level===5)baseTargets(enemy);
    if(level===6){
      straitFleet(enemy,false);
      this.player.y=405;
    }
    if(level===southern.level){
      this.player.y=295;
      for(const [i,[x,z]] of [[-390,2360],[350,2520],[35,3010]].entries()){
        const ship=enemy('ship',['侵犯艦 01','侵犯艦 02','指揮艦 暁星'][i],x,12,z,i===2?8:5);
        ship.required=true;ship.commandShip=i===2;
      }
    }
    const formation=[
      [[-80,209,850],[170,245,1100],[-880,160,1510],[1025,220,1790]],
      [[-420,275,1130],[280,215,1020],[1260,250,1960],[420,200,2400]],
      [[-420,280,1050],[390,260,1140],[-950,320,2640],[-1920,315,3270]],
      [[-170,227,1340],[320,247,1460],[-610,288,2180],[640,235,2450],[250,300,2900]],
      [[-410,347,1280],[270,319,1670],[-920,340,2240],[920,277,2510]],
      [[-480,204,1640],[620,285,1870],[-990,256,2900],[410,212,2890],[1600,300,2560],[-290,356,3850]],straitSky,
      [[-560,350,1550],[510,285,1630],[-1030,385,2200],[1090,260,2410],[-245,450,3170],[380,345,3540]]
    ][level];
    formation.forEach(([x,y,z],i)=>{
      const jet=enemy('jet','敵戦闘機 0'+(i+1),x,y,z,2);
      if(level>=5)jet.cd=5+i*1.36;
      this.entities.at(-1)!.yaw=PI+(i%2?.55:-.55);
    });
    const sites=[[[-1240,1980],[1490,2390]],[[260,1540],[1300,1730]],[[-730,1610],[430,1720],[-1220,3030],[-2040,2800]],[],[[-407,2040,94],[286,2170,119],[239,3000,149]],raidSAM,[],[]][level];
    sites.forEach(([x,z,y],i)=>enemy('sam','SAM 0'+(i+1),x,y??(level===2?48:level===5?12:16),z,level===4?2:1));
    this.terrain=landscape(level,this.entities);
    this.heightAt=this.terrain.heightAt;
    for(const e of this.entities){
      if(e.type==='sam'||e.type==='hq')e.y=max(e.y,this.heightAt(e.x,e.z)+3);
    }
    const ally=(type:Unit["type"],name:string,x:number,y:number,z:number,hp:number,primary=false)=>{
      const unit={...vec(x,y,z),type,name,hp,maxHp:hp,primary,ally:true,hit:0,
        yaw:0,cd:2+this.allies.length*1.25,r:type==='jet'?24:56};
      this.allies.push(unit);
      return unit;
    };
    ally('jet','僚機 02',-64,this.player.y-10,76,2);
    if(level>=3)ally('jet','僚機 03',72,this.player.y+8,92,2);
    if(level===5){
      this.carrier=ally('ship','味方空母 あさひ',0,18,0,24,true);
      ally('ship','護衛艦 21',-530,12,490,7);
      ally('ship','護衛艦 22',460,12,580,7);
      ally('ship','護衛艦 23',810,12,135,7);
      ally('jet','僚機 04',-175,165,290,2);
      park(this);
    }
    if(level===3){
      this.carrier=ally('ship','味方空母 あさひ',-80,18,367,12,true);
      ally('ship','護衛艦 11',-540,12,730,4);
      ally('ship','護衛艦 12',486,12,660,4);
      ally('ship','護衛艦 13',-110,12,990,4);
    }
    if(level===6){
      this.carrier=straitFleet(ally,true);
      for(let i=0;i<8;i++){
        ally('jet','僚機 '+(i+4).toString().padStart(2,'0'),(i%4-1.5)*567,170+i*36,580+(i%3)*183+Math.floor(i/4)*511,2);
      }
    }
    if(level===southern.level)ally('ship','哨戒艦 01',-330,12,760,6);
    if(this.carrier){
      this.enemyCarrier=this.entities.find(e=>e.type==='ship'&&e.primary);
      this.carrier.nextLaunch=6;
      if(this.enemyCarrier)this.enemyCarrier.nextLaunch=level>=5?7:10;
      for(let j=0;j<(level>=5?2:1);j++){
        const red=enemy('jet','敵艦載機 0'+(j+1),0,25,0,2);
        const blue=ally('jet','艦載機 1'+(j+1),0,25,0,2);
        red.hp=blue.hp=0;
      }
    }
    this.units=[...this.entities,...this.allies];
    this.ships=this.units.filter(e=>e.type==='ship');
    this.objectives=this.entities.filter(e=>level>=5?e.required:!this.boss||e.primary||(level===4&&e.type==='sam'));
    if(level===4)for(const e of this.objectives)e.required=true;
    // Fix the operation axis at launch. Moving fighters cannot drag it off the map.
    const goal=this.objectives.reduce((v,o)=>add(v,o,1/this.objectives.length),vec(0,0,0));
    this.sector=vec(goal.x*.5,280,goal.z*.5);
    this.target=this.acquire();
  }
  acquire(){
    const muzzle=this.muzzle(),f=forward(this.player.yaw,this.player.pitch);
    let pick:Unit|null=null,score=Infinity;
    for(const e of this.entities){
      if(!e.hp)continue;
      const d=sub(e,muzzle),r=len(d);
      if(r>rules.range||r<2)continue;
      const cosine=dot(f,d)/r;
      // Small, centre-weighted lock cone. No preference for a boss or a
      // different target just because a previous missile is still in flight.
      const cone=this.precision?14:10;
      if(cosine<cos((cone+(e===this.target?1:0))*PI/180))continue;
      const cost=1-cosine+r*.00000048-(e===this.target?.00065:0);
      if(cost>=score)continue;
      if(!this.visible(muzzle,e))continue;
      score=cost;pick=e;
    }
    return pick;
  }
  visible(a:Vec,b:Vec,ignore:Vec=b){
    if(this.heightAt===this.terrain.heightAt){
      if(!terrainClear(this.terrain,a,b))return false;
    }else{
      const d=sub(b,a),n=Math.ceil(len(d)/5);
      for(let i=1;i<n;i++){
        const q=add(a,d,i/n);
        if(q.y<=this.heightAt(q.x,q.z))return false;
      }
    }
    if(sceneryContact(a,b,this.boxes)<.99999)return false;
    for(const e of this.units){
      if(e.hp&&e.type!=='jet'&&e!==a&&e!==ignore&&structureContact(a,b,e)<.99999)return false;
    }
    return true;
  }
  burst(pos:Vec,count:number,size:number,color:string){
    for(let i=0;i<count;i++){
      const r=Math.random;
      this.sparks.push({pos:vec(pos.x,pos.y,pos.z),v:vec(r()-.5,r()-.32,r()-.5),life:.36+r()*.86,size:size*(.3+r()),color:i%3?color:'#343841'});
    }
  }
  hit(e:Unit,damage=rules.damage,byPlayer=true,pos:Vec=e){
    e.damagedAt=this.time;
    e.hp=max(0,e.hp-damage);
    e.hit=.23;
    this.burst(pos,e.hp?6:26,e.hp?7:23,'#ffae39');
    if(e.hp){if(byPlayer)this.sound('hit');return}
    e.losses=(e.losses??0)+1;
    if(e.type==='ship')e.sunkAt=this.time;
    this.wrecks.push({...e,age:0,smoke:0});
    if(!byPlayer){
      this.sound('distantHit',1,e);
      if(!e.ally)this.assists++;
      return;
    }
    this.kills++;
    if(e.type==='jet')this.aircraftKills++;
    if(e.type==='ship')this.shipKills++;
    this.combo=this.time-this.last<rules.combo?this.combo+1:1;
    this.best=max(this.best,this.combo);
    this.last=this.time;
    this.sound('kill',this.combo);
  }
  muzzle(){
    const p=this.player;
    return add(add(p,forward(p.yaw,p.pitch),min(5,this.plane.nose*.77)),forward(p.yaw+PI/2),1.2);
  }
  aim(){
    const from=this.muzzle(),p=this.player,f=forward(p.yaw,p.pitch);
    const target=this.target;
    const crossing=gunSolution(this,from,f,rules.gunSpeed,rules.gunRange);
    if(crossing)return {from,point:crossing,dir:norm(sub(crossing,from)),assisted:true,intercept:true};
    if(target?.hp){
      const offset=sub(target,from),range=len(offset);
      if(range<=rules.gunRange&&dot(offset,f)>range*cos((this.precision?8:5.8)*PI/180)){
        // Intercept using the velocity actually flown by this unit, including climb.
        const velocity=target.velocity||vec();
        const vv=rules.gunSpeed**2-dot(velocity,velocity),dv=dot(offset,velocity);
        const time=(dv+sqrt(dv*dv+vv*range*range))/vv;
        const point=add(target,velocity,time);
        if(time*rules.gunSpeed<=rules.gunRange&&this.visible(from,point,target)){
          return {from,point,dir:norm(sub(point,from)),assisted:true};
        }
      }
    }
    // Unlocked weapons converge at the same sight point, including shallow
    // dives where the ground is much nearer than the maximum range.
    let distance=rules.gunRange;
    for(let d=12;d<distance;d+=18){
      const q=add(from,f,d);
      if(q.y>this.heightAt(q.x,q.z))continue;
      let lo=max(0,d-18),hi=d;
      for(let i=0;i<7;i++){
        const mid=(lo+hi)*.5,probe=add(from,f,mid);
        if(probe.y>this.heightAt(probe.x,probe.z))lo=mid;else hi=mid;
      }
      distance=hi;
    }
    return {from,point:add(from,f,distance),dir:f,assisted:false};
  }
  cannon(dt:number,pressed=false){
    this.gunDelay-=dt;
    this.kick=max(0,this.kick-dt*16);
    if(!pressed||this.hot||this.gunAmmo<=0){
      this.heat=max(0,this.heat-dt*.54);
      if(this.heat<.24)this.hot=false;
      return;
    }
    if(this.gunDelay>0)return;
    this.gunDelay=rules.gunInterval;this.rounds[0]++;this.gunAmmo--;
    this.kick=1;
    this.heat=min(1,this.heat+.019);
    if(this.heat>=1)this.hot=true;
    const {from:pos,dir}=this.aim();
    this.shots.push({pos,dir,kind:'cannon',smoke:0,speed:rules.gunSpeed,life:rules.gunRange/rules.gunSpeed});
    this.sound('cannon');
  }
  launch(from:Vec,target:Target|null,kind:'fox'|'gun'|'sam'|'airMissile',ally=false){
    if('type' in from&&from.type==='jet'){
      const jet=from as Unit,store=kind==='gun'?'bullets':'missiles';
      const stock=jet[store]??(kind==='gun'?160:8);
      if(stock<=0)return;
      jet[store]=stock-1;
    }
    const player=kind==='fox',p=this.player;
    const slot=this.rounds[1]%rackSize(this.capacity);
    if(player){this.rounds[1]++;this.railReady[slot]=this.time+.76}
    const pos=player?mounted(p,station(this.plane,slot)):vec(from.x,from.y+4,from.z);
    const direct=norm(sub(target??this.aim().point,pos));
    const dir=player&&target?forward(p.yaw,p.pitch):direct;
    const cruise=player?565:undefined;
    this.shots.push({pos,dir,target,kind,ally,cruise,speed:player?p.speed+58:kind==='gun'?920:kind==='airMissile'?310:248,life:kind==='gun'?1.08:player?5:7,smoke:0});
  }
  maneuver(e:Unit,i:number,target:Target,dist:number,dt:number){
    const side=i%2===0?1:-1,phase=(this.time+i*3.3)%19;
    // Break before a head-on merge. Following aircraft can stay closer.
    const closing=dot(forward(target.yaw??0,target.pitch),forward(e.yaw,e.pitch));
    const caution=e.ally?this.wingOrders?.stance:undefined;
    const spacing=(caution==='慎重'?560:caution==='積極'?370:435)+max(0,-closing)*230;
    const breaking=dist<spacing||e.hit>.19||this.shots.some(s=>s.target===e&&len(sub(s.pos,e))<310);
    if(breaking&&this.time>(e.breakUntil||0)+.75){
      e.breakUntil=this.time+(target===this.player?3.5:5.4)+i%3*.6;
      e.escapeYaw=dist<spacing?aimAngle(e,target)+side*1.98:e.yaw+side*(.86+i%3*.32);
    }
    if(e.ally){
      const near=[this.player,...this.allies].find(o=>o!==e&&o.hp&&(!('type' in o)||o.type==='jet')&&len(sub(o,e))<210);
      if(near){
        e.breakUntil=this.time+1.4;
        e.escapeYaw=aimAngle(near,e);
      }
    }
    const away=(e.breakUntil||0)>this.time;
    const flank=phase>9&&phase<15&&dist<1560;
    const chase=aimAngle(e,target);
    let heading=chase+side*(flank?1.08:.12)*sin(phase*.73);
    if(away)heading=e.escapeYaw??chase;
    if(dist>2100&&!away)heading=chase;
    if(dist<340)heading=chase+PI;
    const rate=away?1:flank?.8:.72;
    const requested=clamp(wrap(heading-e.yaw)*2.8,-rate,rate)*(e.hp/e.maxHp<.5?.82:1);
    e.turnRate=approach(dt,e.turnRate??0,requested,3.55);
    e.bank=approach(dt,e.bank||0,clamp(e.turnRate*1.08,-.9,.9),4.1);
    e.yaw+=e.turnRate*dt;
    const speed=!Number.isFinite(dist)?clamp(this.player.speed+(len(sub(e,target))-200)*.04,85,166):
      away?174:flank?143:dist>1750?163:108+i%3*10;
    const factor=e.model==='b2'?.78:e.model==='shade'?1.11:e.model==='eagle'?1.06:1;
    e.speed=approach(dt,e.speed??100,speed*factor,1.45);
    const altitude=clamp(target.y+sin(phase*.45+i)*92+(flank?146:0)+(away?side*135:0),68,715);
    const ground=this.heightAt(e.x+sin(e.yaw)*96,e.z+cos(e.yaw)*96);
    const climb=clamp((max(ground+68,altitude)-e.y)*.51,-48,63);
    const old=vec(e.x,e.y,e.z);
    const horizontal=sqrt(max(0,e.speed**2-climb**2));
    e.x+=sin(e.yaw)*horizontal*dt;e.z+=cos(e.yaw)*horizontal*dt;
    e.y=max(e.y+dt*climb,this.heightAt(e.x,e.z)+32);
    e.pitch=approach(dt,e.pitch||0,Math.atan2(climb,horizontal),3.5);
    e.velocity=vec((e.x-old.x)/dt,climb,(e.z-old.z)/dt);
  }
  // Aircraft on both teams fire one guided round at range, or a short
  // stream of individual tracers when passing through gun range.
  engage(e:Unit,i:number,target:Target,dist:number,dt:number){
    const p=this.player;
    const signature=target===p?this.plane.signature||1:1;
    const onAxis=Number.isFinite(dist)&&dist<1470*signature&&
      dot(norm(sub(target,e)),forward(e.yaw,e.pitch))>.88&&this.visible(e,target);
    const tracking=e.missiles!==0&&onAxis&&dist>600&&e.cd<1.55&&
      !(target===p&&this.flareActive>0)&&this.time>=(this.missileReady.get(target)??0);
    if(e.tracked!==target)e.tracking=0;
    e.tracked=tracking?target:undefined;
    e.tracking=tracking?(e.tracking||0)+dt:0;
    if(target===p&&e.tracking>.22)this.lockedBy.push(e);
    const lockTime=e.ally&&this.wingOrders?.stance==='積極'?1.15:e.ally&&this.wingOrders?.stance==='慎重'?1.7:1.45;
    if(e.tracking>=lockTime&&e.cd<=0){
      this.launch(e,target,'airMissile',!!e.ally);
      this.missileReady.set(target,this.time+(target===p?3.8:6));
      this.sound('launch',1,e);
      e.tracking=0;e.cd=15+i%4;e.gunWait=1.1;
      return;
    }
    e.gunWait=(e.gunWait??1.4+i%3*.24)-dt;
    if(!onAxis||dist>rules.gunRange||dist<175){
      e.rounds=0;
      return;
    }
    if(e.gunWait>0||e.bullets===0)return;
    if(!e.rounds||e.gunTarget!==target){
      if(this.time<(this.gunReady.get(target)??0))return;
      this.gunReady.set(target,this.time+3.5);
      e.rounds=5;e.gunTarget=target;
      this.sound('airGun',1,e);
    }
    const lead=add(target,forward(target.yaw??0,target.pitch),(target.speed||0)*dist/920);
    this.launch(e,lead,'gun',!!e.ally);
    e.rounds--;
    e.gunWait=e.rounds>0 ? .075 : 4.6+i%3*.45;
  }
  squadron(dt:number){
    this.lockedBy.length=0;
    for(const a of [this.carrier,this.enemyCarrier])if(a)manageCarrier(this,a);
    const p=this.player;
    // Shift the combat area towards the pilot, but never follow an unlimited chase.
    const dx=p.x-this.sector.x,dz=p.z-this.sector.z;
    const bias=min(.65,1050/max(1,hypot(dx,dz)));
    const center=vec(this.sector.x+dx*bias,280,this.sector.z+dz*bias);
    const radius=this.level>=5?2050:1750;
    const rangeFromCenter=(o:Vec)=>hypot(o.x-center.x,o.z-center.z);
    for(const [i,e] of this.units.entries()){
      if(!e.hp||e.type==='hq')continue;
      e.hit-=dt;
      e.cd-=dt*(e.ally?this.wingSkill:this.difficulty);
      if(e.launchTime!==undefined){launchWing(e,dt);continue}
      if(e.type==='jet'&&this.wingOrders&&reserveFlight(this,e,i,dt))continue;
      const ship=e.type==='ship';
      const opponents=e.ally?this.entities:this.allies;
      const coastal=e.site==='battery';
      if(ship||coastal)navalActions(this,e,i,dt);
      if(coastal)continue;
      let target:Target|null=e.ally||this.deck==='landed'||this.deck==='launch'?null:p;
      let dist=target?len(sub(target,e)):Infinity;
      for(const o of opponents){
        if(!o.hp||o.type!=='jet')continue;
        const range=len(sub(o,e));
        if(range<dist*(target===p&&this.level===6?1.24:e.ally?1:.88)){target=o;dist=range}
      }
      if(e.ally&&e.type==='jet'&&this.wingOrders&&this.airOrder==='自由交戦'){
        target=assignedTarget(this,e,target,dist);
        dist=target&&'hp' in target?len(sub(target,e)):Infinity;
      }
      if(e.type==='jet'){
        const assigned=coordinate(this,e,target,dist);
        if(assigned!==target){target=assigned;dist=target?.hp?len(sub(target,e)):Infinity}
      }
      if(this.level===southern.level&&e.ally&&e.type==='jet'&&(!target||((e.slot??0)%3===0&&dist>700))){
        const vessel=this.objectives.find(o=>o.hp);
        if(vessel){target=vessel;dist=len(sub(vessel,e))}
      }
      if(e.ally&&e.type==='jet'){
        if(this.airOrder==='母艦護衛'&&this.carrier){
          const base=this.carrier;
          const intruder=this.entities.find(o=>o.hp&&o.type==='jet'&&len(sub(o,base))<1150);
          target=intruder??add(base,forward(i*2.4+this.time*.18),570);
          if(!intruder)target.y=250;
          dist=intruder?len(sub(target,e)):Infinity;
        }else if(this.airOrder==='艦隊攻撃'){
          const ship=this.objectives.find(o=>o.hp&&o.type==='ship');
          if(ship){
            target=ship;dist=len(sub(ship,e));
          }
        }
      }
      if(e.type==='jet'&&e.ally&&this.waypoint){
        target=add(this.waypoint,forward(i*2.4),190);dist=Infinity;
      }else if(e.type==='jet'&&e.ally&&this.focus?.hp){
        target=this.focus;dist=len(sub(target,e));
      }
      if(!target){
        if(!e.ally||e.type!=='jet')continue;
        const center=this.objectives.find(o=>o.hp)??this.beacon;
        target=add(center,forward(i*2.4+this.time*.15),690);
        target.y=280;
      }
      if(e.type==='jet'){
        const directed=e.ally&&(((this.level===southern.level||this.wingOrders?.mission==='対地攻撃')&&'type' in target&&target.type!=='jet')||this.waypoint||this.focus?.hp||
          (this.airOrder==='母艦護衛'&&this.carrier)||(this.airOrder==='艦隊攻撃'&&'type' in target&&target.type==='ship'));
        const range=rangeFromCenter(e);
        if(directed||range<radius*.73)this.regrouping.delete(e);
        else if(range>radius)this.regrouping.add(e);
        if(!directed&&(this.regrouping.has(e)||rangeFromCenter(target)>radius+240)){
          // Stagger re-entry points so returning flights do not stack up.
          const rally=add(center,forward(i*2.4+this.time*.07),530+i%3*110);
          this.maneuver(e,i,rally,Infinity,dt);
          this.engage(e,i,target,dist,dt);
          continue;
        }
        this.maneuver(e,i,target,dist,dt);
        if('type' in target&&target.type!=='jet'){
          if(e.missiles!==0&&e.cd<=0&&dist<1250&&dist>300&&this.time>=(this.missileReady.get(target)??0)
            &&dot(norm(sub(target,e)),forward(e.yaw,e.pitch))>.76&&this.visible(e,target)){
            this.launch(e,target,'airMissile',true);
            this.sound('launch',1,e);
            this.missileReady.set(target,this.time+4);
            e.cd=15+i%4;
          }
        }else this.engage(e,i,target,dist,dt);
        continue;
      }
      const signature=target===p?this.plane.signature||1:1;
      if(e.type==='sam'&&e.equipment===4){
        if(dist<2100&&e.cd<=0){
          for(const ally of this.allies)if(ally.hp&&ally.type==='sam'&&ally!==e)ally.cd-=1;
          e.cd=8;
        }
        continue;
      }
      const reach=e.type==='sam'&&e.equipment===0?820:e.type==='sam'&&e.equipment===1?1620:1350;
      if(e.cd>0||dist>reach*signature||dist<130)continue;
      if(ship&&(dist>960||dot(sub(target,e),forward(target.yaw??0,target.pitch))>dist*.45))continue;
      if(ship&&this.time<(this.gunReady.get(target)??0))continue;
      if(this.time<(this.missileReady.get(target)??0)||!this.visible(e,target))continue;
      e.cd=(ship?15:13)+(i%4)*1.5;
      this.missileReady.set(target,this.time+(ship?1.6:5));
      if(e.type==='sam'&&e.equipment!==0){
        this.launch(e,target,'sam',!!e.ally);this.sound('launch',1,e);
        if(target===p)this.sound('alert');
      }else{
        this.gunReady.set(target,this.time+4);
        this.sound('shipGun',1,e);
        const lead=add(target,forward(target.yaw??0,target.pitch),dist/920*(target.speed||110));
        this.launch(e,lead,'gun',!!e.ally);
      }
    }
    if(this.lockedBy.length&&this.time>=this.nextThreat){
      this.sound('threat');this.nextThreat=this.time+1.16;
    }
  }
  countermeasures(dt:number,pressed:boolean){
    this.flareCooldown=max(0,this.flareCooldown-dt);
    this.flareActive=max(0,this.flareActive-dt);
    const p=this.player;
    if(pressed&&!this.flarePressed&&!this.flareCooldown){
      this.flareActive=1.6;this.flareCooldown=rules.flareReload;
      const right=forward(p.yaw+PI/2),f=forward(p.yaw,p.pitch);
      for(const side of [-1,1])for(let i=0;i<4;i++){
        const pos=add(add(p,f,this.plane.tail),right,side*this.plane.tip[0]*.46);
        const v=add(add(vec(),f,p.speed*.68-i*7),right,side*(36+i*12));
        v.y+=i*9-9;
        this.decoys.push({...pos,v,life:1.9+i*.12,hp:1});
      }
    }
    this.flarePressed=pressed;
    for(const d of this.decoys){
      d.life-=dt;
      d.v.y-=dt*14;
      Object.assign(d,add(d,d.v,dt));
      if(d.life<=0||d.y<=this.heightAt(d.x,d.z))d.hp=0;
    }
    this.decoys=this.decoys.filter(d=>d.hp);
    if(this.flareActive<=0||!this.decoys.length)return;
    for(const s of this.shots){
      if(s.target!==p||(s.kind!=='airMissile'&&s.kind!=='sam'))continue;
      s.target=this.decoys.reduce((best,d)=>len(sub(d,s.pos))<len(sub(best,s.pos))?d:best);
    }
  }
  projectiles(dt:number,playerDelta=vec()){
    const p=this.player;
    intercept(this,dt);
    for(const s of this.shots){
      if(s.life<=0)continue;
      const old=s.pos;
      const mine=s.kind==='fox'||s.kind==='cannon';
      const missile=s.kind!=='gun'&&s.kind!=='cannon';
      if(s.cruise)s.speed=min(s.cruise,s.speed+dt*1670);
      if(missile&&s.target?.hp){
        let goal:Vec=s.target;
        if(s.kind==='naval'&&'type' in s.target&&s.target.type!=='ship'){
          const distance=hypot(goal.x-old.x,goal.z-old.z);
          goal=vec(goal.x,goal.y+3+min(260,distance*.26),goal.z);
        }
        const chasing=mine&&'type' in s.target&&s.target.type==='jet';
        if(chasing)goal=chasePoint(old,s.target as Unit);
        else if(mine&&'velocity' in s.target){
          const v=(s.target as Unit).velocity;
          if(v){
            const d=sub(goal,old),dv=dot(d,v),vv=s.speed*s.speed-dot(v,v);
            if(vv>0)goal=add(goal,v,max(0,(dv+sqrt(dv*dv+vv*dot(d,d)))/vv-dt));
          }
        }
        const toward=norm(sub(goal,old));
        // Limit angular travel per tick and lose lock beyond the seeker cone.
        const angle=Math.acos(clamp(dot(toward,s.dir),-1,1));
        const limit=chasing?1.65:mine?1.12:s.kind==='naval'?1.25:s.kind==='sam'?.76:.6;
        if(angle>1.32)s.target=null;
        else if(angle<=limit*dt)s.dir=toward;
        else{
          const tangent=norm(add(toward,s.dir,-cos(angle)));
          const step=limit*dt;
          s.dir=add(add(vec(),s.dir,cos(step)),tangent,sin(step));
        }
      }
      s.pos=add(old,s.dir,dt*s.speed);
      s.life-=dt;
      s.age=(s.age??0)+dt;
      if(missile&&s.age<=rules.burnTime&&(s.smoke-=dt)<=0){
        s.smoke=s.kind==='naval'?.075:.036;
        this.trails.push({pos:old,life:.75,mine:mine||!!s.ally,prev:s.lastSmoke});
        s.lastSmoke=old;
      }
      if(s.target&&'life' in s.target&&closest(old,s.pos,s.target)<20){
        this.burst(s.pos,12,9,'#ffbd66');s.life=0;continue;
      }
      const targets=mine||s.ally?this.entities:this.allies;
      let first=sceneryContact(old,s.pos,this.boxes);
      let victim:Unit|Player|null=null;
      let surface:'water'|'ground'='ground';
      if(s.pos.y<=this.heightAt(s.pos.x,s.pos.z)){
        let lo=0,hi=1;
        const step=sub(s.pos,old);
        for(let i=0;i<10;i++){
          const t=(lo+hi)*.5,q=add(old,step,t);
          if(q.y>this.heightAt(q.x,q.z))lo=t;else hi=t;
        }
        if(hi<first){
          first=hi;
          if(old.y+step.y*hi<=.001)surface='water';
        }
      }
      for(const e of targets){
        if(!e.hp)continue;
        const radius=e.type==='jet'?e.r+dt*(e.speed||0):180;
        if(abs(e.x-old.x)>radius+10||abs(e.z-old.z)>radius+10)continue;
        if(e.type==='jet'&&closest(old,s.pos,e)>radius)continue;
        const t=e.type==='jet'?airContact(old,s.pos,e,this.plane,
          e.velocity?add(vec(),e.velocity,dt):vec(),this.time):structureContact(old,s.pos,e);
        if(t<first){victim=e;first=t}
      }
      if(!mine&&!s.ally&&this.deck!=='landed'&&this.deck!=='launch'){
        const t=airContact(old,s.pos,p,this.plane,playerDelta,this.time);
        if(t<first){victim=p;first=t}
      }
      if(first===Infinity)continue;
      s.life=0;
      const pos=add(old,sub(s.pos,old),first);
      if(victim&&'type' in victim){
        let damage=missile?rules.damage:rules.gunDamage;
        if(mine){
          this.hits[missile?1:0]++;
        }
        if(s.kind==='cannon'&&this.plane.id==='zero')damage*=2;
        if(s.kind==='fox'&&this.plane.id==='b2'&&victim.type!=='jet')damage*=2;
        this.hit(victim,damage,mine,pos);
      }else if(victim){
        if(this.safe<=0){
          const bullet=s.kind==='gun';
          this.safe=bullet?.14:rules.safe;
          if(!bullet){
            this.strike={age:0,bearing:wrap(aimAngle(s.dir,vec())-p.yaw)};
            this.burst(pos,22,2.3,'#ff9c31');
            this.sound('missileHit',1,old);
          }else if(this.flash<=0)this.sound('damage');
          this.flash=bullet?.18:.46;
          p.hp=max(0,p.hp-(bullet?rules.gunDamage:rules.damage));
        }
      }else if(mine)this.burst(pos,missile?16:3,missile?13:3,surface==='water'?'#b3edff':'#ffaa53');
      if(missile){
        this.impacts.push({pos,age:0,mine,kind:victim?(victim.hp?'hit':'kill'):surface});
      }
    }
    this.shots=this.shots.filter(s=>s.life>0);
    let closestThreat=Infinity;
    for(const shot of this.shots){
      if(shot.target!==p||(shot.kind!=='sam'&&shot.kind!=='airMissile'))continue;
      const distance=len(sub(shot.pos,p));
      if(distance<190&&!shot.passed){shot.passed=true;this.sound('flyby',1,shot.pos)}
      closestThreat=min(distance,closestThreat);
    }
    if(closestThreat<1200&&this.time>=this.nextBeep){
      const urgency=1-closestThreat/1200;
      this.sound('incoming',urgency);
      this.nextBeep=this.time+.115+.29*(1-urgency);
    }else if(closestThreat>=1200)this.nextBeep=0;
    this.trails=this.trails.filter(t=>(t.life-=dt)>0);
    this.effects(dt);
  }
  effects(dt:number){
    if(this.strike&&(this.strike.age+=dt)>1.12)this.strike=undefined;
    this.impacts=this.impacts.filter(hit=>(hit.age+=dt)<.86);
    if(this.time>=this.smokeAt&&!this.result){
      this.smokeAt=this.time+.083;
      const emit=(pos:Vec,size:number,life:number)=>{
        this.smoke.push({pos,size,life,age:0,drift:Math.random()-.5});
      };
      const p=this.player;
      if(p.hp>0&&p.hp<=this.plane.hp*.5)emit(add(p,forward(p.yaw,p.pitch),this.plane.tail),1.4,.96);
      for(const e of this.units){
        if(!e.hp||e.hp>e.maxHp*.5)continue;
        if(e.type==='jet')emit(add(e,forward(e.yaw,e.pitch),-8),2.6,1.75);
        else if(this.smokeAt% .25<.084){
          const large=e.type==='hq'||e.primary;
          emit(vec(e.x,e.y+(large?25:12),e.z),large?17:9,4.8);
        }
      }
    }
    this.smoke=this.smoke.filter(s=>{
      s.age+=dt;
      s.pos.y+=dt*(s.size>5?22:5);
      s.pos.x+=(s.drift*4+3)*dt;
      return s.age<s.life;
    });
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
  surface(x:number,z:number){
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
        if(e.site){
          const [w,l,h]=e.site==='fortress'?[106,81,52]:e.site==='hangar'?[62,64,35]:
            e.site==='magazine'?[73,52,33]:[60,38,28];
          if(abs(e.yaw)===PI/2?dx<l&&dz<w:dx<w&&dz<l)top=e.y+h;
        }else if(dx<92&&dz<60)top=e.y+(dx<60&&dz<42?55:17);
      }else if(dx<15&&dz<9)top=e.y+18;
      if(top>y){y=top;name=e.type==='ship'?'艦船':'施設'}
    }
    return {y,name};
  }
  contact(dir:Vec){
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
  step(dt:number,input:PilotInput){
    if(this.result)return;
    const p=this.player;
    const before=vec(p.x,p.y,p.z);
    const dir=(this.carrier&&deckFlight(this,dt,input))||advanceFlight(this,dt,input);
    if(this.deck==='parked')return;
    this.time+=dt;
    const load=p.speed*hypot(this.turn*cos(p.pitch),this.pitchRate)/9.81;
    this.strain=approach(dt,this.strain,clamp((load-5)/8,0,1),load>5?1.3:2.1);
    recordTrack(this);
    if(!this.deck)tryLanding(this);
    this.warning=max(0,this.warning-dt);
    if(this.deck!=='landed'&&this.deck!=='launch')this.contact(dir);
    if(this.result)return;
    this.camYaw=approach(dt,this.camYaw,p.yaw,this.precision?15:10);
    this.camPitch=approach(dt,this.camPitch,p.pitch,this.precision?15:10);
    this.camRoll=approach(dt,this.camRoll,p.roll*.43,6);
    this.safe-=dt;this.flash-=dt;this.next-=dt;
    if(!this.limited&&p.ammo<this.capacity){
      this.refill+=dt;
      if(this.refill>=rules.refill){p.ammo++;this.refill-=rules.refill}
    }else this.refill=0;
    this.countermeasures(dt,!!input.flare);
    if(!this.trial)this.squadron(dt);
    this.projectiles(dt,sub(p,before));
    const servicing=this.deck==='landed'||this.deck==='launch';
    const lock=servicing?null:this.acquire();
    if(lock&&lock!==this.target)this.sound('lock');
    this.target=lock;
    this.cannon(dt,!servicing&&input.gun);
    if(!servicing&&input.fire&&p.ammo&&this.next<=0){
      this.launch(p,lock,'fox');p.ammo--;this.next=rules.cooldown;
      this.sound('fire');
    }
    if(!p.hp)this.result='loss';
    else if(this.trial)return;
    else if(this.carrier&&!this.carrier.hp){
      this.result='loss';this.reason='味方空母が沈没';
    }else{
      if(!this.objectivesMet&&this.objectives.every(e=>!e.hp)){
        this.objectivesMet=true;
        this.sound('objective');
        if(this.deck==='return'||this.deck==='final')this.deck=null;
      }
      if(this.objectivesMet&&(this.carrier?this.deck==='landed':
        hypot(p.x-this.beacon.x,p.z-this.beacon.z)<180))this.result='win';
    }
  }
}

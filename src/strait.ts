import type {Unit} from './types.ts';

type Spawn=(type:Unit['type'],name:string,x:number,y:number,z:number,hp:number,primary?:boolean)=>Unit;
export const bastions=[360,1320,2280,3240];
export const straitSky=Array.from({length:10},(_,i)=>[
  (i%5-2)*485+80,180+(i*71)%250,1520+(i%3)*186+Math.floor(i/5)*970
]);

export function straitFleet(spawn:Spawn,ally:boolean){
  const sign=ally?1:-1,side=ally?'味方':'敵';
  const carrier=spawn('ship',ally?'味方空母 はくほう':'敵空母 ノーザン',-sign*180,18,1800-sign*2090,14,true);
  carrier.required=!ally;
  for(let i=0;i<12;i++){
    const lane=i%6,front=i<6;
    const command=!front&&(lane===1||lane===4);
    const name=command?'指揮巡洋艦':lane%2?'駆逐艦':'防空艦';
    const x=(lane-2.5)*435+sign*(front?93:64);
    const z=1800-sign*((front?428:1140)+(lane*137%365));
    const e=spawn('ship',side+name+' '+(i+1).toString().padStart(2,'0'),x,12,z,command?6:5);
    e.required=command&&!ally;
    e.lane=(lane-2.5)*435;
    e.screen=front;
    e.commandShip=command;
    e.speed=front?24:14;
    e.salvo=2.5+i*1.16;
  }
  // Both banks have four interconnected, independently destructible batteries.
  const bank=ally?-1:1;
  for(const [i,z] of bastions.entries()){
    const label=(ally?'西岸':'東岸')+' 0'+(i+1);
    const fort=spawn('hq',label+' 要塞',bank*1800,75,z,5);
    fort.site='fortress';fort.yaw=bank*Math.PI/2;
    const battery=spawn('sam',label+' 対艦砲台',bank*1665,75,z-174,3);
    battery.site='battery';battery.yaw=bank*Math.PI/2;
    const sam=spawn('sam',label+' 防空陣地',bank*1675,75,z+161,2);
    sam.yaw=bank*Math.PI/2;
  }
  return carrier;
}

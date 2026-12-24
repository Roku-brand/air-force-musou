import type {Unit} from './types.ts';

type Enemy=(type:Unit['type'],name:string,x:number,y:number,z:number,hp:number,primary?:boolean)=>Unit;
export const raidSAM=[[-1400,3230],[-790,3070],[-850,4060],[-540,3750],[-170,3020],[310,3540],[680,3840],[1450,3170],[1450,4080],[155,4140]];
export const piers=[555,866,1177];
export function baseTargets(enemy:Enemy){
  const command=enemy('hq','海軍司令部',-100,12,3930,5,true);
  command.required=true;
  function structure(name:string,site:Unit['site'],x:number,z:number,hp:number,r:number,required=false){
    const b=enemy('hq',name,x,12,z,hp);
    Object.assign(b,{site,r,required,yaw:0});
  }
  structure('沿岸要塞','fortress',100,3160,4,83,true);
  structure('地下火薬庫','magazine',-395,3420,3,62,true);
  for(let i=0;i<3;i++){
    structure('航空格納庫 0'+(i+1),'hangar',-1230,3340+i*255,2,54);
    structure('港湾倉庫 0'+(i+1),'warehouse',piers[i],4010,2,47);
    const ship=enemy('ship','停泊艦 0'+(i+1),piers[i]+67,12,3390,3);
    ship.moored=true;
  }
  for(const [i,x] of [-1420,-585,300,1500].entries()){
    const battery=enemy('sam','沿岸対艦砲台 0'+(i+1),x,12,3000,2);
    battery.site='battery';battery.r=35;
  }
  const carrier=enemy('ship','敵空母 アトラス',1430,18,2060,12);
  carrier.primary=true;
  enemy('ship','巡洋艦 01',1070,12,1830,5);
  enemy('ship','巡洋艦 02',1820,12,1680,5);
  enemy('ship','防空艦 03',1290,12,1410,4);
}

// Shared footprints for the port, the road grid and the city skyline.
export const skyline=Array.from({length:104},(_,i)=>{
  const row=Math.floor(i/26),col=i%26;
  return {x:(col-12.5)*113,z:4450+row*155,w:44+i*37%39,d:61+i*17%42,
    h:23+(i*71%82)+(col>9&&col<18&&row>0?52+i*43%120:0)};
});
export const passages=[[-481,3618,12],[-315,3986,11],[44,3427,14]];
export const barracks=[-740,196,1320].flatMap(x=>[3115,3500,3920,4190]
  .filter(z=>!(x===196&&z===3115||x===1320&&z<3800))
  .flatMap(z=>[z-38,z+38].map(center=>({x,z:center,rx:45,rz:25.5,y:27.5}))));
export const yardObstacles=[
  ...barracks,
  ...passages.map(([x,z,n])=>({x,z,rx:9,rz:n*10,y:23.5})),
  ...skyline.map(b=>({x:b.x,z:b.z,rx:b.w/2,rz:b.d/2,y:9+b.h})),
  ...piers.flatMap(x=>[{x,z:3435,rx:29,rz:272,y:10},{x,z:3525,rx:19,rz:20,y:84}]),
  {x:-1090,z:3720,rx:164,rz:660,y:10.5},
  {x:-1200,z:4130,rx:23,rz:23,y:85},
  {x:895,z:3710,rx:470,rz:96,y:10},
  ...Array.from({length:6},(_,i)=>({x:790+(i%3)*96,z:4150+Math.floor(i/3)*87,rx:35,rz:35,y:45})),
];

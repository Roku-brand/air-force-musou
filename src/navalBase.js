import {piers,skyline,passages,barracks} from './raid.ts';

// One batched mesh per finish for the static district. Damageable structures
// are separate actors so that their aiming points, smoke and destruction agree.
export function navalBase({Assembly,alloy,unlit,paintMap,black,steel,iron,glass,pale,gold,red}){
  const cement=alloy(0x949796,.12,.82),asphalt=alloy(0x404850,.05,.86);
  const rust=alloy(0xb44628),blue=alloy(0x356081),green=alloy(0x56645b);
  const white=alloy(0xf4efd9),beacon=unlit(0xffd37b);
  const a=new Assembly();
  function road(x,z,w,d){
    a.block(asphalt,x,9.32,z,w,.5,d);
    const vertical=d>w;
    for(let j=-Math.max(d,w)/2+10;j<Math.max(d,w)/2;j+=23){
      a.block(white,x+(vertical?0:j),9.65,z+(vertical?j:0),vertical?.65:10,.1,vertical?10:.65);
    }
  }
  for(const z of [3270,3630,3810,4300])road(-291,z,1360,23);
  for(const x of [-823,-657,-222,251,368])road(x,3670,22,1320);
  for(const z of [3810,4299])road(980,z,1210,24);
  road(1410,3660,23,1300);
  // Runway 36, threshold bars, approach lights, taxiway, aprons and tower.
  a.block(cement,-1090,9.2,3720,328,1.55,1320);
  a.block(asphalt,-1008,10,3720,94,.58,1290);
  a.block(asphalt,-1101,10,3720,42,.62,1260);
  a.block(gold,-1101,10.4,3720,1.6,.12,1259);
  for(const side of [-1,1]){
    a.block(white,-1008+side*43,10.42,3720,1.7,.14,1275);
    for(let i=0;i<48;i++)a.block(beacon,-1008+side*46,10.7,3090+i*26,1.3,.8,2);
    for(let i=-5;i<=5;i++)a.block(white,-1008+i*7,10.44,3720+side*611,3.6,.16,39);
  }
  for(let i=0;i<30;i++)a.block(white,-1008,10.42,3160+i*39,2,.1,20);
  for(const z of [3340,3595,3850]){
    a.block(cement,-1187,9.3,z,198,1.55,174);
    a.block(gold,-1140,10.55,z,77,.22,2);
    a.block(asphalt,-1060,10.3,z,74,.18,26);
    for(let i=-2;i<=2;i++)a.block(white,-1144,10.36,z+i*34,31,.15,1.8);
    for(const dz of [-51,51]){
      const x=-1140;
      a.body(pale,x,[[z+dz-10,12,.5],[z+dz,12,1.8],[z+dz+10,12,.03]],undefined,8);
      a.quad(steel,[x-9,12,z+dz-3],[x,12,z+dz+4],[x+9,12,z+dz-3],[x,12,z+dz-1]);
      a.block(blue,x,13.5,z+dz-7,.6,4,3);
    }
  }
  a.block(cement,-1200,36,4130,25,55,23,.68);
  a.block(white,-1200,62,4130,35,9,35);
  a.block(glass,-1200,70,4130,36,9,36,1.18);
  a.block(white,-1200,76,4130,44,3,44);
  a.ball(pale,-1200,81,4130,6,6,6);
  // Deep-water berths and travelling gantry cranes.
  a.block(cement,895,2,3710,940,16,192);
  for(const x of piers){
    a.block(asphalt,x,2,3435,58,16,544);
    for(const side of [-1,1]){
      a.block(gold,x+side*26,10.2,3435,1.4,.4,536);
      for(let i=0;i<14;i++)a.block(black,x+side*30,6,3190+i*32,3,9,6);
      for(const dz of [-16,16])a.tube(rust,[x+side*17,10,3525+dz],[x+side*8,68,3525+dz*.53],2.1);
      a.tube(steel,[x,93,3525],[x+side*71,67,3525],.65);
    }
    a.block(rust,x,77,3525,7,36,7);
    a.block(rust,x+27,65,3525,157,5,10);
    a.block(white,x-37,71,3525,23,11,12);
    a.tube(iron,[x+82,65,3525],[x+82,32,3525],.8);
    a.block(gold,x+82,31,3525,14,4,7);
    for(let i=0;i<30;i++){
      a.block([rust,green,blue,steel][i%4],x-87+(i%10)*22,14+8*Math.floor(i/10),3740,20,8,9);
    }
  }
  for(let i=0;i<6;i++){
    const x=790+(i%3)*96,z=4150+Math.floor(i/3)*87;
    a.tube(pale,[x,9,z],[x,44,z],35,35,24);
    for(const y of [16,38])a.tube(rust,[x,y,z],[x,y+3,z],35.3,35.3,24);
    a.tube(steel,[x,44,z],[x,47,z],35.5,29,24);
    a.tube(iron,[x,14,z-34],[x,14,z-54],2);
  }
  // Blast walls, maintenance bays, covered links and the perimeter road.
  const berm=alloy(0x646b52);
  for(const [x,z,w,d] of [[-395,3420,345,208],[-100,3930,460,207],[100,3160,260,193]]){
    a.block(cement,x,9.5,z,w,1.1,d);
    for(const side of [-1,1]){
      for(const half of [-1,1])a.block(berm,x+half*(w*.25+10),13,z+side*d/2,w*.5-20,9,10,.56);
      a.block(berm,x+side*w/2,13,z,10,9,d,.57);
      for(let i=0;i<5;i++){
        const px=x+side*(w*.5-9),pz=z-d*.43+i*d*.21;
        a.tube(steel,[px,9,pz],[px,25,pz],.71);
        a.block(beacon,px,25,pz,3,1,2);
      }
    }
  }
  for(const {x,z} of barracks){
    a.block(steel,x,16,z,84,14,46);
    a.block(pale,x,25,z,90,5,51,.73);
    for(let i=-2;i<=2;i++)a.block(iron,x+15*i,15,z-23.5,8,10,2);
  }
  for(const [x,z,n] of passages){
    a.block(iron,x,15,z,13,12,n*20);
    a.block(cement,x,22,z,17,3,n*20);
    for(let i=0;i<n;i++)a.block(steel,x,19,z-n*10+i*20,18,8,1.5);
  }
  for(const x of [-1560,-1340,1550]){
    for(let i=0;i<50;i++){
      const z=3010+i*23;
      a.tube(green,[x+Math.sin(i*14)*16,9,z],[x+Math.sin(i*14)*16,25+i%8,z],9+i%5,1.2,6);
    }
  }
  // Several elevations and facades keep the city readable behind the docks.
  const facades=['#71818a','#b9ada0','#9caab0','#6e7479'].map((color,i)=>alloy(0xffffff,.22,.64,{map:paintMap(256,c=>{
    c.scale(4,4);c.fillStyle=color;c.fillRect(0,0,256,256);
    for(let y=12;y<249;y+=i===1?28:18)for(let x=6;x<247;x+=22){
      c.fillStyle=(x+3*y+i)%13===0?'#edce89':'#293f51';c.fillRect(x,y,15,10);
    }
  })}));
  for(let i=0;i<5;i++)road(0,4372+i*155,3020,22);
  for(let i=-6;i<=6;i++)road(i*226,4680,24,647);
  skyline.forEach(({x,z,w,d,h},i)=>{
    a.block(cement,x,9.4,z,95,1.2,119);
    a.block(facades[i%4],x,9+h/2,z,w,h,d);
    a.block(pale,x,9+h,z,w+2,1,d+2);
    a.block(steel,x+5,12+h,z,w*.48,6,d*.47);
    if(h>145){
      a.tube(iron,[x,9+h,z],[x,29+h,z],1);
      a.ball(red,x,30+h,z,1.5,1.5,1.5);
    }
  });
  function facility(kind){
    const b=new Assembly();
    if(kind==='fortress'){
      b.block(cement,0,5,0,206,19,158,.84);
      b.block(green,0,21,0,161,16,112,.81);
      b.block(iron,0,30,0,103,6,71);
      b.block(cement,0,34,0,109,4,77);
      b.ball(pale,0,38,0,17,16,17);
      for(const side of [-1,1])for(const z of [-49,49]){
        const x=side*64;
        b.tube(iron,[x,14,z],[x,26,z],20,17,14);
        b.block(green,x,30,z,28,12,26,.79);
        for(const k of [-1,1])b.tube(steel,[x+4*k,30,z],[x+4*k,37,z-44],1.87,1.35);
      }
    }else if(kind==='battery'){
      b.block(cement,0,0,0,60,8,45);
      for(let i=-2;i<=2;i++){
        b.tube(green,[i*9,5,16],[i*9,22,-16],4);
        b.tube(black,[i*9,22,-16],[i*9,23,-18],3.6);
      }
    }else if(kind==='magazine'){
      b.block(cement,0,0,0,146,9,105);
      for(const x of [-44,0,44]){
        b.tube(green,[x,6,-43],[x,6,43],21,21,18);
        b.block(cement,x,10,-43,38,24,5);
        b.block(iron,x,8,-46,25,18,3);
        b.block(gold,x,18,-48,26,2,1);
        for(let y=2;y<16;y+=3)b.block(steel,x,y,-48,24,.5,.5);
      }
    }else{
      const hangar=kind==='hangar',w=hangar?123:112,d=hangar?128:68;
      b.block(hangar?steel:blue,0,12,0,w,30,d);
      b.block(pale,0,28,0,w+3,6,d+2,.85);
      if(hangar){
        b.block(iron,w/2,10,0,2,24,102);
        for(let i=-5;i<=5;i++)b.block(steel,w/2+2,10,i*9,1,24,1);
      }
      for(let j=-4;j<=4;j++)b.block(glass,j*11,18,-d/2-1,9,5,1);
    }
    return b.finish();
  }
  return {district:a.finish(),facility};
}

import {bastions} from './strait.ts';

// One batched group for the fixed revetments, service roads and observation towers.
// Weapons, bunkers and their damage states are separate actors.
export function fortifiedBanks({Assembly,alloy,unlit,steel,iron,pale}){
  const a=new Assembly(),stone=alloy(0x817f75),concrete=alloy(0x565e61);
  const road=alloy(0x333a3d),glass=alloy(0x152b37),lamp=unlit(0xffdf92);
  for(const bank of [-1,1]){
    const flag=unlit(bank===1?0xff4430:0x3acaef);
    const block=(m,x,y,z,w,h,d,taper=1)=>a.block(m,bank*x,y,z,w,h,d,taper);
    block(road,1950,72,1800,43,1.2,4070);
    for(let i=0;i<98;i++){
      const z=-140+i*40;
      block(pale,1950,72.7,z,1.2,.15,20);
      block(stone,1620,73,z,24,19,39,.86);
      block(concrete,1620,84,z,25,4,39);
      block(iron,1606,78,z,5,21,8);
      if(i%3===0)block(flag,1605,85,z,3,4,11);
    }
    for(const z of bastions){
      block(road,1795,72,z,305,1,27);
      block(concrete,1795,72,z,248,3,218);
      for(const sign of [-1,1]){
        block(stone,1800,79,z+sign*112,210,19,14,.82);
        block(iron,1800,90,z+sign*112,200,4,15);
        block(concrete,1668,72,z+sign*166,79,2,88);
        for(let j=0;j<5;j++){
          block(stone,1720+j*44,83,z+sign*245,36,24,89,.74);
          block(iron,1701+j*44,80,z+sign*245,2,12,47);
        }
      }
      const t=z+342;
      block(concrete,1740,108,t,47,76,52,.73);
      block(iron,1740,147,t,62,9,61);
      block(glass,1740,157,t,54,11,54);
      block(pale,1740,165,t,60,5,60);
      block(flag,1712,142,t,3,7,39);
      a.tube(steel,[bank*1740,165,t],[bank*1740,215,t],3,1.2);
      a.ball(lamp,bank*1740,216,t,2.6,2.6,2.6);
      for(let j=-2;j<=2;j++)block(steel,1740,193+j*3,t,6,2,47-j*j*3);
      for(let k=0;k<6;k++){
        const x=1660+44*k;
        block(concrete,x,81,z-375,41,20,82,.85);
        block(stone,x,92,z-375,43,4,84);
        block(iron,x,83,z-333,19,13,3);
      }
    }
  }
  return a.finish();
}

import {bastions} from './strait.ts';
import {yardObstacles} from './raid.ts';
import {min,max,hypot,abs,clamp} from './math.ts';
import type {Unit,Vec} from './types.ts';

type Height=(x:number,z:number)=>number;
export interface Tile {
  x:number;z:number;w:number;width:number;depth:number;h:number;peak:number;steps:number;
  heights:Float32Array;seed:number;base:boolean;fort:boolean;at:Height;
}
export interface Terrain {tiles:Tile[];heightAt:Height}
export interface Obstacle {x:number;z:number;rx:number;rz:number;y:number}

// The simulation, Three.js and the fallback renderer share the same height samples.
export function rand(seed:number){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
}
export const field=Float32Array.from({length:256*256},rand(7319));
const sample=(x:number,z:number)=>field[(x&255)+((z&255)<<8)];
export const lerp=(a:number,b:number,v:number)=>a+(b-a)*v;
export const curve=(a:number)=>a*a*(3-2*a);
export function noise(x:number,z:number){
  const i=Math.floor(x),j=Math.floor(z),u=curve(x-i),v=curve(z-j);
  return lerp(lerp(sample(i,j),sample(i+1,j),u),lerp(sample(i,j+1),sample(i+1,j+1),u),v);
}
const landscapes:Terrain[]=[];
export function landscape(level:number,entities:Unit[]):Terrain{
  if(landscapes[level])return landscapes[level];
  const tiles:Tile[]=[],rng=rand(313+level);
  function island(x:number,z:number,w:number,d:number,h:number,seed:number,base=false,fort=false){
    const steps=seed===922?208:seed===911?196:fort?168:base?42:w>300?82:54;
    const heights=new Float32Array((steps+1)**2);
    const width=w*2.7,depth=d*2.7;
    let peak=0;
    for(let i=0;i<heights.length;i++){
      const xx=(i%(steps+1)/steps-.5)*width,zz=(Math.floor(i/(steps+1))/steps-.5)*depth;
      const a=xx/w,b=zz/d;
      const warped=hypot(a+.22*(noise(b*4,seed)-.5),b+.39*(noise(a*3,seed+1)-.5));
      let ridges=0;
      for(let s=1;s<48;s*=2){
        const n=noise(a*s*2+seed,b*s*2+seed*1.47);
        ridges+=(1-abs(2*n-1)-.43)/s;
      }
      let y=(.82-warped)*h*(.86+noise(seed+a*3,b*3)*.38)+ridges*h*.36;
      if(base)y=lerp(h-3,y,curve(clamp((warped-.33)/.38,0,1)));
      else if(y<0)y*=1.6;
      if(warped>1.05)y=min(y,-(warped-1.05)*93);
      if(fort){
        // A fortified 203 m hill, a level airstrip and a sheltered bay to the east.
        const px=x+xx,pz=z+zz;
        y=min(180,y*.83+ridges*32);
        const strip=max(abs(px+815)-185,abs(pz-2510)-622);
        y=lerp(9,y,curve(clamp(strip/145,0,1)));
        const bay=max(530-px,pz-3060);
        y=lerp(-18,y,curve(clamp(bay/180,0,1)));
        for(const e of entities){
          if(e.type!=='sam'&&e.type!=='hq')continue;
          const dist=hypot(px-e.x,pz-e.z);
          y=lerp(e.y-3,y,curve(clamp((dist-(e.primary?155:58))/190,0,1)));
        }
      }
      if(seed===922){
        // A gun terrace along the inner edge, steep ravines and a high crest.
        const px=abs(x+xx),pz=z+zz;
        const coast=1490+88*Math.sin(pz*.0039)+36*(noise(pz*.009,seed)-.5);
        const inland=px-coast;
        const ridge=curve(clamp((px-1990)/860,0,1));
        y=lerp(-18,72,curve(clamp((inland+36)/80,0,1)));
        y+=ridge*(255+noise(px*.002,pz*.002)*400+ridges*180);
        y=lerp(y,-18,curve(clamp(max(abs(pz-1800)-3100,px-3550)/600,0,1)));
      }
      if(seed===911){
        const px=x+xx,pz=z+zz;
        const coast=max(abs(px)-1610,2890-pz,pz-5110);
        const inlet=max(abs(px-896)-465,pz-3700);
        const edge=coast+(noise(px*.006,pz*.006)-.52)*125;
        y=lerp(9,-18,curve(clamp(edge/124,0,1)));
        y=lerp(-18,y,curve(clamp(inlet/54,0,1)));
      }
      heights[i]=max(-18,y);
      peak=max(peak,heights[i]);
    }
    // Interpolate across the same diagonal as Three.PlaneGeometry.
    const at=(px:number,pz:number)=>{
      const u=((px-x)/width+.5)*steps,v=((pz-z)/depth+.5)*steps;
      if(u<0||u>=steps||v<0||v>=steps)return 0;
      const i=Math.floor(u),j=Math.floor(v),s=u-i,t=v-j;
      const a=i+j*(steps+1),b=a+steps+1;
      return s+t<1?heights[a]*(1-s-t)+heights[a+1]*s+heights[b]*t:
        heights[b+1]*(s+t-1)+heights[b]*(1-s)+heights[a+1]*(1-t);
    };
    tiles.push({x,z,w,width,depth,h,peak,steps,heights,seed,base,fort,at});
  }
  const high=level===2;
  for(let i=0;i<(level>=6?0:level>=3?15:28);i++){
    const side=i%2?1:-1,z=-2200+i*393+rng()*290;
    const axis=high?-.575*z:level===1?.59*z:0;
    const w=(high?480:145)+rng()*360;
    const x=axis+side*(w+(level>=3?2200:360)+rng()*1230);
    island(x,z,w,w*(.66+rng()),w*(high?.65:.115+rng()*.143),rng()*80);
  }
  if(level===7){
    // Mainland behind the patrol, with a port at the mouth of the bay.
    island(0,-3020,5800,1780,595,72);
    island(-2480,20,1420,2270,475,96);
    island(2110,-680,1190,1770,355,36);
    island(-1730,1980,410,690,152,88);
    island(1510,1610,395,510,132,119);
    island(1990,2110,195,270,69,32);
    island(2600,2970,800,910,304,35);
    island(-2270,3700,780,620,266,64);
  }else if(level===6){
    for(const side of [-1,1])island(side*2750,1800,1120,2880,540,922,true);
  }else if(level===4){
    island(0,2690,1680,1460,247,68,false,true);
    island(1580,3240,610,440,103,77);
    island(1550,1290,330,459,112,17);
  }else if(level===5){
    island(0,4000,1730,1410,18,911,true);
    island(-430,5870,2010,810,480,176);
    island(1380,5660,710,490,340,145);
  }else if(level!==3){
    island(-370,515,247,420,104,48);
    island(454,867,289,390,108,30);
    island(-539,1200,300,394,121,54);
    for(const e of entities){
      if(e.type==='sam')island(e.x,e.z,149,178,e.y,7+e.z*.038,true);
      if(e.type==='hq')island(e.x,e.z,420,380,e.y,88,true);
    }
  }
  const heightAt=(x:number,z:number)=>{
    let surface=0;
    for(const tile of tiles){
      if(abs(x-tile.x)*2<tile.width&&abs(z-tile.z)*2<tile.depth)surface=max(surface,tile.at(x,z));
    }
    return surface;
  };
  return landscapes[level]={tiles,heightAt};
}

// Fixed scenery in world metres. The port in the fortress map is a smaller copy.
export function portLayout(level:number){
  const rng=rand(332);
  const blocks=Array.from({length:26},(_,i)=>({x:i*110,z:3660+rng()*228,h:rng()*61+24}));
  if(level===7)return {blocks,scale:.68,x:-850,z:-3930};
  return {blocks,scale:level===4?.46:1,x:level===4?600:0,z:level===4?1250:0};
}
export function scenery(level:number){
  const boxes:Obstacle[]=level===5?[...yardObstacles]:[];
  const box=(x:number,z:number,w:number,d:number,y:number)=>boxes.push({x,z,rx:w/2,rz:d/2,y});
  if(level===6)for(const side of [-1,1]){
    box(side*1620,1800,27,3920,86);
    for(const z of bastions){
      box(side*1740,z+342,60,60,167);
      for(const sign of [-1,1]){
        box(side*1800,z+sign*112,210,15,92);
        box(side*1808,z+sign*245,214,89,95);
      }
      box(side*1770,z-375,263,84,94);
    }
  }
  if(level===1||level===4||level===7){
    const {blocks,scale:s,x,z}=portLayout(level);
    box(x+1250*s,z+3780*s,3150*s,560*s,8.5*s);
    blocks.forEach((b,i)=>{
      const px=x+b.x*s;
      box(px,z+b.z*s,98*s,113*s,b.h*s);
      box(px,z+3570*s,84*s,8*s,32*s);
      if(i%4===0){
        box(px,z+3540*s,21*s,12*s,134*s);
        box(px,z+3510*s,8*s,247*s,103*s);
      }
    });
  }
  if(level===4){
    box(-815,2510,310,1170,10);
    for(let i=0;i<6;i++)box(-923,2110+i*151,68,95,39);
    box(-916,3010,35,35,77);
    for(const side of [-1,1]){
      box(-60+side*105,2720,8,148,210);
      for(const z of [2651,2789])box(-60+side*101,z,27,28,220);
    }
  }
  return boxes;
}

// Height is linear within each terrain triangle. Test every crossing of a
// grid edge (including the diagonal) so thin ridges cannot fall between probes.
export function terrainClear(terrain:Terrain,a:Vec,b:Vec){
  if(min(a.y,b.y)<0)return false;
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  for(const tile of terrain.tiles){
    const {x,z,width,depth,steps}=tile;
    if(min(a.y,b.y)>tile.peak||min(a.x,b.x)>x+width/2||max(a.x,b.x)<x-width/2||
       min(a.z,b.z)>z+depth/2||max(a.z,b.z)<z-depth/2)continue;
    if(a.y<tile.at(a.x,a.z)||b.y<tile.at(b.x,b.z))return false;
    const u=((a.x-x)/width+.5)*steps,v=((a.z-z)/depth+.5)*steps;
    const du=dx*steps/width,dv=dz*steps/depth;
    function blocked(start:number,delta:number,limit:number){
      if(!delta)return false;
      const lo=max(0,Math.ceil(min(start,start+delta))),hi=min(limit,max(start,start+delta));
      for(let i=lo;i<=hi;i++){
        const t=(i-start)/delta;
        if(t>0&&t<1&&a.y+dy*t<=tile.at(a.x+dx*t,a.z+dz*t))return true;
      }
      return false;
    }
    if(blocked(u,du,steps)||blocked(v,dv,steps)||blocked(u+v,du+dv,steps*2))return false;
  }
  return true;
}

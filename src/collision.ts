import * as T from '../build/three.js';
import {Raycaster} from 'three';
import {model} from './assets.ts';
import {modelFactory} from './models.js';
import {axes,abs,add,cos,dot,min,max,sin,sub} from './math.ts';
import type {Aircraft,Player,Unit,Vec} from './types.ts';
import type {Obstacle} from './terrain.ts';

// Use the full airframe even when the renderer switches to a distant proxy.
// Only the transform is private. Clones share vertex buffers with the renderer.
const bodies=new Map<string,T.Group>();
const ray=new Raycaster();
const factory=modelFactory(T);
function body(id:Aircraft['id']|'enemy',npc:boolean){
  const key=npc?'npc-'+id:id;
  let obj=bodies.get(key);
  if(!obj){
    obj=model(id,()=>id==='falcon'||id==='enemy'?factory.jet(id==='enemy'):factory.airframe(id)).clone();
    obj.position.set(0,0,0);obj.quaternion.identity();
    obj.scale.setScalar(npc?1.2:1);
    if(!npc&&id==='falcon')obj.scale.x=.9;
    obj.updateMatrixWorld(true);
    bodies.set(key,obj);
  }
  return obj;
}
// Return the first contact as a fraction of the step. Sweep in the target's
// moving frame so a fast crossing wing cannot pass between successive samples.
export function airContact(a:Vec,b:Vec,e:Unit|Player,plane:Aircraft,delta:Vec,time:number){
  const npc='type' in e;
  const extent=npc?17:plane.id==='b2'?29:15;
  const end=sub(b,e),start=add(sub(a,e),delta);
  if(min(start.x,end.x)>extent||max(start.x,end.x)<-extent||
     min(start.z,end.z)>extent||max(start.z,end.z)<-extent||
     min(start.y,end.y)>extent||max(start.y,end.y)<-extent)return Infinity;
  const [r,u,f]=axes(e.yaw,e.pitch,npc?e.bank:e.roll);
  const origin=ray.ray.origin.set(dot(start,r),dot(start,u),dot(start,f));
  const dir=ray.ray.direction.set(dot(end,r),dot(end,u),dot(end,f)).sub(origin);
  ray.far=dir.length();
  if(!ray.far)return Infinity;
  dir.normalize();
  const id=npc?(e.ally?'falcon':'enemy'):plane.id;
  const obj=body(id,npc);
  if(id==='zero'){
    const prop=obj.getObjectByName('propeller');
    if(prop){prop.rotation.z=time*44;prop.updateMatrixWorld(true)}
  }
  const hit=ray.intersectObject(obj,true)[0];
  return hit?hit.distance/ray.far:Infinity;
}

// Clip a segment to the horizontal footprint and the roof of a solid.
function box(x:number,y:number,z:number,dx:number,dy:number,dz:number,rx:number,rz:number,top:number){
  let near=0,far=1;
  if(dx){
    const a=(-rx-x)/dx,b=(rx-x)/dx;
    near=max(near,min(a,b));far=min(far,max(a,b));
  }else if(abs(x)>rx)return Infinity;
  if(dz){
    const a=(-rz-z)/dz,b=(rz-z)/dz;
    near=max(near,min(a,b));far=min(far,max(a,b));
  }else if(abs(z)>rz)return Infinity;
  if(dy>0)far=min(far,(top-y)/dy);
  else if(dy<0)near=max(near,(top-y)/dy);
  else if(y>top)return Infinity;
  return near<=far?near:Infinity;
}

export function sceneryContact(a:Vec,b:Vec,boxes:Obstacle[]){
  let first=Infinity;
  const low=min(a.y,b.y);
  for(const s of boxes){
    if(low>s.y)continue;
    first=min(first,box(a.x-s.x,a.y,a.z-s.z,b.x-a.x,b.y-a.y,b.z-a.z,s.rx,s.rz,s.y));
  }
  return first;
}
export function structureContact(a:Vec,b:Vec,e:Unit){
  const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z;
  const x=a.x-e.x,z=a.z-e.z;
  if(e.type==='ship'){
    if(min(a.y,b.y)>53)return Infinity;
    const c=cos(e.yaw),s=sin(e.yaw);
    const lateral=c*x-s*z,along=s*x+c*z,vx=c*dx-s*dz,vz=s*dx+c*dz;
    const deck=e.primary?21:12;
    return min(box(lateral,a.y,along,vx,dy,vz,e.primary?35:14,e.primary?151:106,deck),
      box(lateral-(e.primary?24:0),a.y,along,vx,dy,vz,10,31,deck+32));
  }
  const rotated=abs(e.yaw)===Math.PI/2;
  const block=(w:number,d:number,h:number)=>box(x,a.y,z,dx,dy,dz,rotated?d:w,rotated?w:d,e.y+h);
  switch(e.site){
    case 'battery':return block(30,23,23);
    case 'fortress':return min(block(103,79,15),block(81,56,36),block(17,17,54));
    case 'magazine':return block(73,52,33);
    case 'hangar':return block(62,64,35);
    case 'warehouse':return block(60,38,28);
    default:return e.type==='sam'?min(block(15,9,4),block(11,7,19)):
      min(block(92,60,17),block(68,48,54),block(21,21,75));
  }
}

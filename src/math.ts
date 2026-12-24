import type {Vec} from './types.ts';
export const {sin,cos,atan2,hypot,abs,min,max,sqrt,PI}=Math;
export const clamp=(x:number,l:number,h:number)=>min(h,max(l,x));
export const wrap=(a:number)=>atan2(sin(a),cos(a));
export const vec=(x=0,y=0,z=0)=>({x,y,z});
export const sub=(a:Vec,b:Vec)=>vec(a.x-b.x,a.y-b.y,a.z-b.z);
export const add=(a:Vec,b:Vec,k=1)=>vec(a.x+b.x*k,a.y+b.y*k,a.z+b.z*k);
export const dot=(a:Vec,b:Vec)=>a.x*b.x+a.y*b.y+a.z*b.z;
export const len=(a:Vec)=>hypot(a.x,a.y,a.z);
export const norm=(a:Vec)=>add(vec(),a,1/(len(a)||1));
export const forward=(yaw:number,pitch=0)=>vec(sin(yaw)*cos(pitch),sin(pitch),cos(yaw)*cos(pitch));
export const aimAngle=(a:Vec,b:Vec)=>atan2(b.x-a.x,b.z-a.z);
export function axes(yaw:number,pitch=0,roll=0):[Vec,Vec,Vec]{
  const r=forward(yaw+PI/2),u=forward(yaw,pitch+PI/2);
  const mix=(ca:number,cb:number)=>add(add(vec(),r,ca),u,cb);
  return [mix(cos(roll),-sin(roll)),mix(sin(roll),cos(roll)),forward(yaw,pitch)];
}
export function closest(a:Vec,b:Vec,p:Vec){
  const d=sub(b,a);
  return len(sub(add(a,d,clamp(dot(sub(p,a),d)/(dot(d,d)||1),0,1)),p));
}

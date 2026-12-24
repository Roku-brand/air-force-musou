import {BufferGeometry,Color,Float32BufferAttribute,Group,Mesh,MeshStandardMaterial,BoxGeometry} from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import type {Tile} from './terrain.ts';

export function distantTerrain(grid:BufferGeometry,tile:Tile){
  // Share positions/normals with the detailed mesh; swap only triangle indices.
  const coarse=new BufferGeometry(),indices:number[]=[];
  for(const [name,attr] of Object.entries(grid.attributes))coarse.setAttribute(name,attr);
  const n=tile.steps,step=n%3===0?3:2;
  for(let z=0;z<n;z+=step)for(let x=0;x<n;x+=step){
    const a=z*(n+1)+x,b=a+step*(n+1);
    indices.push(a,b,a+step,b,b+step,a+step);
  }
  coarse.setIndex(indices);
  return coarse;
}

// Single draw call for a small or distant contact. The full models retain
// all their materials for close passes and the hangar.
export function distantUnit(kind:'jet'|'wingman'){
  const parts:BufferGeometry[]=[];
  function block(x:number,y:number,z:number,w:number,h:number,d:number,shade:number,angle=0,roll=0){
    const geom=new BoxGeometry(w,h,d).rotateZ(roll).rotateY(angle).translate(x,y,z);
    const colors:number[]=[],c=new Color(shade);
    for(let i=0;i<geom.attributes.position.count;i++)colors.push(c.r,c.g,c.b);
    geom.setAttribute('color',new Float32BufferAttribute(colors,3));
    parts.push(geom);
  }
  {
    const body=kind==='jet'?0x736e69:0x8497ae;
    block(0,0,1,3.6,1.9,20,body);
    block(0,1.1,5,1.45,1.25,5,0x304863);
    for(const s of [-1,1]){
      block(s*5,.1,-.8,10,.4,4.2,body,.55*s);
      block(s*2.7,2,-5.6,.4,4,4,kind==='jet'?0xb04933:0x314159,0,-s*.38);
      block(s*2.9,.1,-6,5,.27,3.8,body,s*.45);
      block(s*1.1,.1,-9,.91,.94,.64,0xff8942);
    }
  }
  const g=new Group();
  g.add(new Mesh(mergeGeometries(parts),new MeshStandardMaterial({vertexColors:true,roughness:.67})));
  parts.forEach(p=>p.dispose());
  return g;
}

import {Mesh,Group,MeshStandardMaterial} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import type {Aircraft} from './types.ts';

type ModelId=Aircraft['id']|'enemy'|'carrier'|'ship';
const loader=new GLTFLoader();
const library=new Map<ModelId,Group>();
const requests=new Map<ModelId,Promise<void>>();

function preload(id:ModelId){
  if(location.protocol==='file:'||library.has(id))return;
  if(!requests.has(id)){
    const request=loader.loadAsync('models/'+id+'.glb').then(({scene})=>{
      if(!scene.children.length)throw Error('Empty GLB');
      scene.traverse(object=>{
        if(!(object instanceof Mesh))return;
        object.castShadow=object.receiveShadow=true;
        const mat=object.material;
        if(mat instanceof MeshStandardMaterial&&mat.map)mat.map.anisotropy=4;
      });
      scene.userData.source='glb';
      if(!library.has(id))library.set(id,scene);
    }).catch(error=>console.warn('Procedural model fallback:',id,error));
    requests.set(id,request);
  }
  return requests.get(id);
}
export function warmup(level:number,plane:Aircraft){
  const ids:ModelId[]=[plane.id,'falcon','enemy'];
  if([1,3,4,5,6,7].includes(level))ids.push('ship');
  if(level===1||level===3||level===5||level===6)ids.push('carrier');
  return Promise.all(ids.map(preload));
}
export function model(id:ModelId,generate:()=>Group):Group{
  if(!library.has(id))library.set(id,generate());
  return library.get(id)!;
}
export function preparePreview(id:ModelId){return preload(id)}
// A wingman may spawn before a preview finishes loading. Never cache a fallback over its GLB.
export function loadedModel(id:ModelId){return library.get(id)}

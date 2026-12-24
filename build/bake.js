import * as T from './three.js';
import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js';
import {modelFactory} from '../src/models.js';
const kit=modelFactory(T);
const exporter=new GLTFExporter();
window.bake=async name=>{
  const model=name==='falcon'?kit.jet():name==='enemy'?kit.jet(true):
    name==='carrier'||name==='ship'?kit.vessel(name==='carrier'):kit.airframe(name);
  model.name=name;
  const data=await exporter.parseAsync(model,{binary:true,maxTextureSize:1024});
  return new Promise((resolve,reject)=>{
    const reader=new FileReader();
    reader.onload=()=>resolve(reader.result.split(',')[1]);
    reader.onerror=()=>reject(reader.error);
    reader.readAsDataURL(new Blob([data]));
  });
};

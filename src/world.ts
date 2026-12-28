import {station,rackSize} from './ordnance.ts';
import {apron} from './apron.js';
import type {Vec,Aircraft} from './types.ts';
import type {Sortie} from './sortie.ts';
import type {Material,Texture} from 'three';
type Basis=[Vec,Vec,Vec];
type CameraView={eye:Vec;basis:Basis;cx:number;cy:number;zoom:number};
type Actor={actor:T.Group;copy:T.Group;proxy?:T.Group;range:number};
import {model,loadedModel} from './assets.ts';
import {distantUnit} from './detail.ts';
import * as T from '../build/three.js';
import {sin,cos,abs,min,max,PI,add,vec,forward,axes} from './math.ts';
import {portLayout} from './terrain.ts';
import {modelFactory} from './models.js';
import {seaAndLand} from './ocean.js';
// Geometry uses game-space metres: X starboard, Y up, Z forward.

function worldPoint(pos:Vec,basis:Basis,x:number,y:number,z:number){
  return add(add(add(pos,basis[0],x),basis[1],y),basis[2],z);
}
// Specular sky for aircraft paint, polished metal and the cockpit glazing.
// A generated HDR probe works on file:// without a cross-origin image request.
function flightProbe(renderer:T.WebGLRenderer){
  const w=256,h=128,rgb=new Float32Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const angle=(x/w-.5)*PI*2,elevation=(y/h-.5)*PI;
    const highlight=Math.exp(-((angle+1.04)**2+(elevation-.23)**2)*43);
    const horizon=Math.exp(-abs(elevation)*9);
    const cloud=.5+.5*sin(x*.16+y*.26)*cos(y*.62-x*.21);
    const color=elevation<0?[.06,.1,.18]:[.33,.54,.92];
    for(let i=0;i<3;i++){
      rgb[(y*w+x)*4+i]=color[i]*(.8+cloud*.45)+horizon*[2.5,1.87,1.18][i]+highlight*[12,8,4][i];
    }
    rgb[(y*w+x)*4+3]=1;
  }
  const texture=new T.DataTexture(rgb,w,h);
  texture.type=T.FloatType;texture.mapping=T.EquirectangularReflectionMapping;
  texture.needsUpdate=true;
  const generator=new T.PMREMGenerator(renderer),target=generator.fromEquirectangular(texture);
  generator.dispose();texture.dispose();
  return target;
}

function initWorld(el:HTMLCanvasElement){

  if(!el.getContext('webgl2',{antialias:true,alpha:true}))return null;
  const renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera3D=new T.PerspectiveCamera(60,1,.65,32000);
  const root=new T.Group();
  // The simulation looks down +Z. Three's camera looks down -Z.
  root.scale.z=-1;scene.add(root);
  const probe=flightProbe(renderer);
  scene.environment=probe.texture;scene.environmentIntensity=.72;
  const fog=new T.FogExp2(0x8091ae,.00019);
  scene.fog=fog;
  const skyLight=new T.HemisphereLight(0xcce4ff,0x4b667a,1.03);
  const sun=new T.DirectionalLight(0xffdfae,3.45);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:4,far:105});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00025;sun.shadow.normalBias=.016;
  scene.add(sun,sun.target,skyLight);
  // Keep one local light allocated: avoid recompiling every material per shot.
  const flash=new T.PointLight(0xff9c45,0,64,2);
  root.add(flash);
  function illuminate(g:Sortie,eye:Vec){
    flash.intensity=0;
    if(!g.fx)return;
    let brightest=0;
    const offer=(point:Vec,power:number)=>{
      const distance=Math.hypot(point.x-eye.x,point.y-eye.y,point.z-eye.z);
      const weight=power/(64+distance*distance);
      if(weight<=brightest)return;
      brightest=weight;flash.intensity=power;
      flash.position.set(point.x,point.y+.7,point.z);
    };
    if(g.kick>.1)offer(g.muzzle(),85*g.kick*g.kick);
    for(const s of g.shots){
      if(s.kind==='fox'&&(s.age??0)<.17)offer(s.pos,350*(1-(s.age??0)/.17));
    }
    for(const hit of g.impacts)if(hit.age<.34)
      offer(hit.pos,(hit.kind==='kill'?4800:1800)*Math.exp(-hit.age*13));
  }
  const models=modelFactory(T);
  const templates:Record<string,T.Group>={},fleet:Record<string,T.Group>={},proxies:Record<string,T.Group>={};
  function wingModel(id:Aircraft['id']){
    const loaded=loadedModel(id);
    if(loaded)return loaded;
    return templates['wing-'+id]??=id==='falcon'?models.jet():models.airframe(id);
  }
  function aircraftModel(id:Aircraft["id"]){
    if(!fleet[id]){
      const airframe=model(id,()=>id==='falcon'?models.jet():models.airframe(id));
      if(id==='falcon')airframe.scale.x=.9;
      fleet[id]=airframe;
    }
    return fleet[id];
  }
  // Extend the undercarriage during deck operations only.
  const gear=new T.Group(),rubber=new T.MeshStandardMaterial({color:0x15181e});
  const metal=new T.MeshStandardMaterial({color:0x989ea1,metalness:.66});
  for(const side of [-1,0,1]){
    const x=side*2.35,z=side?-2:4;
    const strut=new T.Mesh(new T.CylinderGeometry(.11,.15,2.3,8),metal);
    strut.position.set(x,-1.38,z);
    const wheel=new T.Mesh(new T.CylinderGeometry(.48,.48,.36,14),rubber);
    wheel.rotation.z=PI/2;wheel.position.set(x,-2.49,z);
    gear.add(strut,wheel);
  }
  root.add(gear);
  let own:T.Group;
  const painted=new Map<string,T.Group>();
  function playerModel(plane:Aircraft,time:number,paint=0){
    const key=plane.id+'-'+paint;
    let model=painted.get(key);
    if(!model){
      model=aircraftModel(plane.id).clone();
      if(paint)model.traverse(part=>{
        if(part instanceof T.Mesh&&part.material.map){
          part.material=part.material.clone();
          part.material.color.setHex(paint===1?0x639ee5:0xffbf7c);
        }
      });
      painted.set(key,model);
    }
    if(model!==own){
      own?.removeFromParent();
      own=model;
    }
    const prop=own.getObjectByName('propeller');
    if(prop)prop.rotation.z=time*44;
    return model;
  }
  const tagCanvas=document.createElement('canvas');tagCanvas.width=256;tagCanvas.height=96;
  const tagMap=new T.CanvasTexture(tagCanvas);
  const tag=new T.Mesh(new T.PlaneGeometry(1.8,.67),new T.MeshBasicMaterial({map:tagMap,transparent:true,side:T.DoubleSide,depthWrite:false}));
  const stores=new T.Group(),missileBody=models.missile();
  for(let i=0;i<6;i++){
    const rack=new T.Group(),body=missileBody.clone();
    const rail=new T.Mesh(new T.BoxGeometry(.16,.48,1.74),new T.MeshStandardMaterial({color:0x67737e,metalness:.35}));
    rail.position.y=.39;rack.add(rail,body);stores.add(rack);
  }
  let mark='';
  function dress(plane:Aircraft,options:{number?:string;badge?:number;ammo?:number;part?:number}={},game?:Sortie){
    if(tag.parent!==own)own.add(tag,stores);
    const label=['⌁','★','ϟ'][options.badge||0]+' '+(options.number||'07');
    if(mark!==label){
      mark=label;
      const c=tagCanvas.getContext('2d')!;
      c.clearRect(0,0,256,96);c.font='italic 900 74px Arial';c.fillStyle='#26374c';c.fillText(label,5,77);
      tagMap.needsUpdate=true;
    }
    tag.rotation.x=-PI/2;tag.position.set(plane.tip[0]*.53,.26,plane.tip[1]*.62);
    tag.scale.setScalar(plane.size);
    stores.visible=plane.id!=='b2';
    const count=game?.capacity??options.ammo??20;
    const size=rackSize(count);
    stores.children.forEach((o,i)=>{
      const offset=station(plane,i);
      o.position.set(offset.x,offset.y,offset.z);
      o.visible=i<size;
      o.children[1].visible=game?game.time>=game.railReady[i]&&(i-game.rounds[1]%size+size)%size<game.player.ammo:i<count;
    });
  }
  const drawTerrain=seaAndLand(T,root);

  let level=-1,activeSortie:Sortie|undefined,units:Actor[]=[],stage:T.Group,harbor:T.Group,airfield:T.Group;
  function prepare(g:Sortie){
    if(activeSortie===g)return;
    activeSortie=g;
    if(stage)root.remove(stage);
    level=g.level;
    stage=new T.Group();root.add(stage);
    templates.jet??=model('enemy',()=>models.jet(true));
    if(g.ships.some(e=>e.primary))templates.carrier??=model('carrier',()=>models.vessel(true));
    if(g.ships.length)templates.ship??=model('ship',()=>models.vessel(false));
    if(level===1||level===4||level===7){
      const {x,z,scale}=portLayout(level);
      harbor??=models.harbor();
      harbor.position.set(x,0,z);harbor.scale.setScalar(scale);
      stage.add(harbor);
    }
    templates.sam??=models.base(false);
    if(level===4){
      airfield??=models.airfield();stage.add(airfield);
    }
    if(level===2||level===4||level===5)templates.hq??=models.base(true);
    if(level===5||level===6){
      if(!templates.district){
        const {district,facility}=models.raid();
        templates.district=district;
        for(const key of ['fortress','battery','magazine','warehouse','hangar'])templates[key]=facility(key);
      }
      if(level===5)stage.add(templates.district);
      else stage.add(templates.walls??=models.walls());
    }
    units=g.units.map(e=>{
      const key=e.type==='ship'&&e.primary?'carrier':e.site??e.type;
      const copy=(key==='jet'&&e.ally?wingModel(e.model==='eagle'?'falcon':e.model??'falcon'):(templates[key]??templates.sam)).clone();
      copy.traverse(m=>{m.castShadow=false;m.receiveShadow=false});
      if(e.type==='jet'){
        copy.scale.setScalar(e.model==='b2'?.86:1.2);
        if(e.model==='eagle')copy.scale.set(1.08,1.2,1.34);
      }
      if(e.type==='ship'&&e.equipment!==undefined){
        if(e.equipment===0&&templates.carrier){
          copy.clear();copy.add(templates.carrier.clone());copy.scale.setScalar(.52);
        }else copy.scale.setScalar([1.1,1.12,1,.9,.94][e.equipment]);
      }
      const actor=new T.Group();
      actor.add(copy);
      let proxy;
      if(e.type==='jet'||e.type==='ship'){
        const shape=e.type==='jet'?(e.ally?'wingman':'jet'):(e.primary?'carrier':'ship');
        proxies[shape]??=shape==='carrier'||shape==='ship'?models.vessel(shape==='carrier',true):distantUnit(shape);
        proxy=proxies[shape].clone();proxy.scale.copy(copy.scale);
        actor.add(proxy);
      }
      stage.add(actor);
      return {actor,copy,proxy,range:e.type==='jet'?620:level===6&&!e.primary?1050:1740};
    });
    sun.color.setHex([0xffd398,0xfff5e5,0xffb8a3][g.sky]);
    sun.intensity=[3.5,3.17,2.75][g.sky];
    skyLight.color.setHex([0xffe3da,0xcce4ff,0xbaa7ec][g.sky]);
    skyLight.groundColor.setHex([0x485876,0x4a8095,0x454963][g.sky]);
    scene.environmentIntensity=[.64,.78,.57][g.sky];
    const radius=Math.max(16,g.plane.tip[0]*1.16);
    Object.assign(sun.shadow.camera,{left:-radius,right:radius,top:radius,bottom:-radius});
    sun.shadow.camera.updateProjectionMatrix();
    fog.color.setHex([0xb79793,0x95ccea,0x9483a6][g.sky]);
  }
  const matrix=new T.Matrix4(),light=new T.Vector3();
  const vx=new T.Vector3(),vy=new T.Vector3(),vz=new T.Vector3();
  function rotate(obj:T.Object3D,basis:Basis){
    const [x,y,z]=basis;
    matrix.makeBasis(vx.set(x.x,x.y,x.z),vy.set(y.x,y.y,y.z),vz.set(z.x,z.y,z.z));
    obj.quaternion.setFromRotationMatrix(matrix);
  }
  // Pool missile bodies across sorties. Clones share geometry and materials.
  const missiles:T.Group[]=[];
  function drawMissiles(g:Sortie,eye:Vec){
    let n=0;
    for(const shot of g.shots){
      if(shot.kind==='cannon'||shot.kind==='gun')continue;
      const {pos,dir}=shot;
      const range=Math.hypot(pos.x-eye.x,pos.y-eye.y,pos.z-eye.z);
      if(range>1900)continue;
      if(!missiles[n]){
        const mesh=missileBody.clone();
        root.add(mesh);missiles.push(mesh);
      }
      const mesh=missiles[n++];
      mesh.visible=true;
      mesh.position.set(pos.x,pos.y,pos.z);
      mesh.scale.setScalar(min(3.8,1+max(0,range-50)*.005));
      rotate(mesh,axes(Math.atan2(dir.x,dir.z),Math.atan2(dir.y,Math.hypot(dir.x,dir.z))));
    }
    for(;n<missiles.length;n++)missiles[n].visible=false;
  }
  function frame(g:Sortie,cam:CameraView){
    if(renderer.getContext().isContextLost())return false;
    prepare(g);
    const width=el.clientWidth,height=el.clientHeight;
    renderer.setViewport(0,0,el.width,el.height);
    const eye=cam.eye,p=g.player;
    camera3D.position.set(eye.x,eye.y,-eye.z);
    const [r,u,f]=cam.basis;
    rotate(camera3D,[vec(r.x,r.y,-r.z),vec(u.x,u.y,-u.z),vec(-f.x,-f.y,f.z)]);
    camera3D.aspect=width/height;camera3D.fov=360/PI*Math.atan(height/(2*cam.zoom));
    camera3D.updateProjectionMatrix();
    const projection=camera3D.projectionMatrix;
    projection.elements[8]=1-2*cam.cx/width;projection.elements[9]=2*cam.cy/height-1;
    camera3D.projectionMatrixInverse.copy(projection).invert();
    playerModel(g.plane,g.time,g.paint);
    dress(g.plane,g.decoration,g);
    renderer.shadowMap.enabled=g.shadows;
    scene.environmentIntensity=g.reflection?[.64,.78,.57][g.sky]:.08;
    if(own.parent!==root)root.add(own);
    own.visible=p.hp>0;
    own.position.set(p.x,p.y,p.z);rotate(own,axes(p.yaw,p.pitch,p.roll));
    gear.visible=own.visible&&!!g.deck&&g.deck!=='return'&&p.y<47;
    if(gear.visible){
      gear.position.copy(own.position);gear.quaternion.copy(own.quaternion);
      gear.scale.set(g.plane.size,1,min(1,g.plane.size));
    }
    const direction=forward(g.sky===0?.48:-.68,g.sky===1?.98:.36);
    light.set(direction.x,direction.y,direction.z);
    sun.target.position.set(p.x,p.y,-p.z);
    sun.position.set(p.x+light.x*55,p.y+light.y*55,-p.z-light.z*55);
    drawTerrain(g,light);
    g.units.forEach((e,i)=>{
      const {actor:obj,copy,proxy,range}=units[i];
      const sinking=e.sunkAt===undefined?0:Math.min(1,(g.time-e.sunkAt)/12);
      obj.visible=!!e.hp||(e.sunkAt!==undefined&&sinking<1);
      if(!obj.visible)return;
      if(proxy){
        const distance=Math.hypot(e.x-eye.x,e.y-eye.y,e.z-eye.z);
        copy.visible=distance<range*g.detail*(copy.visible?1.08:.92);
        proxy.visible=!copy.visible;
      }
      const ship=e.type==='ship';
      const flooding=ship?Math.max(0,1-e.hp/e.maxHp-.45):0;
      obj.position.set(e.x,ship?-flooding*5-sinking*sinking*(e.primary?124:94):e.y,e.z);
      rotate(obj,ship?axes(e.yaw,.004*sin(g.time+i)-sinking*.22,.012*cos(g.time+i)+(i%2?1:-1)*(flooding*.12+sinking*.85)):axes(e.yaw,e.pitch||0,e.bank||0));
    });
    drawMissiles(g,eye);
    illuminate(g,eye);
    renderer.render(scene,camera3D);
    return true;
  }
  // Reuse the same model and lighting probe for the pre-flight turntable.
  const hangar=new T.Scene(),mount=new T.Group(),lens=new T.PerspectiveCamera(33,1,.1,400);
  mount.scale.z=-1;
  hangar.environment=probe.texture;
  hangar.environmentIntensity=1.26;
  const key=new T.DirectionalLight(0xfff1df,3.6),rim=new T.DirectionalLight(0x92caff,4.5);
  key.position.set(-4,8,3);rim.position.set(3,3,-6);
  const overhead=new T.DirectionalLight(0xf1f8ff,1.25);
  overhead.position.set(3,8,1);
  hangar.add(mount,key,rim,overhead,new T.HemisphereLight(0xe0edff,0x758da5,1.1));
  let display:ReturnType<typeof apron>|undefined;
  frame.preview=(plane:Aircraft,yaw:number,pitch:number,t:number,area:DOMRect,paint=0,site=-1,light=1,options={},zoom=1,floor?:CanvasRenderingContext2D)=>{
    if(renderer.getContext().isContextLost())return false;
    const width=el.clientWidth,height=el.clientHeight;
    renderer.setViewport(0,0,el.width,el.height);
    playerModel(plane,t*.18,paint);dress(plane,options);
    if(own.parent!==mount)mount.add(own);
    own.visible=true;own.position.set(0,0,0);own.rotation.set(0,yaw,0);
    const extent=max(plane.tip[0],plane.nose,abs(plane.tail));
    if(site>=0)display??=apron(hangar,gear,aircraftModel('falcon'));
    display?.(site,t,yaw,extent);
    overhead.visible=site<0;
    key.intensity=(site<0?3.05:3.6)*light;rim.intensity=4.5*light;
    key.color.setHex(site<0?0xfff1df:light<.55?0x8bbfff:light<1?0xffc185:0xfff1df);
    hangar.environmentIntensity=(site<0?1.26:1.49)*light;
    rim.position.x=site<0?3+Math.sin(t*.45):3+Math.sin(t*.22)*1.6;
    const distance=extent*4.22/zoom*height/min(area.width,area.height*1.17);
    lens.position.set(0,distance*sin(pitch),distance*cos(pitch));
    lens.lookAt(0,0,0);
    lens.aspect=width/height;lens.updateProjectionMatrix();
    lens.projectionMatrix.elements[8]=1-(area.left*2+area.width)/width;
    lens.projectionMatrix.elements[9]=(area.top*2+area.height)/height-1;
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    // Mirror the actual meshes under the floor, then fade their reflected light.
    if(floor&&site<0&&pitch>.04&&pitch<1.12){
      mount.scale.y=-1;
      mount.position.y=-extent*.52;
      renderer.render(hangar,lens);
      mount.scale.y=1;
      mount.position.y=0;
      const cy=area.top+area.height*.5;
      floor.save();
      floor.globalAlpha=.34*Math.min(1,(pitch-.04)*5,(1.12-pitch)*5);
      floor.drawImage(el,0,0,width,height);
      floor.globalCompositeOperation='destination-in';floor.globalAlpha=1;
      const fade=floor.createLinearGradient(0,cy,0,cy+area.height*.54);
      fade.addColorStop(0,'#0000');fade.addColorStop(.28,'#000');fade.addColorStop(1,'#0000');
      floor.fillStyle=fade;floor.fillRect(0,0,width,height);
      floor.restore();
    }
    renderer.render(hangar,lens);
    return true;
  };
  frame.renderer=renderer;
  frame.dispose=()=>{
    const geometries=new Set<T.BufferGeometry>(),materials=new Set<Material>(),maps=new Set<Texture>();
    for(const object of [scene,hangar,...Object.values(fleet),...painted.values(),...Object.values(templates),...Object.values(proxies),harbor,airfield])object?.traverse(m=>{
      if(!(m instanceof T.Mesh))return;
      geometries.add(m.geometry);
      for(const mat of Array.isArray(m.material)?m.material:[m.material]){
        materials.add(mat);
        if(mat.map)maps.add(mat.map);
        if(mat.uniforms?.grain)maps.add(mat.uniforms.grain.value);
      }
    });
    for(const resource of [...geometries,...materials,...maps,probe,renderer])resource.dispose();
  };
  return frame;
}
export {axes,worldPoint,initWorld};

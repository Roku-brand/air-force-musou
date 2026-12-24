'use strict';
// Geometry uses game-space metres: X starboard, Y up, Z forward.
function axes(yaw,pitch=0,roll=0){
  const r=forward(yaw+PI/2),u=forward(yaw,pitch+PI/2);
  const mix=(a,b,ca,cb)=>add(add(vec(),a,ca),b,cb);
  return [mix(r,u,cos(roll),-sin(roll)),mix(r,u,sin(roll),cos(roll)),forward(yaw,pitch)];
}
const xyz=v=>[v.x,v.y,v.z];
function worldPoint(pos,basis,x,y,z){
  return add(add(add(pos,basis[0],x),basis[1],y),basis[2],z);
}
// Specular sky for aircraft paint, polished metal and the cockpit glazing.
// A generated HDR probe works on file:// without a cross-origin image request.
function flightProbe(T,renderer){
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

function initWorld(el){
  const T=window.THREE;
  if(!T||!el.getContext('webgl2',{antialias:true,alpha:true}))return null;
  const renderer=new T.WebGLRenderer({canvas:el,alpha:true,antialias:true,powerPreference:'high-performance'});
  renderer.setClearColor(0,0);
  renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.08;
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  const scene=new T.Scene(),camera3D=new T.PerspectiveCamera(60,1,.65,32000);
  const root=new T.Group();
  // The simulation looks down +Z. Three's camera looks down -Z.
  root.scale.z=-1;scene.add(root);
  const probe=flightProbe(T,renderer);
  scene.environment=probe.texture;scene.environmentIntensity=.72;
  scene.fog=new T.FogExp2(0x8091ae,.00019);
  const skyLight=new T.HemisphereLight(0xcce4ff,0x4b667a,1.03);
  const sun=new T.DirectionalLight(0xffdfae,3.45);
  sun.castShadow=true;
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:4,far:105});
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.mapSize.set(1024,1024);sun.shadow.bias=-.00025;sun.shadow.normalBias=.016;
  scene.add(sun,sun.target,skyLight);
  const models=modelFactory(T);
  const falcon=models.jet(),enemy=models.jet(true);
  const templates={jet:enemy},fleet={falcon};
  falcon.scale.x=.9;
  let own;
  function playerModel(plane,time){
    const model=fleet[plane.id]??=models.airframe(plane.id);
    if(model!==own){
      own?.removeFromParent();
      own=model;
    }
    const prop=own.getObjectByName('propeller');
    if(prop)prop.rotation.z=time*44;
    return model;
  }
  const drawTerrain=seaAndLand(T,root);

  let level=-1,units=[],stage,harbor,airfield;
  function prepare(g){
    if(level===g.level)return;
    if(stage)root.remove(stage);
    level=g.level;
    stage=new T.Group();root.add(stage);
    if(g.ships.length){
      templates.carrier??=models.vessel(true);
      templates.ship??=models.vessel(false);
    }
    if(level===1||level===4){
      const {x,z,scale}=portLayout(level);
      harbor??=models.harbor();
      harbor.position.set(x,0,z);harbor.scale.setScalar(scale);
      stage.add(harbor);
    }
    templates.sam??=models.base(false);
    if(level===4){
      airfield??=models.airfield();stage.add(airfield);
    }
    if(level===2||level===4)templates.hq??=models.base(true);
    units=g.units.map(e=>{
      const key=e.type==='ship'&&e.primary?'carrier':e.type;
      const copy=(key==='jet'&&e.ally?falcon:templates[key]).clone();
      copy.traverse(m=>{m.castShadow=false;m.receiveShadow=false});
      if(e.type==='jet')copy.scale.setScalar(e.ally?1.08:1.4);
      stage.add(copy);return copy;
    });
    sun.color.setHex([0xffd398,0xfff5e5,0xffb8a3][g.sky]);
    sun.intensity=[3.5,3.17,2.75][g.sky];
    scene.fog.color.setHex([0xb79793,0x95ccea,0x9483a6][g.sky]);
  }
  const matrix=new T.Matrix4(),light=new T.Vector3();
  function rotate(obj,basis){
    const [x,y,z]=basis;
    matrix.makeBasis(x,y,z);
    obj.quaternion.setFromRotationMatrix(matrix);
  }
  function frame(g,cam){
    if(renderer.getContext().isContextLost())return false;
    prepare(g);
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
    playerModel(g.plane,g.time);
    if(own.parent!==root)root.add(own);
    own.visible=p.hp>0;
    own.position.set(p.x,p.y,p.z);rotate(own,axes(p.yaw,p.pitch,p.roll));
    light.copy(forward(g.sky===0?.48:-.68,g.sky===1?.98:.36));
    sun.target.position.set(p.x,p.y,-p.z);
    sun.position.set(p.x+light.x*55,p.y+light.y*55,-p.z-light.z*55);
    drawTerrain(g,light);
    g.units.forEach((e,i)=>{
      const obj=units[i];
      obj.visible=!!e.hp;
      if(!obj.visible)return;
      const ship=e.type==='ship';
      obj.position.set(e.x,ship?0:e.y,e.z);
      rotate(obj,ship?axes(e.yaw,.004*sin(g.time+i),.012*cos(g.time+i)):axes(e.yaw,0,e.bank||0));
    });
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
  hangar.add(mount,key,rim,new T.HemisphereLight(0xe0edff,0x758da5,1.1));
  frame.preview=(plane,yaw,pitch,t,area)=>{
    if(renderer.getContext().isContextLost())return false;
    renderer.setViewport(0,0,el.width,el.height);
    playerModel(plane,t*.18);
    if(own.parent!==mount)mount.add(own);
    own.visible=true;own.position.set(0,0,0);own.rotation.set(0,yaw,0);
    const extent=max(plane.tip[0],plane.nose,abs(plane.tail));
    const distance=extent*4.22*height/min(area.width,area.height*1.17);
    lens.position.set(0,distance*sin(pitch),distance*cos(pitch));
    lens.lookAt(0,0,0);
    lens.aspect=width/height;lens.updateProjectionMatrix();
    lens.projectionMatrix.elements[8]=1-(area.left*2+area.width)/width;
    lens.projectionMatrix.elements[9]=(area.top*2+area.height)/height-1;
    lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert();
    renderer.render(hangar,lens);
    return true;
  };
  frame.renderer=renderer;
  frame.dispose=()=>{
    const geometries=new Set(),materials=new Set(),maps=new Set();
    for(const object of [scene,...Object.values(fleet),...Object.values(templates),harbor,airfield])object?.traverse(m=>{
      if(m.geometry)geometries.add(m.geometry);
      if(m.material)materials.add(m.material);
      if(m.material?.map)maps.add(m.material.map);
      if(m.material?.uniforms?.grain)maps.add(m.material.uniforms.grain.value);
    });
    for(const resource of [...geometries,...materials,...maps,probe,renderer])resource.dispose();
  };
  return frame;
}

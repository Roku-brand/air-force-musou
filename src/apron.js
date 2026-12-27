import * as T from '../build/three.js';

// Dimensions in metres. Batch the deck markings and buildings into one draw per site.
export function apron(parent,gear,airframe){
  const root=new T.Group(),wheels=gear.clone(),sites=[];
  parent.add(root);root.add(wheels);
  const cube=new T.BoxGeometry(),dummy=new T.Object3D();
  function batch(group){
    const pieces=[];
    function box(x,y,z,w,h,d,c,a=0){
      dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.z=a;dummy.updateMatrix();
      pieces.push([dummy.matrix.clone(),new T.Color(c)]);
    }
    function finish(){
      const mesh=new T.InstancedMesh(cube,new T.MeshStandardMaterial({roughness:.84}),pieces.length);
      pieces.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)});
      group.add(mesh);
    }
    return [box,finish];
  }
  const steel=0x46556a,white=0xd6e2df,yellow=0xffb527,dark=0x132336;
  // Repeating non-skid plating, tyre wear and recessed tie-downs.
  const tile=document.createElement('canvas');tile.width=tile.height=512;
  const ink=tile.getContext('2d'),pixels=ink.createImageData(512,512);
  for(let i=0;i<pixels.data.length;i+=4){
    const level=165+Math.random()*90;
    pixels.data.set([level,level,level,255],i);
  }
  ink.putImageData(pixels,0,0);
  for(let i=0;i<800;i++){
    ink.fillStyle=i%2?'#0000000b':'#ffffff15';
    ink.fillRect(Math.random()*512,Math.random()*512,Math.random()*90,Math.random()*4);
  }
  for(let x=32;x<512;x+=128)for(let y=32;y<512;y+=128){
    ink.fillStyle='#707070';ink.beginPath();ink.arc(x,y,4,0,7);ink.fill();
    ink.fillStyle='#222';ink.fillRect(x-3,y-1,6,2);ink.fillRect(x-1,y-3,2,6);
  }
  function site(id){
    const g=new T.Group(),[box,finish]=batch(g);
    root.add(g);
    const deck=id===0;
    const map=new T.CanvasTexture(tile);
    map.wrapS=map.wrapT=T.RepeatWrapping;
    map.repeat.set(deck?11:32,deck?6:18);map.anisotropy=4;
    const floor=new T.Mesh(new T.PlaneGeometry(deck?94:260,deck?52:145),
      new T.MeshStandardMaterial({map,color:deck?0x39414a:0x656d75,roughness:.78}));
    floor.rotation.x=-Math.PI/2;g.add(floor);
    for(let i=-13;i<=13;i++){
      box(i*4,.008,0,.023,.014,51,dark);
      if(i%2===0)box(i*4,.03,-15,4,.02,.2,white);
      if(deck)box(i*4,.12,-25.7,2,.24,.45,i%2?white:0xb43224);
    }
    for(let i=-6;i<=6;i++)box(0,.01,i*4,94,.01,.022,dark);
    for(const z of [-19,-11,9])box(0,.024,z,94,.019,.12,z===-11?yellow:white);
    for(const x of [-12,12]){
      box(x,.035,-1,.12,.018,20,yellow);
      for(let j=0;j<12;j++)box(x+Math.sign(x)*.65,.035,8-j*1.5,1.1,.018,.42,yellow);
    }
    if(id===2){
      for(const side of [-1,1]){
        box(side*26,9,-23,34,18,1,steel);
        for(let j=0;j<8;j++){
          const x=side*(9+j*4);
          box(x,8,-22, .4,16,.8,dark);
          box(x+side*2,9,-22.4,3.5,2,.2,0x91bed1);
          box(x+side*2,5,-22.2,3,.14,.28,white);
        }
        box(side*9,6,-21,.33,12,.33,yellow);
      }
      box(0,17,-23,40,6,1,steel);
    }else{
      const x=deck?17:-23,z=deck?-21:-36;
      box(x,4,z,8,8,6,steel);
      for(let j=1;j<=3;j++){
        box(x,j*2,z+3.1,8.3,.14,.45,0x99acb4);
        for(let i=-3;i<=3;i++)box(x+i,j*2+.76,z+3.1,.63,.45,.15,i%4===0?0xffdb81:dark);
      }
      box(x,1,z+3.12,1.4,2,.2,dark);
      for(let j=0;j<12;j++)box(x+2.8,j*.6,z+3.5,.7,.07,.14,white);
      for(const side of [-1,1]){
        box(x+2.8+.35*side,3.5,z+3.5,.07,7,.07,white);
        box(x+4*side,11,z,.1,4,.1,white);
        box(x+4*side,13,z,.24,.22,.24,0xff4222);
      }
      box(x,8,z,11,.6,7,white);
      box(x,9,z,10,1.6,6,dark);
      box(x,10,z,11,.6,7,steel);
      for(let i=-4;i<=4;i++)box(x+i,9,z+3,.09,2,.17,white);
      box(x,13,z,.3,6,.3,white);box(x,15,z,4,.6,.5,steel);
      if(!deck)for(let i=-2;i<=2;i++){
        box(i*19,3,-55,18,6,12,steel);
        box(i*19,3,-48.9,15,5,.15,dark);
        box(i*19,6,-55,19,.45,13,white);
      }
    }
    finish();return g;
  }
  const cart=new T.Group(),[part,done]=batch(cart);root.add(cart);
  part(0,.57,0,3,.65,1.6,yellow);
  part(.55,1.21,0,1.26,.87,1.43,dark);part(.55,1.7,0,1.45,.12,1.6,yellow);
  for(const x of [-1,1])for(const z of [-.78,.78])part(x,.36,z,.68,.7,.22,dark);
  part(-.7,1,0,1.6,.12,1.72,steel);
  part(.55,1.72,0,.22,.22,.22,0xff6500);
  for(const x of [-1,1]){
    part(x,.37,.9,.29,.29,.04,steel);
    part(x*1.4,.66,.82,.15,.2,.05,white);
  }
  done();
  const crew=new T.Group(),[body,ready]=batch(crew);root.add(crew);
  for(const x of [-.12,.12]){
    body(x,.39,0,.18,.78,.21,dark);
    body(x,.07,.04,.2,.14,.34,0x101521);
    body(x*3,1.12,0,.15,.57,.19,yellow,x*2);
  }
  body(0,1.08,0,.48,.66,.29,yellow);body(0,1.2,0,.5,.08,.31,white);
  body(0,1.57,0,.33,.35,.32,dark);body(0,1.76,0,.4,.17,.42,yellow);ready();
  const shade=document.createElement('canvas');shade.width=shade.height=128;
  const c=shade.getContext('2d'),grad=c.createRadialGradient(64,64,1,64,64,64);
  grad.addColorStop(0,'#000d');grad.addColorStop(.58,'#0007');grad.addColorStop(1,'#0000');
  c.fillStyle=grad;c.fillRect(0,0,128,128);
  const shadow=new T.Mesh(new T.PlaneGeometry(1,1),new T.MeshBasicMaterial({map:new T.CanvasTexture(shade),transparent:true,depthWrite:false}));
  root.add(shadow);shadow.rotation.x=-Math.PI/2;shadow.position.y=.05;
  const contact=shadow.clone();
  contact.scale.set(15,5,1);contact.position.y=.06;root.add(contact);
  const jet=airframe.clone();root.add(jet);
  return (id,t,yaw,extent)=>{
    root.visible=id>=0;if(!root.visible)return;
    if(id===1&&!sites[id])sites[id]=site(id);
    sites.forEach((s,i)=>s.visible=i===id);
    const scale=extent/(extent>20?13:9);
    root.scale.setScalar(scale);root.position.y=-2.98*scale;
    wheels.position.y=2.98;wheels.rotation.y=-yaw;
    shadow.scale.set(22,17,1);
    contact.rotation.set(-Math.PI/2,0,-yaw+Math.PI/2);
    contact.visible=id!==1;
    cart.visible=crew.visible=id===1;
    cart.position.set(18*Math.sin(t*.17),0,-9);
    crew.position.set(-10.6,0,1.4);crew.rotation.y=.8+Math.sin(t)*.3;
    const f=(t%24)/24,x=f*120-60;
    jet.visible=id===1||(id===0&&Math.abs(x)>18);jet.scale.setScalar(id===1?.55:.22);
    jet.position.set(x,1.65+Math.max(0,(t%48<24?x:-x)+4)*.23,-16);
    jet.rotation.set(0,Math.PI/2,t%48<24?.11:-.08,'ZXY');
  };
}

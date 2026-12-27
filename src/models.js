import {fortifiedBanks} from './banks.js';
import {navalBase} from './navalBase.js';
import {sin,cos,hypot,sqrt,PI} from './math.ts';
import {rand,portLayout} from './terrain.ts';
import {polygon} from './landscape.js';
import {buildAirframe} from './airframes.js';

// Author meshes in metres in the game's right/up/forward coordinate space.
// Batch rigid parts by material so that the number of fasteners, vents and
// frame members does not determine the number of draw calls.
function modelFactory(T){
  const V=(...a)=>new T.Vector3(...a);
  const alloy=(color,metalness=.38,roughness=.55,extra={})=>
    new T.MeshStandardMaterial({color,roughness,metalness,side:T.DoubleSide,...extra});
  const unlit=color=>new T.MeshBasicMaterial({color,toneMapped:false,side:T.DoubleSide});
  const black=alloy(0x161c26),steel=alloy(0x818891,.83,.31),iron=alloy(0x383b44,.79,.35);
  const glass=alloy(0x28415c,.8,.105,{envMapIntensity:2.6});
  const pale=alloy(0xbac1ca),gold=alloy(0xffb518,.19,.36),coal=alloy(0x2b3546);
  const amber=unlit(0xffb23d),red=unlit(0xff3523),mint=unlit(0x22ffb2);
  class Assembly {
    parts=new Map();
    constructor(coarse=false){this.coarse=coarse}
    put(shape,mat,x=0,y=0,z=0){
      shape.translate(x,y,z);
      if(!this.parts.has(mat))this.parts.set(mat,[]);
      this.parts.get(mat).push(shape);
      return shape;
    }
    block(mat,x,y,z,w,h,d,taper=1){
      const shape=new T.BoxGeometry(w,h,d);
      if(taper!==1){
        const p=shape.attributes.position;
        for(let i=0;i<p.count;i++)if(p.getY(i)>0){
          p.setX(i,p.getX(i)*taper);p.setZ(i,p.getZ(i)*taper);
        }
        shape.computeVertexNormals();
      }
      return this.put(shape,mat,x,y,z);
    }
    tube(mat,a,b,r,R=r,sides=12){
      const start=V(...a),end=V(...b);
      const shape=new T.CylinderGeometry(R,r,start.distanceTo(end),this.coarse?5:sides);
      shape.applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),end.clone().sub(start).normalize()));
      const center=start.lerp(end,.5);
      return this.put(shape,mat,center.x,center.y,center.z);
    }
    ball(mat,x,y,z,w,h,d){
      return this.put(new T.SphereGeometry(1,this.coarse?6:24,this.coarse?4:16).scale(w,h,d),mat,x,y,z);
    }
    surface(mat,n,m,position,uv=(u,v)=>[u,1-v],flip=false){
      const points=[],coords=[],idx=[];
      for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
        const u=i/n,v=j/m,p=position(u,v);
        points.push(...p);coords.push(...uv(u,v,p));
        if(i<n&&j<m){
          const a=j*(n+1)+i,b=a+n+1;
          idx.push(...(flip?[a,b,a+1,b,b+1,a+1]:[a,a+1,b,b,a+1,b+1]));
        }
      }
      const s=new T.BufferGeometry();
      s.setAttribute('position',new T.Float32BufferAttribute(points,3));
      s.setAttribute('uv',new T.Float32BufferAttribute(coords,2));
      s.setIndex(idx);s.computeVertexNormals();
      return this.put(s,mat);
    }
    // Cross sections are [station, centre height, horizontal radius, vertical radius].
    body(mat,x,sections,uv,segments=40){
      return this.surface(mat,segments,sections.length-1,(t,v)=>{
        const [z,y,w,h=w]=sections[Math.round(v*(sections.length-1))];
        return [x+w*cos(t*2*PI),y+h*sin(t*2*PI),z];
      },uv);
    }
    quad(mat,a,b,c,d){
      this.surface(mat,1,1,(u,v)=>v?u?c:d:u?b:a);
    }
    finish(){
      const group=new T.Group();
      // Keep the ship silhouette and deck fittings in the distance while
      // batching the painted surfaces into one vertex-coloured draw call.
      if(this.coarse){
        const all=[];
        for(const [material,parts] of this.parts)for(const geometry of parts){
          const n=geometry.attributes.position.count,colours=new Float32Array(n*3);
          for(let i=0;i<n;i++)material.color.toArray(colours,i*3);
          geometry.setAttribute('color',new T.Float32BufferAttribute(colours,3));
          all.push(geometry);
        }
        group.add(new T.Mesh(T.mergeGeometries(all),alloy(0xffffff,.27,.62,{vertexColors:true})));
        for(const piece of all)piece.dispose();
        return group;
      }
      for(const [material,parts] of this.parts){
        const mesh=new T.Mesh(T.mergeGeometries(parts),material);
        mesh.castShadow=mesh.receiveShadow=true;
        group.add(mesh);
        parts.forEach(part=>part.dispose());
      }
      this.parts.clear();
      return group;
    }
  }

  function paintMap(size,draw){
    if(typeof document==='undefined')return null; // Headless collision geometry needs no textures.
    const sheet=document.createElement('canvas');
    sheet.width=sheet.height=size;
    const c=sheet.getContext('2d');
    c.scale(size/1024,size/1024);
    draw(c);
    const tex=new T.CanvasTexture(sheet);
    tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=4;
    return tex;
  }
  const planUV=(u,v,[x,y,z])=>[(x+10)/20,(z+10)/24];
  function paint(enemy){
    const accent=enemy?'#d44222':'#ffc12f';
    const map=paintMap(enemy?512:2048,c=>{
      const rng=rand(628);
      c.fillStyle=enemy?'#706e6a':'#768597';c.fillRect(0,0,1024,1024);
      for(const s of [-1,1]){
        c.save();c.translate(512,0);c.scale(s,1);
        // Sealed leading edges, access hatches and flush rivets.
        const seam=(x,y,X,Y,rivets=false)=>{
          for(const shift of [1,0]){
            c.beginPath();c.moveTo(x,y+shift);c.lineTo(X,Y+shift);
            c.strokeStyle=shift?'#f7faff55':'#162032bc';c.lineWidth=.8;c.stroke();
          }
          if(rivets){
            const n=hypot(X-x,Y-y)/4.2;
            c.fillStyle='#0d192875';
            for(let j=0;j<n;j++)c.fillRect(x+(X-x)*j/n,y+(Y-y)*j/n-2.5,1.1,1.1);
          }
        };
        polygon(c,[[61,296],[450,718],[480,846],[415,894],[358,762],[158,576]],'#8493a0');
        polygon(c,[[108,523],[228,660],[187,731],[108,710]],'#5e7187');
        polygon(c,[[226,780],[465,802],[455,900],[265,843]],'#435471');
        polygon(c,[[54,770],[125,802],[294,941],[293,1000],[90,932]],'#4c5c71');
        polygon(c,[[98,852],[276,937],[295,985],[165,966]],'#28364a');
        polygon(c,[[205,833],[224,863],[252,990],[234,990]],accent);
        for(let y=160;y<930;y+=43+rng()*23){
          seam(0,y,109,y+4,true);
          c.fillStyle=rng()>.5?'#35455d35':'#c9daea34';c.fillRect(26,y-28,39,26);
        }
        for(const x of [16,24,70,96,114])seam(x,220,x,935,true);
        for(const x of [124,173,239,334,379,431])seam(x,428+x*.68,x+14,862,true);
        seam(91,392,477,746,true);seam(109,681,422,789,true);
        seam(132,728,466,808,true);seam(108,531,315,726);
        seam(111,850,268,933,true);seam(194,855,221,950);
        polygon(c,[[394,622],[478,696],[486,886],[394,889]],'#233244');
        c.fillStyle=accent;c.fillRect(399,662,28,190);c.fillRect(434,688,5,162);
        c.fillStyle='#202d40';
        for(const [x,y] of [[146,668],[191,654],[254,732],[367,769],[81,496]]){
          c.strokeStyle='#303e4c';c.lineWidth=1.3;
          c.beginPath();c.roundRect(x-12,y-14,24,28,4);c.stroke();
          for(let i=-8;i<=8;i+=4)c.fillRect(x-8,y+i,16,2);
        }
        for(let j=0;j<200;j++){
          c.fillStyle=rng()>.75?'#fbc345':'#223449a0';
          c.fillRect(12+rng()*368,453+rng()*374,1+rng()*7,1);
        }
        const ao=c.createLinearGradient(32,0,137,0);
        ao.addColorStop(0,'#18243500');ao.addColorStop(.65,'#14223470');ao.addColorStop(1,'#16243900');
        c.fillStyle=ao;c.fillRect(32,572,105,378);
        c.restore();
      }
      for(let i=0;i<45000;i++){
        c.fillStyle=rng()>.5?'#13243617':'#f7fcff19';
        c.fillRect(rng()*1024,rng()*1024,rng()*2+.35,.8);
      }
      c.font='italic 900 36px Arial';c.fillStyle='#162335';c.fillText('07',806,738);
      c.fillStyle='#e3e7e5';c.font='bold 11px Arial';c.fillText('S Q   0 7',193,722);
    });
    return alloy(0xffffff,.46,.46,{map});
  }

  function jet(enemy=false){
    const a=new Assembly(),skin=paint(enemy),band=enemy?red:gold;
    const fin=alloy(0xffffff,.4,.47,{map:paintMap(512,c=>{
      c.fillStyle='#1c293d';c.fillRect(0,0,1024,1024);
      polygon(c,[[0,1024],[203,672],[1024,443],[1024,1024]],'#2d4158');
      c.fillStyle=enemy?'#cc4125':'#ffbd26';c.fillRect(0,0,1024,114);
      c.fillRect(0,135,1024,15);
      c.fillStyle='#c1c8d1';c.font='italic 900 283px Arial';c.textAlign='center';
      c.fillText(enemy?'12':'07',521,541);
      c.font='bold 47px Arial';c.fillText('S Q U A D R O N',521,634);
      c.strokeStyle='#0c1829';c.lineWidth=6;c.strokeRect(78,180,790,631);
    })});
    a.body(skin,0,[[-8,.1,.035,.12],[-7,.34,.46,.37],[-5,.34,.83,.66],[-1,.4,1.34,.93],[2,.35,1.38,1.02],[4,.29,1.13,1.05],[6,.24,1,.94],[8,.22,.77,.73],[9,.19,.69,.64]],planUV);
    a.body(coal,0,[[9,.19,.69,.64],[10.8,.15,.48,.47],[12,.1,.21,.23],[12.8,.07,.018]]);
    a.tube(steel,[0,.07,12.7],[0,.07,13.58],.04,.01);
    // Gold-coated bubble canopy with two structural arches.
    a.body(skin,0,[[1.1,1.03,.36,.32],[2.5,1.04,.8,.49],[4,.89,1.01,.46],[5.3,.8,1.01,.43],[7.4,.71,.8,.31],[8.7,.57,.38,.23],[9.45,.55,.07,.1]],planUV);
    a.ball(black,0,1.02,5.31,.846,.51,3.36);
    a.ball(glass,0,1.07,5.27,.805,.938,3.19);
    for(const z of [3.94,6.31]){
      const k=sqrt(1-((z-5.27)/3.19)**2);
      a.body(iron,0,[[z-.045,1.07,.83*k,.957*k],[z+.046,1.07,.83*k,.957*k]]);
    }
    a.body(skin,0,[[-5.9,.7,.08,.09],[-1.8,1.19,.38,.29],[2.6,1.26,.52,.37],[3,1.21,.57,.28]],planUV);
    for(const s of [-1,1]){
      const x=s*1.31;
      a.body(skin,x,[[-7.45,0,.88,.87],[-6,.035,1.02,.98],[-3,.08,1.15,1.08],[.2,.05,1.24,1.04],[2.5,-.02,1.12,.84],[4.8,-.22,.76,.48]],planUV);
      // Angled intake lips, with a dark recessed throat.
      const rim=[[.91,-.02,5.53],[2.19,-.08,4.55],[1.88,-.92,4.26],[.87,-.94,5.04]];
      const mouth=rim.map(([u,y,z])=>[u*s,y,z]);
      const inner=rim.map(([u,y,z])=>[(1.5+(u-1.5)*.86)*s,-.45+(y+.45)*.81,z-.1]);
      a.quad(black,...inner);
      for(let j=0;j<4;j++){
        const next=(j+1)%4;
        const back=([u,y,z])=>[u*1.07,y-.06,z-3.24];
        a.quad(steel,mouth[j],mouth[next],inner[next],inner[j]);
        a.quad(skin,mouth[j],mouth[next],back(mouth[next]),back(mouth[j]));
      }
      for(let i=0;i<10;i++)a.block(iron,x,1.154,-2.95+i*.137,.62,.042,.066);
      // Airfoils taper at the tips and have a raised leading edge.
      function foil(x0,x1,front,back,frontTip,backTip,h,t){
        for(const upper of [-1,1]){
          a.surface(skin,8,18,(u,v)=>{
            const z0=back+(backTip-back)*u,z1=front+(frontTip-front)*u;
            const y=h-.23*u+upper*(1-.86*u)*t*Math.pow(sin(v*PI),.65);
            return [s*(x0+(x1-x0)*u),y,z0+(z1-z0)*v];
          },planUV,s*upper>0);
        }
      }
      foil(.92,9.21,6.35,-4.06,-3.04,-5.5,.22,.48);
      foil(1.48,5.62,-3.95,-7.59,-7.08,-8.92,.25,.17);
      // Separate hinged rudders, canted outward like the twin tails on the key art.
      for(const side of [-1,1]){
        a.surface(fin,4,6,(u,v)=>{
          const x=1.66+v*1.58+u*(1.23-.42*v)+side*.052;
          return [s*x,.52+3.99*v,-1.7-v*3.83-u*(5.25-3.15*v)];
        },(u,v)=>[side*s>0?1-u:u,v],side*s>0);
      }
      a.tube(iron,[s*1.66,.52,-1.7],[s*3.24,4.51,-5.53],.098,.043);
      a.tube(iron,[s*2.89,.52,-6.95],[s*4.05,4.51,-7.63],.083,.045);
      // Axial compressor casing, nozzle petals and incandescent inner throat.
      a.body(iron,x,[[-8.66,0,.735],[-8.17,0,.82],[-7.41,0,.89],[-6.94,0,.93]]);
      for(let i=0;i<20;i++){
        const corner=(u,r,z)=>[x+r*cos(u*PI/10),r*sin(u*PI/10),z];
        a.quad(i%2?steel:iron,corner(i,.85,-7.94),corner(i+.91,.85,-7.94),corner(i+.83,.75,-8.73),corner(i+.04,.75,-8.73));
      }
      for(const z of [-7.47,-7.66,-7.92])a.tube(black,[x,0,z],[x,0,z-.065],.906+(z+7.47)*.098,.899+(z+7.47)*.098,36);
      a.tube(black,[x,0,-8.62],[x,0,-8.64],.72,.72,40);
      a.tube(amber,[x,0,-8.65],[x,0,-8.67],.56,.56,36);
      for(const span of [4.52,6.34,9.16]){
        const z=span>8?-4.22:-2.19,y=span>8?0:-.57;
        a.block(coal,span*s,y+.18,z,.16,.47,2.9);
        a.body(pale,span*s,[[z-1.94,y,.11],[z+1.17,y,.142],[z+1.98,y,.008]],undefined,12);
        a.block(iron,span*s,y,z-1.9,.83,.055,.47);
        a.block(pale,span*s,y,z-1.88,.05,.71,.5);
        a.tube(band,[span*s,y,z+.46],[span*s,y,z+.58],.149);
      }
      a.ball(s<0?red:mint,s*9.22,.06,-4.84,.115,.1,.21);
    }
    return a.finish();
  }
  function vessel(flagship,coarse=false){
    const a=new Assembly(coarse),hull=alloy(0x596571),naval=alloy(0x98a4af),window=alloy(0x182c39,.61,.15);
    const deck=coarse?alloy(0x353d43):alloy(0xffffff,.22,.68,{map:paintMap(1024,c=>{
      const rng=rand(27);
      c.fillStyle='#353d43';c.fillRect(0,0,1024,1024);
      for(let i=0;i<4800;i++){
        c.fillStyle=rng()>.5?'#bcc4cc17':'#090d1917';c.fillRect(rng()*1024,rng()*1024,5+rng()*25,1);
      }
      c.fillStyle='#ced2cb';c.fillRect(76,0,10,1024);c.fillRect(930,0,10,1024);
      if(flagship){
        c.save();c.translate(495,0);c.rotate(.16);
        c.fillRect(-211,0,16,1100);c.fillRect(211,0,16,1100);
        for(let y=0;y<1100;y+=18)c.fillRect(-6,y,12,10);
        c.fillStyle='#ffe29b';c.fillRect(-190,0,6,1100);c.fillRect(196,0,6,1100);c.restore();
        c.fillRect(571,0,7,940);c.fillRect(688,0,7,620);
        c.fillStyle='#eaeeec';c.font='bold 90px Arial';c.fillText('81',392,101);
      }else{
        c.strokeStyle='#fff';c.lineWidth=8;c.beginPath();c.ellipse(512,870,285,67,0,0,PI*2);c.stroke();
        c.font='bold 78px Arial';c.fillText('H',477,897);
      }
    })});
    const L=flagship?151:106,B=flagship?35:14,H=flagship?21:12;
    const outline=[[-.89,-1],[-1,-.75],[-1,.53],[-.8,.81],[-.54,.95],[0,1],[.54,.95],[.8,.81],[1,.53],[1,-.75],[.89,-1]];
    const ring=(i,w,y)=>[outline[i][0]*B*w,y,outline[i][1]*L*(w*.22+.78)];
    const layers=[[.48,-6],[.72,1.5],[.85,H-5],[1,H]];
    for(let j=1;j<layers.length;j++)for(let i=0;i<outline.length;i++){
      const k=(i+1)%outline.length;
      a.quad(j===1?alloyRed:hull,ring(i,...layers[j-1]),ring(k,...layers[j-1]),ring(k,...layers[j]),ring(i,...layers[j]));
    }
    for(let i=0;i<outline.length;i++){
      const p=ring(i,1,H),q=ring((i+1)%outline.length,1,H);
      a.surface(deck,1,1,(u,v)=>v?u?q:p:[0,H,0],(u,v,r)=>[.5+r[0]/(2*B),.5+r[2]/(2*L)]);
    }
    for(const s of [-1,1]){
      if(coarse){
        if(flagship)a.block(pale,s*11,H+.25,0,1,.4,L*1.65);
        continue;
      }
      for(let i=-.78;i<.54;i+=.043){
        a.block(window,s*.84*B,H-5.6,i*L,1.4,.78,2.2);
        a.block(naval,s*.98*B,H+1,i*L,.16,2,.14);
      }
      a.block(naval,s*.98*B,H+2,-L*.12,.13,.13,L*1.32);
      for(const z of [-.73,-.39,.08,.45]){
        a.block(hull,s*B,H-2,z*L,6,4,10);
        a.tube(pale,[s*B,H,z*L],[s*B,H+4,z*L],1.73);
        a.ball(pale,s*B,H+4,z*L,1.7,1.7,1.7);
      }
    }
    const X=flagship?24:0,Y=H;
    for(const s of [-1,1])for(let j=-3;!coarse&&j<=2;j++){
      const z=j*L*.208;
      a.block(coal,s*(B-1.7),H-3,z,3.1,4.6,L*.17);
      a.block(naval,s*(B-.7),H-5.4,z,3.9,.45,L*.175);
      for(let k=-2;k<=2;k++)a.block(hull,s*B,H-3,z+k*L*.034,.55,4.7,.53);
      if(flagship){
        a.block(steel,s*B,H-1.4,z,1.47,.62,L*.165);
        a.block(iron,s*(B-3.65),H-9,z,1.68,2.6,9);
      }
    }
    a.block(hull,X,Y+6,0,18,13,63,.84);
    a.block(naval,X,Y+19,7,14,15,34,.86);
    for(let i=0;i<3;i++){
      const y=Y+12+i*6;
      a.block(steel,X,y,10,20,1,36);
      a.block(window,X,y+1.8,10,19,2.2,35);
      a.block(naval,X,y+3.49,10,20,1.22,36);
      for(let z=-6;!coarse&&z<=26;z+=3)for(const s of [-1,1])a.block(naval,X+s*9.47,y+1.8,z,.24,2.4,.37);
    }
    for(const z of [-20,11]){
      a.block(hull,X,Y+27,z,7,23,9,.71);
      a.block(iron,X,Y+39,z,5.7,2,7.3);
      a.tube(iron,[X,Y+31,z],[X,Y+62,z],1.4,.28);
      for(let j=0;j<3;j++){
        const y=Y+41+j*7;
        a.block(naval,X,y,z,21-j*5,.55,1.2);
        for(const s of [-1,1])a.tube(iron,[X,y-6,z],[X+s*(10-2.5*j),y,z],.14);
      }
      for(let i=0;!coarse&&i<5;i++){
        const y=Y+40+i*4;
        a.tube(steel,[X-3,y,z],[X+3,y+4,z],.21);
        a.tube(steel,[X+3,y,z],[X-3,y+4,z],.21);
      }
      a.block(hull,X,Y+57,z,10,3.8,1.8);
      a.ball(pale,X+6,Y+43,z,1.9,1.9,1.9);
      a.ball(red,X,Y+62,z,.62,.62,.62);
    }
    a.ball(pale,X+4,Y+33,-3,3.3,3.3,3.3);
    if(flagship){
      for(let j=0;j<6;j++){
        const x=j<4?24:-22,z=j<4?-103+j*15:66+(j-4)*17;
        a.body(naval,x,[[z-6,H+1.6,.63],[z+2,H+1.6,1.3],[z+7,H+1.6,.02]],undefined,10);
        a.quad(pale,[x-6,H+1.6,z-4],[x-6,H+1.6,z-2],[x,H+1.6,z+3],[x+6,H+1.6,z-4]);
        a.block(hull,x,H+2.7,z-4,.4,2,3);
      }
    }else for(const z of [45,70,-48]){
      a.block(naval,0,H+3.6,z,12,8,12,.7);
      for(const x of [-1,1])a.tube(iron,[x,H+6,z],[x,H+8,z+Math.sign(z)*16],.69,.43);
    }
    return a.finish();
  }
  function base(hq){
    const a=new Assembly(),concrete=alloy(0x686d70),khaki=alloy(0x53624a);
    if(hq){
      a.block(concrete,0,-9,0,184,51,119,.87);
      for(let i=0;i<4;i++){
        a.block(coal,0,18+10*i,0,146-i*18,8,97-i*11);
        a.block(concrete,0,23+10*i,0,150-i*18,3,101-i*11);
        for(let j=-5;j<=5;j++)a.block(amber,j*7,18+i*10,-49+i*5.5,4,2,1.5);
      }
      for(const x of [-57,57]){
        a.tube(iron,[x,12,0],[x,109,0],3.1,.78);
        a.ball(red,x,110,0,1.43,1.43,1.43);
        for(let y=45;y<104;y+=12)a.block(steel,x,y,0,18,1.6,2.6);
      }
      a.ball(pale,9,54,0,21,21,21);
    }else{
      a.block(khaki,0,0,0,30,8,17);
      for(let i=-1;i<=1;i++)for(let j=0;j<2;j++){
        const z=i*5;a.tube(khaki,[-11,j*4+4,z],[10,j*4+16,z],2.1);
        a.ball(black,10,j*4+16,z,2,2,2);
      }
    }
    return a.finish();
  }
  const alloyRed=alloy(0x832e1b);
  function harbor(){
    const a=new Assembly(),{blocks}=portLayout(1);
    const concrete=alloy(0x626874,.1,.78),rust=alloy(0xc3582a),trim=alloy(0x38627f);
    a.block(concrete,1250,0,3780,3150,17,560);
    for(let j=0;j<26;j++){
      const {x,z,h}=blocks[j];
      a.block(concrete,x,h/2,z,98,h,113);
      for(let y=15;y<h-2;y+=7)a.block(glass,x,y,z-56.7,91,3,1);
      if(j%4===0){
        for(const s of [-1,1]){
          a.tube(rust,[x+s*24,8,3540],[x+s*7,98,3540],2.5,1.7);
          a.tube(steel,[x,133,3540],[x,98,3405+s*28],.64);
        }
        a.block(rust,x,100,3510,8,5,247);
        a.block(rust,x,112,3540,6,44,7);
        a.block(pale,x,104,3605,23,14,30);
        a.tube(black,[x,100,3422],[x,42,3422],.65);
        a.block(rust,x,42,3422,7,5,16);
      }
      for(let i=0;i<12;i++)a.block([trim,rust,coal][i%3],x+21*(i%4),12+8*Math.floor(i/4),3570,20,8,8);
    }
    return a.finish();
  }
  function airfield(){
    const a=new Assembly(),tarmac=alloy(0x444952,.06,.81),concrete=alloy(0x96948b,.12,.85);
    const stripe=alloy(0xecebd5),lights=unlit(0xfff4b6);
    a.block(concrete,-815,8,2510,310,4,1170);
    a.block(tarmac,-750,10,2510,86,1,1130);
    for(const side of [-1,1]){
      a.block(stripe,-750+side*38,10.65,2510,1.6,.25,1125);
      for(let j=0;j<45;j++)a.block(lights,-750+side*41,11,1960+j*25,1.45,1,2);
      for(let j=-4;j<=4;j++)a.block(stripe,-750+j*7,10.65,2510+side*528,4,.28,39);
      for(let j=1;j<4;j++)a.block(stripe,-750+side*22,10.65,1980+82*j,7,.28,31);
    }
    for(let j=0;j<25;j++)a.block(stripe,-750,10.65,2030+j*40,2,.28,19);
    for(let i=0;i<6;i++){
      const z=2110+i*151;
      a.block(steel,-923,23,z,68,27,95);
      a.block(pale,-923,37,z,72,5,99,.81);
      a.block(iron,-888,21,z,2,22,78);
      for(let j=-3;j<=3;j++)a.block(coal,-886,21,z+j*10,1,22,1);
      a.block(gold,-843,10.3,z,84,.3,1.3);
    }
    a.block(concrete,-916,34,3010,20,50,20,.76);
    a.block(pale,-916,57,3010,27,9,27,1.25);
    a.block(glass,-916,65,3010,32,9,32,1.09);
    a.block(pale,-916,71,3010,37,3,37);
    a.ball(pale,-916,74,3010,5,5,5);
    // Paired concrete revetments along the summit and observation posts.
    for(const side of [-1,1]){
      a.block(concrete,-60+side*105,205,2720,8,10,148);
      for(const z of [2651,2789]){
        const x=-60+side*101;
        a.block(coal,x,210,z,27,14,28,.86);
        a.block(concrete,x,218,z,26,4,27);
        a.tube(iron,[x,214,z],[x+side*12,218,z-24],1.6,1.12);
      }
    }
    return a.finish();
  }
  const airframe=id=>buildAirframe(id,{Assembly,alloy,paintMap,black,steel,iron,glass,pale,amber,red,mint});
  function missile(){
    const a=new Assembly();
    const ceramic=alloy(0xe1e6e7,.18,.35);
    a.body(ceramic,0,[[-2,0,.15],[-1.83,0,.19],[1.18,0,.19],[1.55,0,.15],[1.89,0,.081],[2.1,0,.01]],undefined,14);
    a.body(steel,0,[[1.56,0,.151],[1.83,0,.102],[2,0,.056],[2.12,0,.005]],undefined,20);
    for(const z of [-1.82,-1.12,.31,1.08])a.tube(steel,[0,0,z],[0,0,z+.034],.196);
    a.tube(amber,[0,0,-1.47],[0,0,-1.37],.195);
    a.tube(iron,[0,0,1.14],[0,0,1.23],.193);
    a.tube(gold,[0,0,.57],[0,0,.72],.194);
    a.tube(iron,[0,0,-2.08],[0,0,-1.92],.144,.163);
    a.tube(black,[0,0,-2.09],[0,0,-2.08],.106);
    for(let i=0;i<4;i++){
      const angle=PI*(.25+i*.5);
      const at=(r,z)=>[r*cos(angle),r*sin(angle),z];
      a.quad(steel,at(.19,.95),at(.32,.91),at(.32,1.07),at(.19,1.3));
      a.quad(iron,at(.13,-1.94),at(.64,-2.12),at(.64,-1.74),at(.13,-1.12));
      a.quad(ceramic,at(.14,-.95),at(.45,-.91),at(.45,-.68),at(.14,.29));
    }
    const body=a.finish();
    body.traverse(part=>{part.castShadow=part.receiveShadow=false});
    return body;
  }
  const raid=()=>navalBase({Assembly,alloy,unlit,paintMap,black,steel,iron,glass,pale,gold,red});
  const walls=()=>fortifiedBanks({Assembly,alloy,unlit,steel,iron,pale});
  return {jet,vessel,base,harbor,airfield,airframe,missile,raid,walls};
}
export {modelFactory};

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
class Shape {
  data=[];
  tri(a,b,c,col,kind=0){
    const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2];
    const u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];
    const n=norm(vec(y*w-z*v,z*u-x*w,x*v-y*u));
    for(const p of [a,b,c]){
      const normal=p.normal||n;
      this.data.push(...p,normal.x,normal.y,normal.z,((col>>16)&255)/255,((col>>8)&255)/255,(col&255)/255,kind);
    }
  }
  face(points,col,k){
    for(let i=2;i<points.length;i++)this.tri(points[0],points[i-1],points[i],col,k);
  }
  loft(rings,color,k,cap=true){
    for(let i=1;i<rings.length;i++){
      const a=rings[i-1],b=rings[i];
      for(let j=0;j<a.length;j++){
        const t=(j+1)%a.length;
        this.face([a[j],b[j],b[t],a[t]],typeof color==='function'?color(i,j):color,k);
      }
    }
    if(cap){
      const end=typeof color==='function'?color(0,0):color;
      this.face(rings[0],end,k);this.face(rings.at(-1),end,k);
    }
  }
  box(x,y,z,w,h,d,color,k,top=1){
    this.loft([-1,1].map(s=>[[-1,-1],[-1,1],[1,1],[1,-1]].map(([a,b])=>
      [x+a*w*.5*(s<0?1:top),y+s*h*.5,z+b*d*.5*(s<0?1:top)])),color,k);
  }
  barrel(x,sections,color,k=0,n=16){
    this.loft(sections.map(([z,y,w,h=w])=>Array.from({length:n},(_,i)=>
      [x+w*cos(2*PI*i/n),y+h*sin(2*PI*i/n),z])),color,k);
  }
}
function fighterMesh(enemy=false){
  const m=new Shape(),paint=enemy?0x66747a:0x526782,accent=enemy?0xdd4126:0xffb534;
  const metal=0x8494a4,dark=0x202c3b;
  m.barrel(0,[[-7,.05,.5,.3],[-5,.18,1.04,.71],[-1,.16,1.53,1.02],[4,.1,1.12,.99],[8,.02,.78,.78],[10,0,.56,.54],[13,-.18,.025]],(i,j)=>i>=6?dark:j<8?metal:paint);
  m.barrel(0,[[2,.75,.17,.13],[3.9,.9,.68,.76],[5.9,.9,.67,.76],[7.7,.65,.44,.34],[8.35,.53,.04]],0x16354c,2,24);
  m.barrel(0,[[5.54,.91,.69,.77],[5.64,.91,.69,.77]],dark);
  for(const s of [-1,1]){
    const side=a=>a.map(([x,y,z])=>[x*s,y,z]);
    const panel=(pts,col,k=0)=>m.face(side(pts),col,k);
    const wing=side([[.9,0,6.5],[2.8,.04,2.4],[9.4,.02,-3.8],[9.3,.08,-5.5],[2.1,.04,-4.7],[.8,.04,-6]]);
    m.loft([wing,wing.map(([x,y,z])=>[x,y-.23,z])],paint);
    panel([[2.5,.115,2.65],[9.38,.115,-3.8],[9.32,.115,-4.12],[3,.115,1.45]],metal);
    panel([[7.9,.14,-2.5],[8.65,.14,-3.2],[8.65,.14,-5.4],[7.9,.14,-5.3]],accent);
    panel([[2.41,.13,-3.1],[7.67,.13,-4.39],[7.67,.13,-5.28],[2.41,.13,-4.65]],0x35475e);
    panel([[2.8,.14,-3.25],[7.6,.14,-4.45],[7.6,.14,-4.5],[2.8,.14,-3.3]],dark);
    for(let i=0;i<4;i++){
      const u=3+i*1.28;
      panel([[u,.148,-3.15-i*.31],[u+.04,.148,-3.15-i*.31],[u+.04,.148,-4.69-i*.15],[u,.148,-4.69-i*.15]],dark);
    }
    panel([[2.4,.16,-1],[3.6,.16,-1.6],[3.65,.16,-2.7],[2.4,.16,-2.2]],0x384c64);
    for(let j=0;j<6;j++)m.box(s*2.93,.17,-1.54-j*.14,.68,.018,.06,0x212e39);
    panel([[5.8,.15,-2.82],[6.9,.15,-3.5],[6.62,.15,-3.5],[5.8,.15,-3.15]],0x192b3d);
    panel([[3.2,.15,.9],[3.25,.15,.82],[4.8,.15,-3.5],[4.74,.15,-3.5]],dark);
    const tail=side([[1.2,.09,-4.3],[3,.05,-5],[5.3,.02,-7.1],[5.2,.01,-8.5],[1,.04,-7.2]]);
    m.loft([tail,tail.map(([x,y,z])=>[x,y-.14,z])],paint);
    panel([[4.3,.09,-6.28],[4.65,.09,-6.59],[4.65,.09,-8.28],[4.3,.09,-8.17]],accent);
    const x=s*1.27;
    m.barrel(x,[[-7.65,0,.82],[-6.2,0,.96],[-3,0,1.13,.97],[1,-.14,1.02,.89],[3.5,-.38,.74,.44]],(i,j)=>j%4===1?0x586b82:paint);
    m.barrel(x,[[-8.44,0,.68],[-7.82,0,.8],[-7.01,0,.87]],(i,j)=>j%2?0x41474e:0x232830,0,24);
    m.barrel(x,[[-8.47,0,.54],[-8.45,0,.55]],0xff9032,3,24);
    for(let j=0;j<6;j++)m.box(x,.985,-2+j*.25,.77,.04,.12,dark);
    for(let j=0;j<4;j++){
      const z=-7.33-j*.26;
      const radius=.878-j*.034;
      m.barrel(x,[[z,0,radius],[z-.05,0,radius]],0x101921,0,24);
    }
    const fin=side([[1.45,.44,-2],[2.44,3.94,-5.86],[3.27,3.94,-7.6],[2.04,.41,-6.85]]);
    m.loft([fin,fin.map(([x,y,z])=>[x+s*.16,y,z])],dark);
    for(const d of [0,.16]){
      const a=fin.map(([x,y,z])=>[x+s*d,y,z]);
      m.face([a[1],a[2],[a[2][0]-s*.135,3.53,-7.59],[a[1][0]-s*.136,3.53,-5.4]],accent,3);
    }
    const code=[[0,0,1,1],[1,0,1,1],[2,0,1,1],[0,1,1,3],[2,1,1,3],[0,4,3,1],[4,0,3,1],[6,1,1,1],[5,2,1,3]];
    for(const [a,b,w,h] of code){
      const corners=[[a,b],[a+w,b],[a+w,b+h],[a,b+h]];
      m.face(corners.map(([u,v])=>{
        const t=.17+.073*(s>0?u:7-u),f=.22+v*.045;
        return [s*(2.44+.83*t-1.04*f+.068),3.94-3.5*f,-5.86-1.74*t+.48*f-.42];
      }),0xe6ecf3,3);
    }
    for(const span of [4.5,6.6,9.35]){
      const z=span>8?-4.4:-2.1;
      m.barrel(s*span,[[z-1.8,-.35,.105],[z+1.38,-.35,.13],[z+2,-.35,.01]],0xc5d1d8,0,8);
      m.box(s*span,-.33,z-1.3,.75,.055,.56,metal);
    }
    m.box(s*9.36,.12,-4.7,.18,.11,.35,s<0?0xff3322:0x2fffb1,3);
  }
  return m;
}
function carrier(){
  const m=new Shape(),grey=0x758696,dark=0x243548;
  const outline=[[-13,-108],[-19,-80],[-19,52],[-13,86],[0,126],[13,86],[19,52],[19,-80],[13,-108]];
  m.loft([[-6,.8],[3,.93],[13,1]].map(([y,s])=>outline.map(([x,z])=>[x*s,y,z*s])),i=>i===1?0x943a2e:0x485965);
  m.face(outline.map(([x,z])=>[x,13.1,z]),0x455260);
  for(const side of [-1,1]){
    const wake=[[0,0,124],[19,0,58],[23,0,-94],[11,0,-109]];
    for(let j=1;j<wake.length;j++){
      const a=wake[j-1],b=wake[j];
      m.face([[a[0]*side,.37,a[2]],[b[0]*side,.37,b[2]],[(b[0]+14)*side,.01,b[2]-40],[(a[0]+7)*side,.01,a[2]-40]],0x8de6f8,7);
    }
    m.face([[0,.36,-93],[side*19,.36,-91],[side*34,.01,-230],[0,.01,-267]],0xceefff,7);
    for(let z=-82;z<=54;z+=5)m.box(side*18.8,9,z,.5,.85,1.5,dark);
    for(let z=-82;z<=48;z+=8)m.box(side*18.5,14,z,.17,2,.18,grey);
    m.box(side*18.5,15,0-17,.23,.2,135,grey);
    for(let z=-47;z<25;z+=16)m.box(side*14,17,z,6,7,10,0x74838e);
  }
  m.box(0,18,-4,32,11,121,grey,0,.87);
  m.box(0,29,15,26,13,40,grey,0,.78);
  m.box(0,36,19,25,3,31,0x1c3446,2);
  m.box(0,39,19,27,2,33,grey);
  m.box(0,46,10,12,15,13,grey,0,.5);
  for(const z of [-30,-10]){
    m.box(0,31,z,14,17,14,0x576572,0,.82);
    m.box(0,40,z,12,3,12,dark);
  }
  for(const z of [12,-38]){
    m.box(0,51,z,1.3,45,1.3,dark);
    for(let j=0;j<3;j++)m.box(0,50+j*8,z,21-5*j,1.1,1.2,grey);
    m.box(0,75,z,1.8,1.5,1.8,0xff5140,3);
  }
  for(const z of [78,52,-74]){
    m.box(0,19,z,14,12,18,grey,0,.68);
    for(const x of [-2,2])m.box(x,22,z+Math.sign(z)*12,1.3,1.3,24,dark);
  }
  for(let i=0;i<13;i++)m.box(0,13.3,-96+i*1.4,1.2,.1,1.2,0xdde2de);
  return m;
}
function archipelago(g){
  const m=new Shape(),rng=rand(708+g.level),alpine=g.level===2;
  function reef(x,z,w,d,height,base=false){
    const phase=rng()*6.28;
    const n=base?32:56,bands=[],steps=base?9:16;
    for(let j=0;j<=steps;j++){
      const ring=[],r=j/steps;
      for(let i=0;i<n;i++){
        const a=2*PI*i/n;
        const t=r*(1+.18*sin(3*a+phase)+.1*sin(a*5-phase*3)+.06*cos(a*11)+.02*rng());
        const h=height*(1-r**1.35)*(1+sin(a*4+r*3)*r*.42+.085*(rng()-.5));
        const y=j===steps?-1:j===steps-1?1.2:base?min(height*.84,h*1.6):j===0?height:h;
        ring.push([x+w*t*cos(a),y,z+d*t*sin(a)]);
      }
      bands.push(ring);
    }
    for(let i=0;i<n;i++)for(let j=0;j<=steps;j++){
      const across=sub(vec(...bands[j][(i+1)%n]),vec(...bands[j][(i+n-1)%n]));
      const radial=sub(vec(...bands[min(steps,j+1)][i]),vec(...bands[max(0,j-1)][i]));
      bands[j][i].normal=j?norm(vec(across.y*radial.z-across.z*radial.y,across.z*radial.x-across.x*radial.z,across.x*radial.y-across.y*radial.x)):vec(0,1,0);
    }
    for(let i=0;i<n;i++)for(let j=1;j<=steps;j++){
      const k=(i+1)%n,a=bands[j],b=bands[j-1];
      m.face([a[i],a[k],b[k],b[i]],alpine?0x334338:0x335333,1);
      if(j===steps){
        const beach=p=>[x+(p[0]-x)*.87,.76,z+(p[2]-z)*.87];
        const outside=p=>[x+(p[0]-x)*1.09,.01,z+(p[2]-z)*1.09];
        m.face([beach(a[i]),beach(a[k]),outside(a[k]),outside(a[i])],alpine?0x557e82:0x36bdb7,4);
      }
      if(j<steps-2&&j>2&&a[i][1]<120&&rng()<.41&&!base){
        const [xx,yy,zz]=a[i];
        m.box(xx,yy+1,zz,5+rng()*6,8+rng()*7,8,0x214839,6,.07);
      }
    }
  }
  for(let i=0;i<34;i++){
    const side=i%2?1:-1,z=-2300+340*i+rng()*80;
    const center=g.level===2?-z*.575:g.level===1?z*.59:0;
    const size=(alpine?390:95)+rng()*250;
    const offset=size+260+rng()*1250;
    reef(center+side*offset,z,size,size*(.6+rng()),size*(alpine?.6:.11+rng()*.14));
  }
  reef(-315,380,138,210,29);
  reef(375,795,165,149,40);
  reef(-475,1110,193,260,51);
  for(const e of g.entities){
    if(e.type!=='sam'&&e.type!=='hq')continue;
    const hq=e.type==='hq';
    reef(e.x,e.z,hq?285:127,hq?310:145,e.y,true);
    m.box(e.x,e.y*.5-3,e.z,hq?185:65,e.y,hq?118:50,0x6e7070,0,.88);
  }
  if(g.level===1){
    m.box(1400,2,3630,3090,12,470,0x545960);
    for(let i=0;i<34;i++){
      const x=i*90,z=3500+rng()*140,h=rng()*64+25;
      m.box(x,h/2,z,76,h,90,0x7e8590);
      for(let y=15;y<h-3;y+=8)m.box(x,y,z-45,65,3,2,0x303f50);
      if(i%5===0){
        m.box(x,59,3410,8,118,11,0xaf4b22);
        m.box(x,118,3370,8,7,214,0xbd5833);
        m.box(x,90,3280,1,52,1,0x372f35);
      }
    }
  }
  return m;
}
function emplacement(hq){
  const m=new Shape();
  if(hq){
    m.box(0,18,0,153,48,102,0x556070,0,.83);
    m.box(0,48,0,93,32,71,0x757989);
    m.box(0,56,0,95,7,73,0x1e2f45);
    for(const x of [-64,56]){
      m.box(x,61,0,8,110,7,0x515663,0,.3);
      m.box(x,117,0,2,4,2,0xff4222,3);
      for(let i=0;i<4;i++)m.box(x,68+12*i,0,23,1,2,0x303943);
    }
    for(let i=0;i<12;i++)m.box(i*10-55,28,-49,6,4,3,0xffcc67,3);
  }else{
    m.box(0,2,0,30,11,18,0x444c37);
    for(let j=0;j<4;j++)for(let k=0;k<5;k++)m.box(11-k*5,7+k*3,j*4-6,6,4,3,0x777966);
  }
  return m;
}
function initWorld(el){
  const gl=el.getContext('webgl2',{alpha:true,antialias:true,premultipliedAlpha:false});
  if(!gl)return null;
  const program=gl.createProgram();
  function shader(type,source){
    const s=gl.createShader(type);gl.shaderSource(s,'#version 300 es\n'+source);gl.compileShader(s);
    if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(program,s);
  }
  shader(gl.VERTEX_SHADER,`
    precision highp float;
    layout(location=0) in vec3 pos;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 paint;
    layout(location=3) in float mat;
    uniform mat3 model,view;
    uniform vec3 origin,eye;
    uniform vec4 lens;
    out vec3 p,n,color,local;
    flat out int kind;
    void main(){
      p=origin+model*pos;
      local=pos;
      n=normalize(model*normal);
      color=paint;
      kind=int(mat);
      vec3 q=transpose(view)*(p-eye);
      gl_Position=vec4(q.xy*lens.xy+q.z*lens.zw,q.z*1.00012-1.2,q.z);
    }`);
  shader(gl.FRAGMENT_SHADER,`
    precision highp float;
    in vec3 p,n,color,local;
    flat in int kind;
    uniform vec3 eye,light,sea,haze;
    uniform sampler2D grain;
    uniform float clock,flash;
    out vec4 frag;
    void main(){
      vec3 V=normalize(eye-p);
      float distanceToEye=length(eye-p);
      float fog=smoothstep(280.,7200.,distanceToEye);
      vec3 N=dot(n,V)<0.?-n:n;
      vec3 C=color;
      float shine=0.;
      if(kind==5 || kind==4 || kind==7){
        vec2 uv=p.xz*vec2(.003,.008);
        vec2 a=texture(grain,uv+clock*.017).rg;
        vec2 b=texture(grain,uv*3.19-clock*.024).rg;
        vec2 swell=texture(grain,uv*.19-clock*.006).rg;
        vec2 wave=(a*.63+.24*b+.85*swell-.86);
        vec3 normal=normalize(vec3(wave.x*.21,1.,wave.y*.32));
        float glint=.74*pow(max(dot(reflect(-V,normal),light),0.),72.);
        float edge=pow(1.-clamp(V.y,0.,1.),3.);
        C=mix(sea,haze,.38*edge)+vec3(.10,.16,.2)*wave.x+glint*vec3(1.,.81,.61);
        C+=vec3(.19,.24,.28)*smoothstep(.45,.72,wave.y);
        if(kind==4){
          C=mix(C,color,.67*smoothstep(.0,.62,p.y));
          C+=vec3(.6)*smoothstep(.36,.57,p.y+wave.x*.3);
        }
        if(kind==7)C=mix(C,color,clamp(local.y*2.5+.54*wave.x,0.,1.));
        frag=vec4(mix(C,haze,fog*.65),1.-smoothstep(3100.,8000.,distanceToEye));
        return;
      }
      float diffuse=max(dot(N,light),0.);
      vec3 reflection=reflect(-V,N);
      if(kind==1){
        vec2 st=vec2(p.x+p.y*.28,p.z+p.y*.57);
        float detail=texture(grain,st*.006).r+.64*texture(grain,st*.031).g;
        float macro=texture(grain,st*.00045).r+.45*texture(grain,st*.0015).g;
        C=mix(C,vec3(.34,.32,.32),smoothstep(.16,.46,1.-N.y+.2*macro+.0012*p.y));
        C=mix(C,vec3(.93,.9,.91),smoothstep(183.,247.,p.y+detail*25.+macro*36.-60.*(1.-N.y)));
        C=mix(vec3(.82,.73,.57),C,smoothstep(.8,4.3,p.y+detail+macro-1.));
        C*=.33+detail*.52+macro*.39;
      }else{
        float rim=pow(1.-max(0.,dot(V,N)),3.);
        shine=pow(max(0.,dot(reflection,light)),kind==2?100.:38.)*(kind==2?.85:.38);
        C+=vec3(.24,.33,.46)*rim;
        if(kind==2)C+=vec3(.2,.53,.73)*smoothstep(.04,.9,reflection.y);
        if(kind==0){
          vec2 panel=vec2(local.x+local.y*.5,local.z+local.y*.22)*vec2(.66,.45);
          vec2 seams=abs(fract(panel)-.5);
          vec2 edge=smoothstep(vec2(0.),max(fwidth(panel),vec2(.003)),seams);
          C*=1.-.19*(1.-min(edge.x,edge.y))*(1.-smoothstep(18.,120.,distanceToEye));
          C*=.95+.10*texture(grain,local.xz*.4).r;
        }
        if(kind==6)shine=0.;
      }
      C=C*(vec3(.49,.57,.67)+diffuse*vec3(.69,.61,.51))+shine+flash;
      if(kind==3)C=color;
      frag=vec4(mix(C,haze,fog*.9),1.);
    }`);
  gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  const u=Object.fromEntries(['model','view','origin','eye','lens','clock','light','sea','haze','flash'].map(n=>[n,gl.getUniformLocation(program,n)]));
  const random=rand(1098),noise=Uint8Array.from({length:256*256*2},()=>random()*256);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RG8,256,256,0,gl.RG,gl.UNSIGNED_BYTE,noise);
  gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
  const mesh=m=>{
    const vao=gl.createVertexArray(),buf=gl.createBuffer();
    gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,buf);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(m.data),gl.STATIC_DRAW);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12);
    }
    return {vao,count:m.data.length/10};
  };
  const ocean=new Shape();
  ocean.face([[-10000,0,-10000],[10000,0,-10000],[10000,0,10000],[-10000,0,10000]],0,5);
  const water=mesh(ocean),land=[],player=mesh(fighterMesh()),ship=mesh(carrier());
  const models={jet:mesh(fighterMesh(true)),ship,sam:mesh(emplacement(false)),hq:mesh(emplacement(true))};
  const I=axes(0),zero=vec();
  const matrix=b=>b.flatMap(xyz);
  function draw(m,pos=zero,basis=I,scale=1,hit=0){
    gl.bindVertexArray(m.vao);
    gl.uniformMatrix3fv(u.model,false,matrix(basis).map(v=>v*scale));
    gl.uniform3fv(u.origin,xyz(pos));
    gl.uniform1f(u.flash,max(0,hit)*2);
    gl.drawArrays(gl.TRIANGLES,0,m.count);
  }
  gl.enable(gl.DEPTH_TEST);
  return (g,cam)=>{
    if(gl.isContextLost())return false;
    const p=g.player,level=g.level;
    gl.viewport(0,0,el.width,el.height);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniformMatrix3fv(u.view,false,matrix(cam.basis));
    gl.uniform3fv(u.eye,xyz(cam.eye));
    gl.uniform3fv(u.light,xyz(forward(level===0?.46:-.7,level===1?.91:.38)));
    gl.uniform3fv(u.sea,[[.044,.134,.23],[.012,.28,.39],[.13,.135,.25]][level]);
    gl.uniform3fv(u.haze,[[.57,.49,.5],[.47,.71,.84],[.59,.45,.59]][level]);
    gl.uniform4f(u.lens,2*cam.zoom/width,2*cam.zoom/height,2*cam.cx/width-1,1-2*cam.cy/height);
    gl.uniform1f(u.clock,g.time);
    draw(water,vec(p.x,0,p.z));
    land[level]??=mesh(archipelago(g));draw(land[level]);
    for(const e of g.entities){
      if(!e.hp)continue;
      const boat=e.type==='ship';
      const basis=boat?axes(-.96,0,sin(g.time)*.018):axes(e.yaw,0,e.bank||0);
      draw(models[e.type],boat?vec(e.x,0,e.z):e,basis,boat&&!e.primary?.78:e.type==='jet'?1.55:1,e.hit);
    }
    gl.clear(gl.DEPTH_BUFFER_BIT);
    draw(player,p,axes(p.yaw,p.pitch,p.roll));
    return true;
  };
}

import {distantTerrain} from './detail.ts';
import {sin,cos,abs,max,sqrt,PI,clamp} from './math.ts';
import {rand,field,noise} from './terrain.ts';
function seaAndLand(T,scene){
  const side=256;
  const pixels=new Uint8Array(side*side*4);
  for(let i=0;i<side*side;i++){
    const x=i%side,z=i>>8;
    pixels[i*4]=field[i]*255;
    pixels[i*4+1]=noise(x/4,z/4)*255;
    pixels[i*4+2]=(noise(x/16,z/16)*.51+noise(x/8,z/8)*.26+noise(x/4,z/4)*.13+field[i]*.1)*255;
    pixels[i*4+3]=255;
  }
  const grain=new T.DataTexture(pixels,side,side);
  grain.wrapS=grain.wrapT=T.RepeatWrapping;
  grain.generateMipmaps=true;grain.minFilter=T.LinearMipmapLinearFilter;grain.magFilter=T.LinearFilter;
  grain.anisotropy=4;grain.needsUpdate=true;

  const uniforms={
    snow:{value:1},grain:{value:grain},time:{value:0},sun:{value:new T.Vector3()},
    water:{value:new T.Vector3()},sky:{value:new T.Vector3()},glow:{value:new T.Vector3()},
    movingCount:{value:0},ships:{value:new Float32Array(26*4)}
  };
  const shared=`
    uniform sampler2D grain;
    uniform float time,snow;
    uniform vec3 sun,water,sky,glow;
    varying vec3 world;
    vec3 wind(vec2 p){
      vec2 uv=p*vec2(.0015,.0031);
      vec3 a=texture2D(grain,uv+vec2(.008,.018)*time).rgb;
      vec3 b=texture2D(grain,mat2(.78,-.64,.64,.78)*uv*2.2-time*.013).rgb;
      vec3 c=texture2D(grain,uv*6.3+time*.008).rgb;
      return vec3(a.b+b.g*.44+c.r*.17,b.b+a.g*.44+c.g*.17,a.r+b.r*.61)-.805;
    }
    vec3 seaColor(vec3 view,vec3 waves,float rough){
      float fade=1.-smoothstep(1200.,5100.,length(view));
      vec3 V=normalize(view);
      vec3 N=normalize(vec3(waves.x*.31*fade,1.,waves.y*.24*fade));
      vec3 reflection=reflect(-V,N);
      float facing=1.-clamp(dot(N,V),0.,1.);
      float highlight=clamp(dot(reflection,sun),0.,1.);
      float sheen=pow(highlight,18.)*.52+pow(highlight,178.)*1.31;
      vec3 base=mix(water,sky,.39*pow(facing,4.));
      base*=.97+waves.x*.36+waves.z*.1;
      return base+glow*sheen*rough*.78+smoothstep(.38,.74,waves.x+waves.y*.25)*.09;
    }`;
  const ocean=new T.Mesh(new T.PlaneGeometry(48000,48000),new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,
    vertexShader:`
      varying vec3 world;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        world.z=-world.z;
      }`,
    fragmentShader:shared+`
      uniform int movingCount;
      uniform vec4 ships[26];
      void main(){
        vec3 V=cameraPosition*vec3(1.,1.,-1.)-world;
        vec3 waves=wind(world.xz);
        vec3 C=seaColor(V,waves,1.);
        for(int i=0;i<26;i++){
          if(i>=movingCount)break;
          vec2 d=(world.xz-ships[i].xy)/ships[i].z;
          if(dot(d,d)>193600.)continue;
          float c=cos(ships[i].w),s=sin(ships[i].w);
          vec2 p=mat2(c,s,-s,c)*d;
          float lengthwise=-p.y+102.;
          float fade=smoothstep(0.,54.,lengthwise)*(1.-smoothstep(184.,510.,lengthwise));
          float path=abs(abs(p.x)-lengthwise*.19);
          float surf=1.-smoothstep(1.,max(3.,12.+lengthwise*.025),path+waves.y*7.);
          float churn=(1.-smoothstep(10.,36.,abs(p.x)))*smoothstep(170.,200.,lengthwise);
          C=mix(C,vec3(.85,.94,1.),clamp((surf+churn)*(.54+waves.z)*fade,0.,.88));
        }
        gl_FragColor=vec4(C,1.-smoothstep(2600.,8300.,length(V)));
      }`
  }));
  ocean.rotation.x=-PI/2;ocean.renderOrder=-4;scene.add(ocean);
  const ground=new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,transparent:true,depthWrite:true,
    vertexShader:`
      varying vec3 world,normalW;
      attribute float ambient;
      varying float exposure;
      varying float altitude;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        normalW=normal;
        exposure=ambient;
        altitude=world.y;
        world.y=max(.15,world.y);
        gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
        world.z=-world.z;
      }`,
    fragmentShader:shared+`
      varying vec3 normalW; varying float altitude,exposure;
      void main(){
        vec3 v=cameraPosition*vec3(1.,1.,-1.)-world;
        vec3 N=normalize(normalW);
        vec2 uv=world.xz+vec2(.08,.115)*altitude;
        vec3 d=texture2D(grain,uv*.0045).rgb;
        vec3 m=texture2D(grain,uv*.00085).rgb;
        vec3 fine=texture2D(grain,uv*.023).rgb;
        float trees=d.b*.58+m.b*.42;
        float height=altitude+(d.g-.5)*2.;
        float slope=1.-abs(N.y);
        float rock=smoothstep(.23,.42,slope+trees*.18+fine.b*.095);
        vec3 canopy=mix(vec3(.025,.089,.086),vec3(.22,.31,.125),trees);
        vec3 cliffs=texture2D(grain,vec2(world.x+world.z,altitude)*vec2(.008,.013)).rgb;
        vec3 stone=mix(vec3(.14,.128,.128),vec3(.46,.415,.374),.45*d.b+.55*cliffs.g);
        vec3 C=mix(canopy,stone,rock);
        C=mix(C,vec3(.89,.91,.99),snow*smoothstep(148.,206.,height+trees*95.-slope*138.));
        C=mix(vec3(.72,.65,.53),C,smoothstep(.2,6.3,height+rock*2.9));
        float sunlit=clamp(dot(N,sun)+.25,0.,1.);
        C*=mix(vec3(.49,.57,.75),vec3(1.24,1.16,1.05),sunlit);
        C*=.47+.3*d.r+.24*fine.g+.33*m.b+.2*d.g;
        float clouds=texture2D(grain,world.xz*.000116+vec2(time*.00095,.0)).b;
        C*=exposure*mix(1.05,.78,smoothstep(.38,.74,clouds));
        if(altitude<.8){
          vec3 waves=wind(world.xz);
          float edge=altitude+waves.y*.56+sin(time*1.6+d.b*4.)*.35;
          vec3 shallow=mix(seaColor(v,waves,.86),vec3(.08,.37,.38),smoothstep(-11.,.45,edge)*.65);
          shallow+=smoothstep(-1.8,.22,edge)*(.30+waves.z*.46+d.g*.13);
          C=mix(shallow,C,smoothstep(-.23,.8,altitude));
        }
        float fog=1.-exp(-.000000095*dot(v,v));
        gl_FragColor=vec4(mix(C,sky,fog*.84),smoothstep(-12.,-5.,altitude)*(1.-smoothstep(4900.,8000.,length(v))));
      }`
  });
  // Each stand is a pair of crossed cut-outs and a high-angle canopy.
  // Multiple scales of leaf clusters break up the silhouette at low altitude.
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=256;
  const brush=sheet.getContext('2d'),leafRand=rand(942);
  brush.fillStyle='#38342a';brush.fillRect(123,102,10,154);
  for(let i=0;i<165;i++){
    const radius=sqrt(leafRand()),angle=leafRand()*2*PI;
    const x=128+radius*cos(angle)*100,y=113+radius*sin(angle)*91;
    for(let j=0;j<72;j++){
      const a=leafRand()*PI*2,r=19*sqrt(leafRand());
      const lum=Math.round(18+.38*(220-y)+r*.55+leafRand()*38);
      brush.fillStyle='rgb('+lum+','+(lum+18)+','+Math.round(lum*.76)+')';
      brush.beginPath();brush.arc(x+r*cos(a),y+r*sin(a),1+leafRand()*4,0,PI*2);brush.fill();
    }
  }
  const treeTex=new T.CanvasTexture(sheet);treeTex.colorSpace=T.SRGBColorSpace;
  const foliage=T.mergeGeometries([new T.PlaneGeometry(2,2),
    new T.PlaneGeometry(2,2).rotateY(PI/2),new T.PlaneGeometry(1.95,1.95).rotateX(-PI/2).translate(0,.38,0)]);
  const leaves=new T.MeshBasicMaterial({map:treeTex,alphaTest:.48,side:T.DoubleSide,toneMapped:false});
  const dummy=new T.Object3D(),tint=new T.Color();
  function island(group,tile){
    const {x,z,w,width,depth,heights,steps,seed,base,fort,at}=tile;
    const grid=new T.PlaneGeometry(width,depth,steps,steps);
    grid.rotateX(-PI/2);
    const pts=grid.attributes.position,random=rand(seed*147);
    const forest=[],ambient=new Float32Array(heights.length);
    // Estimate sky visibility from neighbouring ridges once per terrain tile.
    // The far and near meshes share this attribute, including at LOD transitions.
    const row=steps+1;
    for(let j=0;j<heights.length;j++){
      const col=j%row,line=Math.floor(j/row),h=heights[j];
      let obstruction=0;
      for(const [stride,limit,run] of [[1,steps-col,width],[-1,col,width],[row,steps-line,depth],[-row,line,depth]]){
        let slope=0;
        for(let step=1;step<=limit&&step<=8;step*=2){
          slope=max(slope,(heights[j+stride*step]-h)*steps/(step*run));
        }
        obstruction+=slope/sqrt(1+slope*slope);
      }
      ambient[j]=1-.145*obstruction;
    }
    grid.setAttribute('ambient',new T.Float32BufferAttribute(ambient,1));
    for(let j=0;j<pts.count;j++){
      const xx=pts.getX(j),zz=pts.getZ(j);
      const y=heights[j];
      pts.setY(j,y);
      const apron=fort&&abs(x+xx+815)<189&&abs(z+zz-2510)<626;
      if(!base&&!apron&&y>4&&y<139&&z<4500&&z>-1300&&noise(xx*.013,zz*.013)+random()*.33>.53){
        const tx=xx+(random()-.5)*width/steps,tz=zz+(random()-.5)*depth/steps;
        const groundY=at(x+tx,z+tz);
        if(groundY>3)forest.push([tx,groundY,tz]);
      }
    }
    grid.computeVertexNormals();
    const mesh=new T.Mesh(grid,ground);
    mesh.position.set(x,0,z);mesh.renderOrder=-3;group.add(mesh);
    const patch={mesh,grid,coarse:distantTerrain(grid,tile),radius:Math.max(width,depth)*.39};
    group.userData.patches.push(patch);
    if(forest.length){
      const trees=new T.InstancedMesh(foliage,leaves,forest.length);
      const size=fort?12:clamp(w/39,2.8,7.8);
      forest.forEach(([xx,yy,zz],i)=>{
        const r=(random()*.73+.56)*size;
        dummy.position.set(xx,yy+r*.28,zz);
        dummy.rotation.y=random()*6;
        dummy.scale.set(r,r*(.78+random()*.6),r*.86);
        dummy.updateMatrix();
        trees.setMatrixAt(i,dummy.matrix);
        tint.setHSL(.23+random()*.09,.15+random()*.16,.24+random()*.15);
        trees.setColorAt(i,tint);
      });
      trees.position.set(x,0,z);
      group.add(trees);patch.trees=trees;
    }
  }
  const terrain=[];
  function build(g){
    const group=new T.Group();
    group.userData.patches=[];
    for(const tile of g.terrain.tiles)island(group,tile);
    scene.add(group);return group;
  }
  return (g,light)=>{
    terrain[g.level]??=build(g);
    const sky=g.sky;
    terrain.forEach((land,i)=>land.visible=i===g.level);
    for(const patch of terrain[g.level].userData.patches){
      const {mesh,grid,coarse,radius,trees}=patch;
      const range=Math.hypot(mesh.position.x-g.player.x,mesh.position.z-g.player.z)-radius;
      mesh.geometry=range>(mesh.geometry===grid?1630:1400)?coarse:grid;
      if(trees)trees.visible=range<(trees.visible?1700:1450);
    }
    ocean.position.set(g.player.x,0,g.player.z);
    uniforms.snow.value=g.level===2?1:0;
    uniforms.time.value=g.time;
    uniforms.sun.value.copy(light);
    uniforms.water.value.fromArray([[.033,.126,.192],[.02,.217,.284],[.062,.088,.161]][sky]);
    uniforms.sky.value.fromArray([[.64,.53,.49],[.58,.77,.88],[.55,.442,.54]][sky]);
    uniforms.glow.value.fromArray([[1,.64,.29],[.73,.9,1],[.88,.45,.39]][sky]);
    let count=0;
    for(const e of g.ships){
      if(!e.hp||e.moored||count>=26||!e.velocity||Math.hypot(e.velocity.x,e.velocity.z)<1)continue;
      uniforms.ships.value.set([e.x,e.z,e.primary?1.46:1,e.yaw],4*count++);
    }
    uniforms.movingCount.value=count;
  };
}
export {seaAndLand};

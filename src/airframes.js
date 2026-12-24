import {sin,cos,sqrt,PI} from './math.ts';
import {rand,lerp} from './terrain.ts';
// Game-scale models. Loft wing sections from root to tip, including the
// changes of sweep along the trailing edge of the flying wing.
function buildAirframe(id,{Assembly,alloy,paintMap,black,steel,iron,glass,pale,amber,red,mint}){
  const a=new Assembly(),sides=[-1,1];
  const zero=id==='zero',bomber=id==='b2',future=id==='shade';
  const base=zero?'#304e41':bomber?'#404957':future?'#273448':'#808790';
  const edge=alloy(zero?0xc9bf8d:future?0x647993:0x566171);
  const pane=alloy(0x5c4938,.78,.12,{envMapIntensity:2.8});
  const skin=alloy(0xffffff,zero ? .25 : .43,bomber ? .69 : .49,{map:paintMap(1024,c=>{
    const rng=rand(35);
    c.fillStyle=base;c.fillRect(0,0,1024,1024);
    for(let i=0;i<56;i++){
      c.fillStyle=rng()>.5?'#ffffff09':'#00000010';
      c.fillRect(rng()*1024,rng()*1024,80+rng()*230,50+rng()*130);
    }
    const seam=(x,y,u,v)=>{
      for(let k=0;k<2;k++){
        c.strokeStyle=k?'#d9e9ff48':'#08132195';c.lineWidth=1.4;
        c.beginPath();c.moveTo(x,y+k*1.5);c.lineTo(u,v+k*1.5);c.stroke();
      }
    };
    for(let i=0;i<1024;i+=128){
      seam(i,0,i,1024);seam(0,i,1024,i);
      for(let j=0;j<1024;j+=11){
        c.fillStyle='#00000062';c.fillRect(i+4,j,2,2);c.fillRect(j,i+4,2,2);
      }
    }
    if(!zero)for(let j=0;j<9;j++){
      const x=rng()*900,y=rng()*900;
      c.strokeStyle='#111c2a88';c.lineWidth=2;c.beginPath();c.roundRect(x,y,55,70,6);c.stroke();
      for(let k=0;k<5;k++)c.fillRect(x+10,y+10+k*7,35,3);
    }
    for(let i=0;i<24000;i++){
      c.fillStyle=i%2?'#fff1':'#0002';c.fillRect(rng()*1024,rng()*1024,1.4,1.2);
    }
  })});
  const span=bomber?12:zero?6:9;
  const uv=(u,v,[x,y,z])=>[.5+.49*sin(x/span),.5+.49*sin(z/span)];
  const hull=(sections,x=0)=>a.body(skin,x,sections,uv);
  function wing(rows,underside=skin){
    // Stations are [span, leading edge, trailing edge, centre height, half thickness].
    for(const side of sides)for(let i=1;i<rows.length;i++){
      const left=rows[i-1],right=rows[i];
      const point=(u,v,face)=>{
        const [x,front,back,y,t]=left.map((value,j)=>lerp(value,right[j],u));
        return [x*side,y+face*t*sin(v*PI)**.68,lerp(back,front,v)];
      };
      for(const face of sides){
        a.surface(face===1?skin:underside,6,22,(u,v)=>point(u,v,face),uv,face*side>0);
      }
      for(const v of [.18,.92]){
        const line=u=>point(u,v,1);
        a.tube(iron,line(.015),line(.985),bomber ? .036 : .012);
      }
      a.tube(edge,point(0,1,0),point(1,1,0),bomber ? .051 : .026);
    }
  }
  function nozzle(x,z,r){
    a.body(iron,x,[[z,0,r],[z+.63,0,r*1.15],[z+1.3,0,r*1.19]]);
    for(let i=0;i<18;i++){
      const pt=(j,k,d)=>[x+cos(j*PI/9)*r*k,sin(j*PI/9)*r*k,z+d];
      a.quad(i%2?steel:iron,pt(i,1.19,.89),pt(i+.92,1.19,.89),pt(i+.8,1,-.04),pt(i+.11,1,-.04));
    }
    a.tube(black,[x,0,z],[x,0,z-.02],r,r,36);
    a.tube(amber,[x,0,z-.021],[x,0,z-.031],.74*r,.74*r,36);
  }
  function light(x,y,z){
    for(const s of sides)a.ball(s<0?red:mint,s*x,y,z,.064,.053,.12);
  }
  if(id==='f35'){
    hull([[-5.88,0,.88,.84],[-4,.09,1.47,1],[-2,.12,1.82,1.03],[.9,.15,1.72,1.09],
      [2,.17,1.33,1.06],[3.2,.18,1.03,.89],[5,.16,.81,.69],[6.08,.13,.68,.57]]);
    a.body(edge,0,[[6.08,.13,.68,.57],[7.18,.11,.47,.4],[8.35,.02,.018,.032]]);
    a.ball(black,0,.95,3.84,.73,.46,2.21);
    a.ball(pane,0,1.03,3.85,.702,.72,2.1);
    hull([[-4,.81,.19,.18],[-.4,1.02,.42,.29],[2.66,1.06,.63,.42]]);
    wing([[.87,3.62,-3.63,.18,.58],[2.05,1.57,-2.62,.08,.29],[5.35,-1.36,-3.08,.05,.04]]);
    wing([[.81,-3.38,-6.25,.04,.14],[3.59,-5.34,-7.41,-.17,.023]]);
    nozzle(0,-6.58,.81);
    for(const s of sides){
      // Side inlets and outward-canted twin stabilizers.
      hull([[-5.26,0,.26,.28],[-2,.05,.8,.85],[.98,.05,.77,.8],[2.85,.01,.48,.57]],s*1.12);
      a.ball(black,1.24*s,-.04,2.86,.4,.53,.069);
      for(const face of sides)a.surface(skin,5,9,(u,v)=>[
        s*(1.15+v*1.34+u*.59)+face*.042,.37+v*2.76,-1.68-2.79*v-u*(3.85-2.12*v)
      ],(u,v)=>[u,v],face*s>0);
      a.tube(edge,[s*1.15,.37,-1.68],[s*2.49,3.13,-4.47],.079,.038);
      a.tube(iron,[s*2.49,3.13,-4.47],[s*3.08,3.13,-6.2],.063);
      for(let i=0;i<7;i++)a.block(iron,s*.78,1.075,-.42-i*.128,.43,.07,.049);
    }
    light(5.35,.05,-2.65);
  }
  if(bomber){
    wing([[0,10.45,-9.31,.06,1.55],[5,6.74,-5.54,.08,1.05],[9,3.71,-9.5,.05,.74],
      [13.12,.59,-5.64,0,.53],[25.91,-9.24,-10.05,-.19,.022]]);
    hull([[-6.9,.55,.13,.2],[.6,.63,2.77,1.36],[5.7,.74,2.26,1.54],[7.6,.46,1.7,1.5],[10.47,.02,.018,.02]]);
    for(const s of sides){
      a.quad(glass,[s*.045,2.33,5.87],[s*1.12,2.11,5.87],[s*.93,1.79,7.53],[s*.045,2.07,7.58]);
      a.quad(glass,[s*1.18,2.09,5.87],[s*1.56,1.79,5.54],[s*1.42,1.45,7.11],[s*.98,1.78,7.49]);
      a.tube(iron,[s*.03,2.33,5.87],[s*.03,2.07,7.58],.036);
      hull([[-4,.51,1.6,.21],[-1.45,.85,2.07,.77],[1.8,1.11,1.77,.88],[3.37,.96,1.37,.59]],s*4.77);
      a.ball(black,4.78*s,1.08,3.38,1.28,.47,.12);
      for(const x of [4,5.51]){
        a.block(iron,x*s,.85,-3.15,1.48,.49,2.45);
        a.block(black,x*s,.9,-4.41,1.34,.32,.18);
        for(let j=-2;j<=2;j++)a.block(steel,x*s+j*.22,1.12,-3.43,.046,.04,1.56);
      }
    }
    light(25.9,-.19,-9.68);
  }
  if(future){
    wing([[0,12.6,-6.24,0,1.17],[2.32,5.76,-8.17,0,.87],[5.91,1.56,-4.22,.08,.43],
      [9.85,-3.1,-5.46,.29,.028]]);
    hull([[-6,.2,.05,.07],[-1,.3,1.5,1.23],[3,.4,1.59,1.12],[7.2,.2,1.06,.94],[12.56,0,.03,.05]]);
    a.ball(black,0,1.27,4.4,.89,.51,3.15);
    a.ball(pane,0,1.36,4.54,.78,.91,2.75);
    const blue=alloy(0x609db5);
    for(const s of sides){
      hull([[-6.69,0,.88,.84],[-3,.1,1.25,1.12],[1,.14,1.29,1.14],[3.5,.15,.8,.58]],1.38*s);
      nozzle(s*1.38,-7.66,.74);
      a.ball(black,s*1.99,.84,1.84,.58,.36,1.21);
      for(let i=0;i<9;i++)a.block(iron,s*1.57,1.18,-2.8+i*.19,.73,.069,.084);
      a.tube(blue,[s*5.94,.14,-4.2],[s*9.86,.3,-5.45],.087);
      a.tube(blue,[s*2.32,.01,-8.16],[s*5.94,.12,-4.2],.081);
      a.tube(steel,[s*2.32,0,5.76],[s*9.85,.3,-3.1],.067);
    }
    light(9.86,.29,-4.67);
  }
  if(zero){
    const ivory=alloy(0xc7c8b6),disc=alloy(0xa71921,.18,.55),yellow=alloy(0xf2b826);
    hull([[-4.72,.14,.046,.083],[-3.6,.11,.24,.37],[-1,.06,.56,.71],
      [1.12,.02,.68,.78],[2.42,0,.67,.72],[2.82,0,.6,.64]]);
    wing([[0,1.94,-1.15,-.36,.29],[3.84,1.49,-.68,-.05,.183],[5.48,1.04,-.41,.12,.085],
      [5.84,.72,-.21,.16,.05],[5.97,.38,.17,.18,.01]],ivory);
    wing([[.05,-2.84,-4.53,.08,.11],[1.94,-3.61,-4.32,.15,.046],[2.18,-3.93,-4.11,.16,.01]],ivory);
    a.ball(glass,0,.62,.18,.48,.58,1.55);
    for(const z of [-.92,-.52,.08,.8,1.24]){
      const r=sqrt(1-((z-.18)/1.55)**2);
      a.body(edge,0,[[z-.02,.62,.49*r,.6*r],[z+.02,.62,.49*r,.6*r]]);
    }
    a.tube(iron,[0,1.17,-.27],[0,1.66,-.32],.028);
    a.tube(iron,[0,1.66,-.32],[0,1.69,-4.12],.007);
    a.body(iron,0,[[2.47,0,.71],[3.45,0,.74],[3.76,0,.66],[3.84,0,.56]]);
    a.tube(black,[0,0,3.77],[0,0,3.82],.59,.59,42);
    a.ball(steel,0,0,4.04,.26,.26,.47);
    for(let i=0;i<14;i++){
      const x=.46*sin(i*PI/7),y=.46*cos(i*PI/7);
      a.tube(steel,[x*.5,y*.5,3.82],[x,y,3.82],.054,.092);
    }
    a.ball(skin,0,.68,-3.97,.105,1.1,.696);
    a.tube(yellow,[0,1.36,-3.46],[0,1.36,-4.49],.065);
    for(const s of sides){
      // Conform the roundels to the dihedral and curvature of the upper wing.
      for(const [mat,radius,offset] of [[ivory,.71,.006],[disc,.655,.01]]){
        a.surface(mat,48,10,(u,v)=>{
          const x=4+radius*v*cos(2*PI*u),z=.43+radius*v*sin(2*PI*u);
          const k=x<3.84?x/3.84:(x-3.84)/1.64;
          const [front,back,y,t]=x<3.84?
            [1.94-.45*k,-1.15+.47*k,-.36+.31*k,.29-.107*k]:
            [1.49-.45*k,-.68+.27*k,-.05+.17*k,.183-.098*k];
          return [s*x,y+t*sin(PI*(z-back)/(front-back))**.68+offset,z];
        });
      }
      a.ball(ivory,s*.466,.081,-1.57,.057,.374,.374);
      a.ball(disc,s*.5,.081,-1.57,.055,.338,.338);
      a.tube(yellow,[s*.61,-.29,1.87],[s*3.78,-.05,1.49],.062);
      a.tube(iron,[s*1.69,-.18,1.65],[s*1.69,-.18,2.26],.038);
    }
    light(5.96,.18,.26);
    const plane=a.finish(),blades=new Assembly();
    for(let i=0;i<3;i++){
      const theta=i*PI*2/3;
      const pt=r=>[sin(theta)*r,cos(theta)*r,0];
      blades.tube(iron,pt(.17),pt(1.38),.088,.05);
      blades.tube(yellow,pt(1.29),pt(1.36),.057);
      blades.surface(iron,5,12,(u,v)=>{
        const r=.21+v*1.21,w=(u-.48)*.23*sqrt(sin(v*PI));
        return [r*sin(theta)+w*cos(theta),r*cos(theta)-w*sin(theta),w*(1-v)];
      });
    }
    const prop=blades.finish();
    prop.name='propeller';prop.position.z=4.02;plane.add(prop);
    return plane;
  }
  return a.finish();
}
export {buildAirframe};

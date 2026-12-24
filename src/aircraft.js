import {sin,cos,atan2,hypot,abs,PI} from './math.ts';
import {gradient,glow,polygon} from './landscape.js';
// Local aircraft coordinates: span, distance aft, height above the wing.
function falcon(c,x,y,scale,bank,sweep,power,time){
  c.save();
  c.translate(x,y);c.scale(scale,scale);
  c.rotate(bank*.76);
  const wing=cos(bank*.26),rise=0;
  const dx=sweep,dy=.32;
  const P=(u,v,z=0)=>[wing*u+dx*v-.12*z,rise*u+dy*v-z];
  const poly=(pts,fill,line='#152233',lw=1.35)=>polygon(c,pts.map(p=>P(...p)),fill,line,lw);
  const metal=(a,b,...colors)=>gradient(c,...P(...a),...P(...b),...colors);
  const seam='#13233880',gold='#ffbf32',rim='#ffe4a4';
  const white='#e8eff0',mid='#8296ac',navy='#273c53';
  const shell=(pts,from,to,...colors)=>poly(pts,metal(from,to,...colors));
  function decal(str,u,v,z,size,color){
    c.save();c.transform(wing,rise,dx,dy,...P(u,v,z));
    c.font='900 '+size+'px Arial';c.fillStyle=color;c.fillText(str,0,0);c.restore();
  }
  function plume(u,v,z,r,length,colors){
    const [a,b]=P(u,v,z),[h,k]=P(u,v+length,z);
    c.save();c.translate(a,b);c.rotate(atan2(k-b,h-a));
    const L=hypot(k-b,h-a);
    const g=gradient(c,0,0,L,0,...colors);
    c.beginPath();c.moveTo(0,-r);c.lineTo(L,-r*1.7);c.lineTo(L,r*1.7);c.lineTo(0,r);c.fillStyle=g;c.fill();c.restore();
  }
  for(const s of [-1,1]){
    plume(322*s,196,1,2.1,1200,['#ffffffa0','#ddf8ff3a','#feffff00']);
    if(power>.6)plume(320*s,190,0,6,950,['#ffffff65','#ddf8ff0a','#ffffff00']);
    const W=(pts,...styles)=>poly(pts.map(([u,v,z])=>[s*u,v,z]),...styles);
    // Underwing hardpoints and swept surfaces
    for(const u of [198,265,317]){
      const v=u*.65-130;
      W([[u-6,v+125,-10],[u-5,v,-10],[u,v-44,-10],[u+6,v,-10],[u+6,v+130,-10]],'#b4c4ce');
      W([[u-10,v+80,-10],[u+15,v+115,-10],[u-10,v+114,-16]],navy);
      W([[u-5,v,-9],[u+5,v,-9],[u+5,v+9,-9],[u-5,v+9,-9]],gold,null);
    }
    W([[33,-210],[82,-107],[324,122],[324,201],[98,168],[53,249]],
      metal([s*65,-100],[s*163,220],white,'#95a6ba','#65798e','#334960'));
    W([[79,-109],[322,119],[322,144],[144,6]],'#d9e4e9',seam);
    W([[275,78],[324,121],[324,199],[275,192]],navy);
    W([[288,93],[301,104],[301,196],[288,194]],gold,seam);
    W([[103,110],[274,151],[274,192],[98,167]],'#55697e');
    W([[163,125],[161,176]],null,seam);
    W([[247,145],[245,188]],null,seam);
    W([[110,75],[235,124],[235,144],[110,114]],'#72879a',seam);
    W([[94,-55],[150,9],[141,81],[83,70]],'#a2b1c0',seam);
    W([[150,10],[246,95],[235,124],[141,81]],'#95a7b844',seam);
    W([[145,86],[246,126]],null,'#e4effaa3',2);
    W([[311,127],[326,139],[326,171],[314,168]],'#151f2d');
    const [a,b]=P(322*s,140);
    glow(c,a,b,10,'#ffffff',s===1?'#69ffdb':'#ff4638','#ffffff00');
    if(s===1)decal('07',153,85,0,54,'#2b425b');
    W([[44,105],[92,177],[196,279],[195,330],[56,282]],
      metal([78*s,177],[153*s,313],'#edf1e8','#8393a7','#3c5166'));
    W([[88,230],[194,297],[194,330],[86,289]],'#263e55');
    W([[150,236],[166,252],[166,317],[150,312]],gold,seam);
    W([[183,268],[194,279],[194,328],[183,324]],'#172940');
  }
  // Air intakes and engine covers
  for(const s of [-1,1]){
    shell([[s*15,-222,12],[s*85,-87,6],[s*91,119,14],[s*80,269,5],[s*10,289,4]],
      [s*7,110],[s*91,110],'#192838','#628099','#b5c8d7','#465b70','#243448');
    poly([[s*85,-83,6],[s*97,-65,-26],[s*92,133,-20],[s*82,219,4]],'#1c2a38');
    poly([[s*75,-57,10],[s*85,-85,7],[s*89,54,10],[s*78,145,18]],'#41556b');
    for(let i=0;i<8;i++){
      const v=-20+7*i;
      poly([[s*58,v,21],[s*80,v+8,13],[s*80,v+11,13],[s*58,v+4,21]],'#192c3d',null);
    }
    for(const v of [66,121,194,212,252]){
      poly([[s*12,v,14],[s*52,v+10,28],[s*85,v+4,10]],null,seam);
    }
  }
  // Faceted fuselage and reflective canopy
  shell([[0,-468,5],[-31,-311,16],[-45,-176,23],[-47,30,25],[-32,135,25],[0,293,12],[32,135,25],[47,30,25],[45,-176,23],[31,-311,16]],
    [-44,0],[45,0],'#374c61','#889eb0','#f5f3e6','#b2c1cd','#4a5d73');
  poly([[0,-468,5],[-24,-350,14],[0,-338,29],[24,-350,14]],'#25384b');
  poly([[0,-466,5],[0,-502,6]],null,white,2);
  poly([[-32,-302,16],[0,-314,30],[32,-302,16]],null,seam);
  poly([[0,-306,26],[-28,-241,37],[-32,-142,40],[-21,-90,37],[0,-64,33],[27,-109,35],[31,-197,35],[21,-260,32]],'#24384a');
  shell([[0,-296,28],[-19,-236,56],[-25,-167,63],[-17,-118,55],[0,-87,37],[23,-133,47],[25,-212,42],[14,-261,35]],
    [0,-225,72],[0,-201,22],'#fff1c4','#66b7df','#143951','#08192d','#6998b8');
  poly([[-16,-228,57],[-1,-264,56],[13,-240,56],[19,-199,53],[0,-222,64]],'#ffe1a495',null);
  poly([[-24,-204,60],[0,-218,68],[26,-196,42]],null,'#132333',4);
  poly([[-24,-154,62],[0,-160,69],[24,-147,46]],null,'#233849',4);
  poly([[0,-82,35],[19,-38,37],[19,114,30],[0,205,28],[-20,110,30],[-19,-37,37]],'#a5b7c5',seam);
  for(let i=0;i<6;i++)poly([[-12,12+i*7,37],[12,12+i*7,37]],null,navy,3);
  poly([[-11,128,32],[0,109,36],[11,128,32],[0,173,32]],navy);
  for(const s of [-1,1]){
    const u=s*47;
    shell([[u-34,245,10],[u,236,31],[u+34,245,10],[u+32,317,2],[u-32,317,2]],
      [u-33,290],[u+33,290],'#0d1724','#627482','#192633','#536173','#101d2a');
    for(let i=-3;i<=3;i++)poly([[u+i*9,268,17-abs(i)*4],[u+i*9,314,9-abs(i)*2]],null,'#0a1726',2);
    const [a,b]=P(u,316,0);
    c.fillStyle='#101824';c.beginPath();c.ellipse(a,b,29,21,0,0,PI*2);c.fill();
    c.save();c.globalCompositeOperation='lighter';
    plume(u,322,0,12+power*4,120+power*260+sin(time*52)*12,['#fffbd9','#ff942bb5','#438aff00']);
    glow(c,a,b,37+power*16,'#fff','#ffce6f','#ff611e88','#ff740000');
    c.restore();
    const fin=[[s*50,60,22],[s*100,171,146],[s*108,251,146],[s*72,255,20]];
    shell(fin,[s*60,230,10],[s*103,180,149],'#1b2c43','#35516a','#101d30');
    poly([[s*98,166,141],[s*100,171,146],[s*108,251,146],[s*104,252,131]],gold,null);
    poly([[s*60,83,47],[s*84,250,69],[s*83,250,60],[s*58,80,42]],'#e3edf3',null);
    poly([[s*62,112,46],[s*88,254,60],[s*73,254,25]],'#152131',seam);
    c.save();c.translate(...P(s*91,212,96));c.rotate(-.23);
    c.fillStyle=white;c.font='italic 900 30px Arial';c.fillText('07',-18,2);c.restore();
    poly([fin[0],fin[1]],null,rim,2);
  }
  c.restore();
}
export {falcon};

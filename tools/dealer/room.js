import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

export function paint(w,h,draw) {
  const c=document.createElement('canvas');
  c.width=w;c.height=h;
  const g=c.getContext('2d');
  draw(g,w,h);
  const t=new T.CanvasTexture(c);
  t.colorSpace=T.SRGBColorSpace;
  t.anisotropy=4;
  return t;
}

function gradient(g,x,y,w,h,colors) {
  const f=g.createLinearGradient(x,y,w,h);
  colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
  return f;
}
function glow(g,x,y,r,center,edge) {
  const f=g.createRadialGradient(x,y,0,x,y,r);
  f.addColorStop(0,center);f.addColorStop(1,edge);
  g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);
}
function random(seed) {
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}
const TAU=Math.PI*2;
function windows(g,w,h) {
  const rand=random(72);
  g.fillStyle=gradient(g,0,0,0,h,['#080d20','#16294b','#505381','#ac7995','#423653']);
  g.fillRect(0,0,w,h);
  for(let i=0;i<1450;i++){
    const x=rand()*w,y=rand()*h;
    g.fillStyle='rgba(228,237,255,'+rand()+')';
    g.beginPath();g.arc(x,y,rand()**5*2+.45,0,TAU);g.fill();
  }
  const x=w*.357,y=h*.428;
  glow(g,x,y,220,'#a1d9ffab','#9aafff00');
  g.fillStyle='#ffefd6';g.beginPath();g.arc(x,y,46,0,TAU);g.fill();
  for(let i=0;i<5;i++){
    g.fillStyle=['#534968','#393a5b','#292844','#171e38','#0f1729'][i];
    g.beginPath();g.moveTo(0,h);
    for(let j=0;j<w;j+=10)g.lineTo(j,h*.59+i*51+38*Math.cos(j*.015+i)+46*Math.sin(j*.004+i*6)+rand()*13);
    g.lineTo(w,h);g.fill();
  }
  for(let i=0;i<205;i++){
    const x=rand()*w,y=h*(.68+rand()*.21),r=9+rand()*22;
    g.fillStyle=rand()>.5?'#161c30':'#10182b';
    g.fillRect(x-r,y,r*2,h-y);
    g.beginPath();g.moveTo(x-r-4,y);g.lineTo(x,y-r*(1+4*rand()));g.lineTo(x+r+4,y);g.fill();
    for(let j=0;j<14;j++){
      const u=x-r+5+7*(j%3),v=y+6+13*Math.floor(j/3);
      if(rand()<.55||u>x+r-3)continue;
      g.fillStyle='#ffce80';g.fillRect(u,v,2,5);
      glow(g,u,v,10,'#ffc07566','#ffcd6800');
    }
  }
}
function wall(g,w,h) {
  g.fillStyle=gradient(g,0,0,0,h,['#10131c','#1c1825','#0d141b']);
  g.fillRect(0,0,w,h);
  for(let i=0;i<7;i++){
    const x=(i+.5)*w/7;
    const r=168;
    g.save();g.translate(x,0);
    function arch(R,top) {
      g.beginPath();g.moveTo(-R,798);
      g.lineTo(-R,top+R*1.5);g.quadraticCurveTo(-R,top+R*.55,0,top);
      g.quadraticCurveTo(R,top+R*.55,R,top+R*1.5);g.lineTo(R,798);g.closePath();
    }
    for(const [d,c,b] of [[15,'#413038',19],[12,'#946541',4],[3,'#201e2a',18],[0,'#a87a51',4]]){
      arch(r+d,106-d);g.strokeStyle=c;g.lineWidth=b;g.stroke();
    }
    arch(r-2,108);g.clip();g.clearRect(-r,0,r*2,h);
    g.strokeStyle='#141927';g.lineWidth=8;
    for(const s of [-1,1]){
      g.beginPath();g.moveTo(s*r/3,h);g.lineTo(s*r/3,383);
      g.quadraticCurveTo(s*r/3,318,s*r,261);g.stroke();
      g.beginPath();g.moveTo(0,106);g.bezierCurveTo(0,224,s*148,248,s*r/3,383);g.stroke();
    }
    for(const y of [399,635])g.fillStyle='#161a28',g.fillRect(-r,y,r*2,9);
    g.beginPath();g.arc(0,295,58,0,TAU);g.stroke();
    g.restore();
  }
  g.fillStyle='#39232a';g.fillRect(0,800,w,200);
  g.fillStyle='#a9774a';g.fillRect(0,804,w,5);
}
function felt(g,w,h) {
  const rng=random(44);
  g.fillStyle='#062627';g.fillRect(0,0,w,h);
  glow(g,w/2,h*.46,990,'#176154','#062424');
  for(let i=0;i<170000;i++){
    g.fillStyle=i%2?'#9cfed812':'#02191424';g.fillRect(rng()*w,rng()*h,2,1);
  }
  g.translate(w/2,h/2);
  for(const [r,a] of [[.961,3],[.952,1],[.81,2],[.8,1]]){
    g.strokeStyle='#d5bc79ad';g.lineWidth=a;
    g.beginPath();g.ellipse(0,0,r*w/2,r*h/2,0,0,TAU);g.stroke();
  }
  g.fillStyle='#dcc485ac';g.textAlign='center';g.textBaseline='middle';
  for(const s of [-1,1]){
    g.save();g.translate(s*558,0);g.rotate(s*.055);
    g.font='38px Georgia';g.fillText('♠',0,0);
    for(let j=0;j<3;j++){
      g.strokeStyle='#ddbd795e';g.lineWidth=2;g.beginPath();
      g.ellipse(0,0,44+j*11,46+j*11,0,0,TAU);g.stroke();
    }
    for(const y of [-1,1]){
      g.save();g.scale(y,y);
      g.beginPath();g.moveTo(0,75);g.lineTo(0,175);g.stroke();
      for(let j=0;j<6;j++){
        g.beginPath();g.ellipse(10,82+j*14,4,12,.85,0,TAU);g.fill();
        g.beginPath();g.ellipse(-10,82+j*14,4,12,-.85,0,TAU);g.fill();
      }
      g.restore();
    }
    g.restore();
  }
  g.font='32px Georgia';g.fillStyle='#e2d29a88';
  g.fillText('M A L F O I D',0,422);
}
export function room(scene) {
  const basic=(color,options)=>new T.MeshBasicMaterial({color,...options});
  const geo=new Map();
  function add(shape,mat,x,y,z) {
    const m=new T.Mesh(shape,mat);m.position.set(x,y,z);scene.add(m);return m;
  }
  function batch(shape,mat,x,y,z) {
    const m=new T.Mesh(shape,mat);m.position.set(x,y,z);
    if(!geo.has(mat))geo.set(mat,[]);
    geo.get(mat).push(m);return m;
  }
  const plane=(w,h)=>new T.PlaneGeometry(w,h);
  const flat=(map,w,h,x,y,z,transparent=true)=>add(plane(w,h),basic(0xffffff,{map,transparent}),x,y,z);
  const box=(w,h,d)=>new T.BoxGeometry(w,h,d);
  const cyl=(r,h,top=r,n=32)=>new T.CylinderGeometry(top,r,h,n);
  const brass=basic('#966c42'),dark=basic('#1c1821'),wood=basic('#36212a');
  const walnut=paint(384,192,(g,w,h)=>{
    const rand=random(847);
    g.fillStyle=gradient(g,0,0,w,h,['#311f29','#653937','#231820']);g.fillRect(0,0,w,h);
    for(let i=0;i<500;i++){
      const y=rand()*h;
      g.strokeStyle=i%2?'#37162524':'#d7835530';g.beginPath();g.moveTo(0,y);
      g.bezierCurveTo(170,y+rand()*12,215,y-8,w,y+rand()*3);g.stroke();
    }
    glow(g,w/2,h/2,115,'#ffb354ad','#76482d00');
  });
  const walnutMat=basic('white',{map:walnut});
  flat(paint(3072,1024,windows),10.2,3.4,0,.93,-3.15,false);
  flat(paint(2800,1000,wall),6.55,2.34,0,.835,-1.49);
  const velvet=paint(512,512,(g,w,h)=>{
    for(let x=0;x<w;x++){
      const a=2*Math.PI*x/w;
      const t=.52+.36*Math.cos(8*a)+.11*Math.sin(16*a)+.08*Math.sin(3*a);
      g.fillStyle='rgb('+(15+21*t)+','+(16+55*t)+','+(27+46*t)+')';
      g.fillRect(x,0,1,h);
    }
  });
  const lampGlow=paint(256,256,g=>glow(g,128,128,128,'#ffb74aac','#ff922000'));
  const shade=basic('#ffdf97'),hot=basic('#fff7bf');
  for(const s of [-1,1]){
    for(let j=0;j<3;j++){
      const x=s*(.47+.935*j);
      batch(box(.092,2.2,.09),wood,x,.95,-1.41);
      for(const d of [-.038,.038])batch(box(.008,2.2,.098),brass,x+d,.95,-1.40);
      for(const y of [.5,1.58])batch(box(.123,.038,.12),brass,x,y,-1.387);
      for(let k=0;k<3;k++){
        const xx=x+.058*(k-1),y=1.09+(k===1?.064:0);
        batch(cyl(.01,.19),brass,xx,y-.145,-1.24);
        batch(cyl(.016,.11),shade,xx,y,-1.24);
        batch(new T.SphereGeometry(.014,10,8),hot,xx,y+.075,-1.24).scale.y=1.9;
      }
      flat(lampGlow,.57,.57,x,1.15,-1.18).material.blending=T.AdditiveBlending;
    }
    const curtain=flat(velvet,.54,2.08,s*1.31,1.06,-.83,false);
    curtain.rotation.z=s*.103;
    for(const y of [.94,.96,1])batch(box(.556,.012,.05),brass,1.32*s,y,-.79);
    const x=.76*s;
    // Brass lamps on the two side cabinets
    batch(box(.63,.91,.39),dark,x,.46,-.35);
    batch(box(.65,.025,.41),walnutMat,x,.935,-.35);
    batch(box(.65,.005,.01),brass,x,.94,-.149);
    for(let k=0;k<3;k++){
      const xx=x+s*.178, y=.975+k*.042;
      const cover=basic(['#2c2533','#3d232c','#162f2b'][k]);
      const book=batch(box(.186,.042,.145),cover,xx,y,-.29);
      book.rotation.y=s*(k-1)*.14;
      const pages=batch(box(.17,.026,.148),basic('#b19473'),xx,y,-.29);
      pages.rotation.y=book.rotation.y;
    }
    for(const [y,r,h,top] of [[.963,.097,.025,.08],[.985,.062,.025,.026],[1.09,.013,.21,.013],[1.19,.027,.02,.018],[1.202,.115,.008,.115],[1.36,.073,.008,.073],[1.372,.016,.018,.009]]){
      batch(cyl(r,h,top),brass,x,y,-.324);
    }
    const silk=paint(512,128,(g,w,h)=>{
      g.fillStyle=gradient(g,0,0,0,h,['#db9245','#ffecaa','#ffdb84','#c88139']);g.fillRect(0,0,w,h);
      g.fillStyle='#873f153b';for(let i=0;i<w;i+=12)g.fillRect(i,0,2,h);
    });
    batch(cyl(.115,.155,.073,42),basic('white',{map:silk}),x,1.281,-.324);
    flat(lampGlow,.76,.76,x,1.28,-.18).material.blending=T.AdditiveBlending;
  }
  const z=.747;
  const top=add(new T.CircleGeometry(1,128),basic('white',{map:paint(2048,1152,felt)}),0,1,z);
  top.rotation.x=-Math.PI/2;top.scale.set(1.21,.632,1);
  const railTex=paint(256,128,(g,w,h)=>{
    g.fillStyle=gradient(g,0,0,0,h,['#100d17','#291a21','#593942','#402831','#231923','#100d17','#19121a','#291a21','#100d17']);g.fillRect(0,0,w,h);
    g.fillStyle='#e5c0718a';for(let x=0;x<w;x+=12)g.fillRect(x,55,7,1);
  });
  for(const [r,t,y,mat] of [[1,.007,1,brass],[1.095,.087,.988,basic('white',{map:railTex})],[1.18,.009,.978,brass]]){
    const m=add(new T.TorusGeometry(r,t,24,128),mat,0,y,z);m.rotation.x=-Math.PI/2;m.scale.set(1.21,.632,1);
  }
  batch(cyl(1.42,.16,1.42,100),wood,0,.897,z).scale.z=.52;
  const shadow=paint(128,128,g=>glow(g,64,64,64,'#001614cc','#00161400'));
  const chipWhite=basic('#fff0c8');
  function chips(x,z,count,c){
    const edge=basic(c);
    flat(shadow,.202,.17,x,1.002,z).rotation.x=-Math.PI/2;
    for(let i=0;i<count;i++){
      const y=1.008+i*.011;
      batch(cyl(.046,.0112),dark,x,y-.0006,z);
      batch(cyl(.0463,.0095),edge,x,y,z);
      for(let j=0;j<6;j++){
        const a=j*TAU/6+Math.sin(i*5)*.045;
        batch(box(.014,.0095,.009),chipWhite,x+.042*Math.sin(a),y,z+.042*Math.cos(a)).rotation.y=a;
      }
    }
    const y=1.003+count*.011;
    batch(cyl(.034,.002),chipWhite,x,y,z);
    batch(cyl(.0315,.003),edge,x,y,z);
    batch(cyl(.008,.004,.008,4),chipWhite,x,y,z);
  }
  for(const s of [-1,1]){
    chips(.665*s,.61,6,'#ac4451');chips(.77*s,.63,9,'#292438');chips(.71*s,.72,4,'#236c65');
    chips(.525*s,1.064,4,'#b77334');chips(.45*s,1.127,6,'#883952');
  }
  for(const [mat,list] of geo){
    const shapes=list.map(m=>{m.updateMatrix();return m.geometry.applyMatrix4(m.matrix)});
    const merged=mergeGeometries(shapes);
    add(merged,mat,0,0,0);
    shapes.forEach(g=>g.dispose());
  }
}

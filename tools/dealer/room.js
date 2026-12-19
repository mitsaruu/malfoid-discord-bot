import {decorate} from './hall.js'
import {Z,R} from './online.mjs'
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
function felt(g,w,h,game) {
  const rng=random(44);
  g.fillStyle='#062627';g.fillRect(0,0,w,h);
  glow(g,w/2,h*.46,1190,'#165644','#021319');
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
  g.fillText('M A L F O I D',0,231);
  g.strokeStyle='#cfb37399';g.lineWidth=3;g.beginPath();g.ellipse(0,-150,196,74,0,0,TAU);g.stroke();
  g.font="22px Georgia";g.fillText("✦    T H E    G R A N D    H A L L    ✦",0,-261);
  g.strokeStyle='#edcf8770';g.lineWidth=2;
  if(game==='blackjack'){
    g.font='small-caps 42px Georgia';g.fillStyle='#edcf8799';g.fillText('B L A C K J A C K',0,40)
    g.font='25px Georgia';g.fillText('3   •   2',0,100)
  }else for(let i=-2;i<=2;i++){g.beginPath();g.roundRect(i*154-66,-14,132,180,12);g.stroke()}
  for(const s of [-1,1]){
    g.save();g.translate(s*740,0);g.rotate(s*Math.PI/2);
    for(let i=-2;i<=2;i++){g.beginPath();g.moveTo(i*35,-12);g.lineTo(i*35+9,0);g.lineTo(i*35,12);g.lineTo(i*35-9,0);g.closePath();g.stroke()}
    g.restore()
  }
}
export function room(scene,game) {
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
  const brass=new T.MeshPhongMaterial({color:'#ce9954',specular:'#ffe0ac',shininess:32}),dark=basic('#1c1821'),wood=basic('#36212a');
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
  decorate({paint,gradient,glow,random,add,batch,box,cyl,flat,basic,brass,wood,dark,walnutMat,scene})
  const z=Z;
  const top=add(new T.CircleGeometry(1,128),basic('white',{map:paint(2048,2048,(...args)=>felt(...args,game))}),0,1,z);
  top.rotation.x=-Math.PI/2;top.scale.set(R,R,1);
  const railTex=paint(256,128,(g,w,h)=>{
    g.fillStyle=gradient(g,0,0,0,h,['#100d17','#291a21','#593942','#402831','#231923','#100d17','#19121a','#291a21','#100d17']);g.fillRect(0,0,w,h);
    g.fillStyle='#e5c0718a';for(let x=0;x<w;x+=12)g.fillRect(x,55,7,1);
  });
  for(const [r,t,y,mat] of [[1,.007,1,brass],[1.095,.087,.988,basic('white',{map:railTex})],[1.18,.009,.978,brass]]){
    const m=add(new T.TorusGeometry(r,t,24,128),mat,0,y,z);m.rotation.x=-Math.PI/2;m.scale.set(R,R,1);
  }
  batch(cyl(1.25,.16,1.25,100),walnutMat,0,.897,z);

  for(const [r,h,y,t,m] of [[1.21,.025,.813,1.21,brass],[.52,.766,.421,.38,walnutMat],[.675,.055,.048,.604,wood],[.637,.014,.078,.637,brass],[.437,.02,.69,.437,brass]]){
    batch(cyl(r,h,t,64),m,0,y,Z)
  }
  for(const [mat,list] of geo){
    const shapes=list.map(m=>{m.updateMatrix();if(!m.geometry.index)m.geometry.setIndex(Array.from({length:m.geometry.attributes.position.count},(_,i)=>i));return m.geometry.applyMatrix4(m.matrix)});
    const merged=mergeGeometries(shapes);
    add(merged,mat,0,0,0);
    shapes.forEach(g=>g.dispose());
  }
}

export function makeChairs(scene){
 const group=new T.Group();scene.add(group)
 const cushion=paint(480,600,(g,w,h)=>{
   g.fillStyle=gradient(g,0,0,w,0,['#061814','#1a5443','#276254','#164c42','#061916']);g.fillRect(0,0,w,h)
   for(let j=0;j<12;j++)for(let k=-1;k<=5;k++){
     const x=k*96+(j%2)*48,y=j*54
     glow(g,x,y,48,'#010409d9','#00101000')
     for(let s of [-1,1]){g.beginPath();g.moveTo(x,y);g.lineTo(x+s*48,y+54);g.lineWidth=2;g.strokeStyle='#0006';g.stroke()}
     g.fillStyle='#be975c';g.beginPath();g.arc(x,y,4,0,TAU);g.fill()
   }
   for(let i=8;i<475;i+=18){g.fillStyle='#ffc181';g.fillRect(i,13,6,6)}
 })
 const frame=new T.MeshPhongMaterial({color:'#50291f',shininess:30,specular:'#987550'})
 const gold=new T.MeshPhongMaterial({color:'#cd9f60',shininess:22,specular:'#ffdc76'})
 const leather=new T.MeshPhongMaterial({color:'#183731',specular:'#57624f',shininess:12})
 const panel=new T.MeshPhongMaterial({map:cushion,side:T.DoubleSide,specular:'#767460',shininess:14})
 const template=new T.Group()
 function part(shape,mat,x,y,z){const obj=new T.Mesh(shape,mat);obj.position.set(x,y,z);template.add(obj);return obj}
 function back(width,height,z,m,depth){
   const b=new T.PlaneGeometry(width,height,22,16),v=b.attributes.position
   for(let k=0;k<v.count;k++){
     const x=v.getX(k),y=v.getY(k),u=x/width*2,f=y/height+.5
     v.setXYZ(k,x*(.92+.08*f),y+.078*(1-u*u)*f*f,z-.062*u*u+.035*f-depth*Math.sin(f*Math.PI)*(1-u*u))
   }
   b.computeVertexNormals();part(b,m,0,1.055,0)
 }
 back(.534,.713,.245,frame,0);
 const carving=paint(320,400,(g,w,h)=>{
   g.fillStyle=gradient(g,0,0,w,h,['#311920','#68402d','#452322','#291617']);g.fillRect(0,0,w,h)
   for(let i=0;i<330;i++){g.fillStyle=i%2?'#0001':'#fb82';g.fillRect(i,0,.65,h)}
   g.strokeStyle='#bc8b52';g.lineWidth=3
   g.strokeRect(12,9,296,380);g.strokeRect(20,19,280,360)
   g.fillStyle='#cca66c';g.textAlign='center';g.font='86px Georgia';g.fillText('♠',160,215)
   for(let r of [67,74]){g.beginPath();g.arc(160,183,r,0,TAU);g.stroke()}
   g.font='20px Georgia';g.fillText('M A L F O I D',160,303)
 })
 const rear=new T.MeshBasicMaterial({map:carving,side:T.DoubleSide})
 back(.516,.696,.255,rear,0)
 back(.526,.698,.233,gold,0);back(.51,.68,.225,frame,0);back(.48,.65,.215,panel,.032)
 const pad=part(new T.CylinderGeometry(.259,.249,.103,40),leather,0,.717,0);pad.scale.z=.93
 part(new T.CylinderGeometry(.25,.234,.056,32),frame,0,.644,0)
 for(const s of [-1,1]){
   for(const z of [-.143,.166]){
     const leg=part(new T.CylinderGeometry(.029,.016,.64,10),frame,.164*s,.324,z)
     leg.rotation.z=s*.054
     part(new T.CylinderGeometry(.019,.02,.061,10),gold,.179*s,.033,z)
   }
   part(new T.CylinderGeometry(.021,.027,.69,12),frame,.244*s,1.038,.171).rotation.z=-.046*s
   part(new T.SphereGeometry(.027,14,9),gold,.26*s,1.389,.171)
   part(new T.CylinderGeometry(.019,.017,.19,10),frame,.221*s,.795,-.105)
   part(new T.BoxGeometry(.061,.053,.37),leather,.224*s,.902,.012)
 }
 const shade=paint(128,128,(g)=>glow(g,64,64,63,'#000000d9','#00000000'))
 part(new T.PlaneGeometry(.99,.97),new T.MeshBasicMaterial({map:shade,transparent:true,depthWrite:false}),0,.003,0).rotation.x=-Math.PI/2
 for(const m of [frame,leather,gold]){
   const pieces=template.children.filter(o=>o.material===m)
   if(pieces.length<2)continue
   const shapes=pieces.map(o=>{o.updateMatrix();template.remove(o);return o.geometry.applyMatrix4(o.matrix)})
   part(mergeGeometries(shapes),m,0,0,0)
   shapes.forEach(o=>o.dispose())
 }
 for(let i=0;i<10;i++)group.add(template.clone())
 return (loc,eye)=>group.children.forEach((chair,i)=>{
   const p=loc[i];chair.visible=!!p&&i!==eye
   if(!p)return
   chair.rotation.y=p.yaw
   chair.position.set(p.labelX,0,p.labelZ)
 })
}

import * as T from 'three'
import {Z} from './online.mjs'
const tau=2*Math.PI
export function decorate(api){
 const {paint,gradient,glow,random,add,batch,box,cyl,flat,basic,brass,wood,dark,walnutMat}=api
 const rand=random(9927)
 const warm=basic('#ffda94'),lit=basic('#fff4d2'),bronze=basic('#795538')
 const halo=paint(128,128,(g)=>glow(g,64,64,64,'#ffb657a0','#f4821100'))
 const flare=(x,y,z,r)=>{
  const sprite=new T.Sprite(new T.SpriteMaterial({map:halo,blending:T.AdditiveBlending,depthWrite:false}))
  sprite.scale.setScalar(r);sprite.position.set(x,y,z);api.scene.add(sprite)
 }
 const scenic=paint(3584,1536,(g,w,h)=>{
   g.fillStyle=gradient(g,0,0,0,h,['#060d29','#192e63','#546aa7','#d48984','#33395d','#081328']);g.fillRect(0,0,w,h)
   for(let j=0;j<1750;j++){
     let x=rand()*w,y=rand()*800,r=.4+rand()**7*2
     g.fillStyle='rgba(235,245,255,'+(.35+rand()*.65)+')';g.fillRect(x,y,r,r)
     if(r>2.2)glow(g,x,y,10,'#c6daff77','#adc6ff00')
   }
   const mx=1210,my=606
   glow(g,mx,my,460,'#c3dcffab','#9abffe00');glow(g,mx,my,165,'#d7efff','#acccff00')
   g.save();g.beginPath();g.arc(mx,my,76,0,tau);g.fillStyle='#fffae5';g.fill();g.clip()
   for(let i=0;i<60;i++){g.fillStyle='#c2b9b029';g.beginPath();g.arc(mx+rand()*152-76,my+rand()*152-76,rand()*13,0,tau);g.fill()}g.restore()
   for(let j=0;j<90;j++){const x=rand()*w,y=300+rand()*570;g.save();g.translate(x,y);g.scale(12,1);glow(g,0,0,rand()*35,'#c0c5ef28','#acc6fd00');g.restore()}
   for(let k=0;k<4;k++){
     g.beginPath();g.moveTo(0,h);let v=0
     for(let x=0;x<w;x+=4){
       v=.96*v+rand()*17-8
       g.lineTo(x,780+k*80+62*Math.sin(x*.007+k*4)+48*Math.cos(x*.015+k)+v)
     }
     g.lineTo(w,h);g.fillStyle=['#505381','#353e6a','#253256','#1c2542'][k];g.fill()
   }
   function tower(x,y,r,spire,c){
     g.fillStyle=c;g.fillRect(x-r,y,r*2,h-y)
     g.fillStyle='#080e292d';g.fillRect(x,y,r,h-y)
     g.fillStyle=c;g.beginPath();g.moveTo(x-r*1.22,y);g.lineTo(x,y-spire);g.lineTo(x+r*1.22,y);g.fill()
     g.fillRect(x-1,y-spire-21,2,22);g.fillRect(x-r-3,y+6,2*r+6,4)
     if(spire>95){g.fillStyle='#111932';g.fillRect(x-2,y-spire-32,3,36);g.fillRect(x,y-spire-29,23,7)}
     for(let a=0;a<8;a++)for(let u=-r+6;u<r-4;u+=14){
       if(rand()>.46)continue
       const b=y+16+a*22
       g.fillStyle=rand()>.42?'#ffc478':'#ffeba0';g.fillRect(x+u,b,4,9)
       glow(g,x+u,b,13,'#ffb84066','#ffa33400')
     }
   }
   for(let i=0;i<200;i++)tower(rand()*w,904+rand()*212,7+rand()*14,14+rand()*46,'#242947')
   for(const [x,y,r,s] of [[2170,862,63,105],[2360,747,54,211],[2285,839,41,98],[2440,861,38,132],[2235,776,24,90],[2517,900,56,120],[620,860,60,130],[754,818,40,208],[824,920,52,94],[1690,878,40,108],[2830,765,48,154]])tower(x,y,r,s,'#141f3d')
   for(let i=0;i<172;i++)tower(rand()*w,1010+rand()*205,14+rand()*29,20+rand()*60,'#0e192e')
   g.fillStyle=gradient(g,0,1190,0,h,['#434e7c','#0a1a34']);g.fillRect(0,1190,w,400)
   for(let i=0;i<2200;i++){g.fillStyle=rand()>.65?'#fba86169':'#b4d7fb40';g.fillRect(rand()*w,1190+rand()*335,1+rand()*18,1+rand()*2)}
   for(let i=0;i<135;i++){
     let x=rand()*w,y=1470+rand()*250,r=80+rand()*240
     g.fillStyle='#09162b';g.fillRect(x-3,y-r,6,r)
     for(let j=0;j<15;j++){let p=y-r+j*r/17,l=5+j*3;g.beginPath();g.moveTo(x-l,p+30);g.lineTo(x,p-22);g.lineTo(x+l,p+35);g.lineTo(x,p+24);g.fill()}
   }
 })
 const d=4.35,H=3.92,W=d*2,wallZ=Z-d
 flat(scenic,13,5.57,0,1.77,wallZ-1.42,false)
 // Stained lancets with a second layer of brass mullions.
 const windowFrame=paint(3072,1408,(g,w,h)=>{
   g.fillStyle=gradient(g,0,0,0,h,['#0d101c','#2d2527','#42292a','#120f15']);g.fillRect(0,0,w,h)
   for(let j=-2;j<=2;j++){
    g.save();g.translate(w/2+j*526,0)
    function arch(r,t){
     g.beginPath();g.moveTo(-r,1178);g.lineTo(-r,t+325);g.quadraticCurveTo(-r,t+108,0,t);g.quadraticCurveTo(r,t+108,r,t+325);g.lineTo(r,1178);g.closePath()
    }
    for(const [r,t,c,b] of [[250,80,'#8e613b',6],[235,102,'#604335',15],[225,115,'#d7a564',3],[211,140,'#0e131f',23]]){
     arch(r,t);g.strokeStyle=c;g.lineWidth=b;g.stroke()
    }
    arch(207,144);g.clip();g.clearRect(-211,0,422,h)
    g.lineWidth=7;g.strokeStyle='#131929'
    for(const s of [-1,1]){
     g.beginPath();g.moveTo(s*74,1180);g.lineTo(s*74,481);g.bezierCurveTo(s*74,348,s*206,346,s*209,370);g.stroke()
     g.beginPath();g.moveTo(0,145);g.bezierCurveTo(s*4,247,s*174,295,s*74,481);g.stroke()
    }
    g.beginPath();g.arc(0,362,69,0,tau);g.stroke()
    for(const b of [501,967]){g.fillStyle='#131728';g.fillRect(-211,b,422,10)}
    g.restore()
   }
 })
 const frame=flat(windowFrame,W,H,0,H/2,wallZ,false);frame.material.alphaTest=.5
 const wall=(door)=>paint(3072,1408,(g,w,h)=>{
   g.fillStyle=gradient(g,0,0,0,h,['#0d0e16','#382125','#1f151b','#0e0d11']);g.fillRect(0,0,w,h)
   function panel(x,y,u,v){
     g.fillStyle=gradient(g,x,y,x+u,y,['#160f13','#422626','#25191b','#392020','#160f14']);g.fillRect(x,y,u,v)
     for(const [b,c] of [[2,'#785133'],[8,'#201418'],[18,'#8c5c37'],[23,'#0b0b10']]){g.strokeStyle=c;g.lineWidth=3;g.strokeRect(x+b,y+b,u-2*b,v-2*b)}
   }
   const colors=['#48242a','#542733','#342332','#1a3736','#262b3c','#47362d','#58332a']
   for(let i=0;i<8;i++){
     let x=384*i
     panel(x,1098,384,305)
     panel(x,98,384,965)
     if(door&&i>=2&&i<=5)continue
     for(let row=0;row<6;row++){
       const y=131+row*150
       g.fillStyle='#0c0b10';g.fillRect(x+27,y,330,147)
       for(let p=30;p<326;){
         const bw=14+rand()*22,bh=85+rand()*52,top=y+143-bh
         g.fillStyle=colors[Math.floor(rand()*7)];g.fillRect(x+p,top,bw-2,bh)
         g.fillStyle='#ffdaa61c';g.fillRect(x+p+2,top+2,3,bh-4)
         g.fillStyle=rand()>.4?'#af8142':'#97784b99'
         for(let q of [6,12,35,bh-11,bh-17])g.fillRect(x+p+3,top+q,bw-8,2)
         g.fillRect(x+p+bw*.35,top+40,bw*.28,12)
         p+=bw
       }
       g.fillStyle=gradient(g,0,y,0,y+147,['#000b','#0000','#0003']);g.fillRect(x+26,y,332,147)
       g.fillStyle='#7c5035';g.fillRect(x+22,y+144,340,3)
     }
   }
   if(door){
     for(let i of [2,5]){let x=384*i;g.fillStyle=gradient(g,x,0,x+384,0,['#042122','#18473e','#082828']);g.fillRect(x+32,135,320,897)
       g.strokeStyle='#cb9d58';g.strokeRect(x+45,150,294,862);g.textAlign='center';g.fillStyle='#e2b875';g.font='162px Georgia';g.fillText(i===2?'♠':'♣',x+192,657)
       for(let r of [109,117,131]){g.beginPath();g.arc(x+192,600,r,0,tau);g.stroke()}
       g.font='24px Georgia';g.fillText('M A L F O I D',x+192,827)}
     g.fillStyle='#0c0b10';g.fillRect(1140,356,792,1052)
     for(let x of [1156,1542]){
       panel(x,374,374,1016);panel(x+39,415,296,605);panel(x+39,1035,296,312)
       g.save();g.translate(x+187,720);g.scale(1,2.1);g.rotate(.7854);g.strokeStyle='#b28348';g.strokeRect(-83,-83,166,166);g.restore()
     }
     g.fillStyle='#d5b16a';g.font='bold 54px Georgia';g.fillText('G R A N D   H A L L',1536,273)
   }
   for(let i of [1,3,5,7])glow(g,i*384,691,420,'#f5964552','#ef9d4c00')
   g.fillStyle=gradient(g,0,0,0,h,['#0009','#0000','#0000','#0006']);g.fillRect(0,0,w,h)
 })
 const library=wall(false),entry=wall(true)
 for(let i=0;i<4;i++){
   const a=i*Math.PI/2,cs=Math.cos(a),sn=Math.sin(a)
   const pos=(x,y,b)=>[cs*x-(d-b)*sn,y,Z-sn*x-(d-b)*cs]
   const trim=(x,y,b,w,h,t,m)=>{const u=batch(box(w,h,t),m,...pos(x,y,b));u.rotation.y=a}
   if(i)flat(i===2?entry:library,W,H,...pos(0,H/2,0),false).rotation.y=a
   for(const [y,b,h,m] of [[3.86,.13,.14,wood],[3.755,.10,.045,brass],[3.68,.084,.093,walnutMat],[3.615,.065,.014,brass],[.83,.08,.063,walnutMat],[.785,.083,.012,brass],[.11,.062,.21,wood],[.22,.073,.018,bronze]]){
     if(i===2&&y<1){for(const s of [-1,1])trim(s*2.75,y,b,3.2,h,.11,m)}
     else trim(0,y,b,W,h,.11,m)
   }
   if(i===2){
     for(const s of [-1,1]){
       trim(s*1.12,1.5,.1,.152,3,.18,walnutMat);trim(s*1.04,1.5,.18,.018,3,.026,brass)
       trim(s*.119,1.03,.04,.105,.336,.054,bronze)
       batch(new T.SphereGeometry(.059,16,10),brass,...pos(s*.119,1.03,.105))
     }
     trim(0,2.95,.12,2.48,.15,.22,walnutMat);trim(0,3.04,.186,2.56,.026,.076,brass)
     trim(0,.014,.1,2.2,.027,.24,brass)
   }
   for(let j=-4;j<=4;j++){
     if(!i&&Math.abs(j)<4||i===2&&Math.abs(j)<=1)continue
     const x=j*W/8
     trim(x,1.91,.068,.142,3.72,.18,walnutMat)
     for(const s of [-1,1])trim(x+s*.045,1.91,.163,.009,3.62,.015,bronze)
     for(const y of [.29,.78,3.48,3.56])trim(x,y,.105,.197,.038,.214,brass)
     if(j%2){
       trim(x,1.94,.18,.15,.56,.05,bronze)
       trim(x,1.87,.29,.05,.04,.27,brass)
       for(const [y,r,h,t,m] of [[1.87,.11,.08,.068,bronze],[1.98,.108,.216,.074,lit],[2.104,.082,.026,.08,brass],[1.859,.111,.022,.11,brass]])batch(cyl(r,h,t),m,...pos(x,y,.41))
       flare(...pos(x,1.99,.53),1.53)
     }
   }
 }

 const floor=paint(1536,1536,(g,w,h)=>{
   g.fillStyle='#160f17';g.fillRect(0,0,w,h)
   g.translate(w/2,h/2);g.rotate(Math.PI/4)
   for(let x=-1210;x<1200;x+=110)for(let y=-1210;y<1200;y+=110){
     let b=(x+y)%220===0
     for(let j=0;j<5;j++){
       g.fillStyle=gradient(g,x,y,x+110,y+110,rand()>.5?['#2f1e20','#63402b','#442c24']:['#432728','#513226','#2e1d1d'])
       g.fillRect(x+(b?22*j:0),y+(b?0:22*j),b?21:109,b?109:21)
     }
   }
   for(let i=0;i<4;i++){g.rotate(Math.PI/2);glow(g,500,500,250,'#ffb76266','#d28a3a00')}
   g.rotate(-Math.PI/4)
   g.fillStyle=gradient(g,-560,0,560,0,['#220f1c','#652436','#391926','#652436','#220f1c']);g.beginPath();g.roundRect(-514,-515,1028,1030,28);g.fill()
   for(let i of [509,504,481,477,449]){
     g.strokeStyle='#c19c60';g.lineWidth=i===504?4:1;g.strokeRect(-i,-i,i*2,i*2)
   }
   for(let j=0;j<4;j++){
     g.rotate(Math.PI/2)
     for(let i=-464;i<481;i+=32){g.save();g.translate(i,491);g.rotate(Math.PI/4);g.strokeRect(-6,-6,12,12);g.restore()}
   }
   glow(g,0,0,410,'#000e','#0000')
 })
 flat(floor,W,W,0,0,Z,false).rotation.x=-Math.PI/2
 const roof=paint(1536,1536,(g,w,h)=>{
   g.fillStyle='#311f21';g.fillRect(0,0,w,h)
   for(let i=0;i<8;i++)for(let j=0;j<8;j++){
     let x=i*192,y=j*192
     g.fillStyle=gradient(g,x,y,x,y+192,['#0f1018','#222333','#151322']);g.fillRect(x+8,y+8,176,176)
     for(let b of [7,15,20]){g.strokeStyle=b===15?'#ad8242':'#654326';g.strokeRect(x+b,y+b,192-b*2,192-b*2)}
     g.fillStyle='#af8a50';g.font='34px Georgia';g.fillText('✦',x+81,y+107)
   }
   g.translate(w/2,w/2);g.fillStyle='#131b2b';g.beginPath();g.arc(0,0,467,0,tau);g.fill()
   for(let r of [465,450,416,390,275,239,130]){g.lineWidth=3;g.strokeStyle='#b68742';g.beginPath();g.arc(0,0,r,0,tau);g.stroke()}
   for(let j=0;j<48;j++){g.rotate(tau/48);g.beginPath();g.moveTo(-26,410);g.quadraticCurveTo(0,225,26,410);g.stroke();g.fillText('✦',-14,365)}
   glow(g,0,0,570,'#ffb85665','#efa53300')
 })
 flat(roof,W,W,0,H,Z,false).rotation.x=Math.PI/2
 const ring=(r,y,t,m)=>{batch(new T.TorusGeometry(r,t,8,96),m,0,y,Z).rotation.x=Math.PI/2}
 for(let r of [2.67,2.52,1.52])ring(r,3.88,.033,brass)
 for(let s of [-1,1]){
   const cloth=paint(512,512,(g,w,h)=>{
     for(let x=0;x<w;x++){
       const t=.42+.31*Math.cos(tau*8*x/w)+.14*Math.sin(tau*16*x/w)+.09*Math.sin(tau*x/w)
       g.fillStyle='rgb('+(13+31*t)+','+(21+72*t)+','+(21+64*t)+')';g.fillRect(x,0,1,h)
     }
   })
   const drape=new T.PlaneGeometry(1,3.53,64,28),p=drape.attributes.position
   for(let i=0;i<p.count;i++){
     let x=p.getX(i),y=p.getY(i),f=Math.exp(-((y+.44)**2)*1.25)
     p.setXYZ(i,x*(1.56-.95*f)+s*.27*f,y,.071*Math.cos(tau*8*x))
   }
   add(drape,basic('white',{map:cloth}),s*3.58,1.86,wallZ+.41)
   for(let y of [1.37,1.4,1.43])batch(box(.72,.023,.18),brass,s*3.85,y,wallZ+.48)
 }
 // Two tiers of suspended candles and crystal pendants.
 batch(cyl(.025,.85),brass,0,3.49,Z)
 for(const [r,y,n] of [[1.14,2.82,16],[.58,2.57,10]]){
   ring(r,y,.042,bronze);ring(r,y+.032,.014,brass);ring(r,y-.036,.014,brass)
   for(let j=0;j<n;j++){
     let a=tau*j/n,x=r*Math.sin(a),z=r*Math.cos(a)
     if(j%2===0){
       const end=new T.Vector3(-x,3.6-y,-z)
       batch(cyl(.008,end.length(),.008,6),brass,x/2,(y+3.6)/2,Z+z/2).quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.normalize())
     }
     batch(cyl(.048,.067,.067,12),brass,x,y+.05,Z+z)
     batch(cyl(.03,.134,.03,10),warm,x,y+.14,Z+z)
     batch(new T.SphereGeometry(.024,10,7),lit,x,y+.249,Z+z).scale.y=1.94
     batch(new T.OctahedronGeometry(.044),warm,x,y-.118,Z+z).scale.y=2.1
     flare(x,y+.25,Z+z,.54)
   }
 }
 api.scene.add(new T.HemisphereLight(0xfff0de,0x92778d,1.03))
 const key=new T.PointLight(0xffd5a2,7.5,6,2);key.position.set(0,2.64,Z);api.scene.add(key)
 const rim=new T.DirectionalLight(0x9dc8ff,1.12);rim.position.set(-2,3,-4);api.scene.add(rim)
}

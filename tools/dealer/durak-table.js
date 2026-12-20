import * as T from 'three'
import {paint,makeChairs} from './room.js'

// Concentric lathe profiles share one radius, including the baize UVs.
const tau=2*Math.PI
function shell(profile,material){
 const p=[],uv=[],tri=[],n=192
 for(let j=0;j<profile.length;j++){
   const [r,h]=profile[j]
   for(let i=0;i<=n;i++){
     const a=i*tau/n,x=Math.cos(a),z=Math.sin(a),k=p.length/3
     p.push(x*r,h,z*r)
     uv.push(i/n,j/(profile.length-1))
     if(i&&j)tri.push(k-n-2,k-1,k,k-n-2,k,k-n-1)
   }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(tri);geo.computeVertexNormals()
 return new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,...material}))
}
function felt(g,w,h){
 const R=w/2
 g.translate(R,R)
 const grad=g.createRadialGradient(0,0,0,0,0,R)
 ;[[0,'#136c52'],[.56,'#095c47'],[.84,'#064739'],[.97,'#04372d'],[1,'#001c16']].forEach(([t,c])=>grad.addColorStop(t,c))
 g.fillStyle=grad;g.fillRect(-R,-R,w,h)
 let seed=127
 const rnd=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
 for(let i=0;i<380000;i++){
   g.fillStyle=i%2?'#ffffff0d':'#08151226';g.fillRect(rnd()*w-R,rnd()*h-R,1.3,1)
 }
 function line(r,a,b,c,width){
   g.beginPath();g.arc(0,0,r*R,a,b);g.strokeStyle=c;g.lineWidth=width;g.stroke()
 }
 const gold='#ebcb86b0'
 for(const [r,b] of [[.961,3],[.952,1],[.85,1.5],[.841,1]])line(r,0,tau,gold,b)
 g.textAlign='center';g.textBaseline='middle'
 for(let i=0;i<32;i++){
   g.rotate(tau/32)
   g.fillStyle=gold
   if(i%4===0){
     g.font='42px Georgia';g.fillText(String.fromCodePoint([9824,9830,9827,9829][(i/4)%4]),0,-R*.902)
   }else{
     g.save();g.translate(0,-R*.90);g.scale(.7,1.27);g.rotate(Math.PI/4);g.fillRect(-6,-6,12,12);g.restore()
   }
   line(.90,.054,tau/32-.054,'#ecd18a65',1.8)
 }
 g.fillStyle='#022b25a0'
 g.font='italic 185px Georgia';g.fillText('M',-7,4)
 for(let i=0;i<4;i++){
   g.rotate(tau/4)
   for(const r of [.169,.181])line(r,.065,tau/4-.065,'#f8eab263',2)
   g.save();g.translate(0,135);g.rotate(Math.PI/4);g.fillStyle=gold;g.fillRect(-5,-5,10,10);g.restore()
 }
 g.font='bold 27px Georgia';g.fillStyle='#e3d6a48c';g.fillText('M  A  L  F  O  I  D',0,192)
}
export function darkRoom(canvas,failed,bytes,crowd=0){
 const mobile=matchMedia('(pointer: coarse)').matches||document.body.dataset.activityPlatform==='mobile'||window.gameEco
 const r=new T.WebGLRenderer({canvas,antialias:!mobile,powerPreference:mobile?'default':'low-power'})
 const scene=new T.Scene(),camera=new T.PerspectiveCamera(29,1,.05,30)
 const table=new T.Group();scene.add(table)
 const textile=paint(1536,1536,felt)
 const top=new T.Mesh(new T.BufferGeometry(),new T.MeshStandardMaterial({map:textile,roughness:.98}))
 // Clip the felt to the inside of the rail.
 const pos=[0,.006,0],uv=[.5,.5],ix=[]
 for(let i=0;i<=192;i++){
   const a=i*tau/192,x=Math.cos(a),z=Math.sin(a)
   pos.push(.907*x,.006,.907*z);uv.push(x/2+.5,.5-z/2);if(i)ix.push(0,i+1,i)
 }
 top.geometry.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 top.geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 top.geometry.setIndex(ix);top.geometry.computeVertexNormals();table.add(top)
 const leather=paint(4096,160,(g,w,h)=>{
   const f=g.createLinearGradient(0,0,0,h)
   ;['#190f0c','#46302a','#57392f','#3b2521','#291815','#180e0d'].forEach((c,i)=>f.addColorStop(i/5,c))
   g.fillStyle=f;g.fillRect(0,0,w,h)
   for(let i=0;i<76000;i++){g.fillStyle=i%2?'#fff1':'#0002';g.fillRect(Math.random()*w,Math.random()*h,1.6,1)}
   for(let j=0;j<w;j+=10){g.fillStyle='#ecc692b0';g.fillRect(j,45,6,1.6);g.fillRect(j,104,6,1.6)}
   for(let j=128;j<w;j+=256){g.fillStyle='#080604cd';g.fillRect(j,0,3,h);g.fillStyle='#eed1ab50';g.fillRect(j+3,0,1.5,h)}
 })
 const walnut=paint(2048,128,(g,w,h)=>{
   g.fillStyle='#633322';g.fillRect(0,0,w,h)
   for(let i=0;i<250;i++){
     g.beginPath();const y=Math.random()*h
     for(let x=0;x<=w;x+=5)g.lineTo(x,y+3*Math.sin(x*.024+y*.15)+4*Math.cos(x*.013+y*.17))
     g.lineWidth=.5+Math.random()*1.8;g.strokeStyle=i%3?'#220d062e':'#ffb36930';g.stroke()
   }
 })
 const gold={color:'#d7aa60',metalness:.4,roughness:.27,emissive:'#432307'}
 const frame={map:walnut,roughness:.33,emissive:'#210c05'}
 table.add(shell([[.913,.007],[.916,.021],[.922,.034],[.934,.042],[.952,.045],[.968,.043],[.98,.034],[.984,.019],[.984,-.003]],{map:leather,roughness:.43}),
   shell([[.898,.004],[.9,.012],[.907,.016],[.914,.013],[.917,.006]],gold),
   shell([[.98,.008],[.993,.005],[1,-.005],[1,-.026],[.991,-.037],[.978,-.044],[.969,-.049],[.962,-.103],[.95,-.111],[.914,-.123],[.001,-.123]],frame),
   shell([[.983,.016],[.992,.013],[.994,.004]],gold),
   shell([[1,-.02],[1.002,-.024],[1,-.028]],gold),
   shell([[.97,-.048],[.972,-.055],[.969,-.057]],gold),
   shell([[.965,-.094],[.967,-.1],[.958,-.109]],gold))
 table.position.y=1
 const center=.885
 table.position.z=center
 table.scale.set(.835,.83,.835)
 const brass=new T.MeshStandardMaterial({color:'#d2a35c',metalness:.52,roughness:.27})
 const enamel=new T.MeshStandardMaterial({color:'#114035',metalness:.29,roughness:.3,side:T.DoubleSide})
 const wood=new T.MeshStandardMaterial({color:'#34221f',roughness:.42})
 function add(geo,mat,y,z=center,x=0){
   const o=new T.Mesh(geo,mat);o.position.set(x,y,z);scene.add(o);return o
 }
 function ring(radius,y,tube,mat=brass){
   const o=add(new T.TorusGeometry(radius,tube,8,96),mat,y);o.rotation.x=Math.PI/2;return o
 }
 // Turned pedestal and foot, leaving knee clearance on both sides.
 const profile=[[.001,.013],[.385,.013],[.401,.032],[.4,.052],[.374,.065],[.35,.076],[.325,.109],[.256,.14],[.217,.161],[.187,.199],[.182,.232],[.202,.254],[.198,.287],[.166,.315],[.133,.396],[.131,.587],[.155,.651],[.193,.675],[.195,.701],[.178,.733],[.273,.785],[.421,.826],[.51,.867],[.51,.91]]
 add(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),96),new T.MeshStandardMaterial({...frame,color:'#775342',roughness:.62}),0)
 for(const [radius,y] of [[.396,.052],[.33,.102],[.199,.263],[.154,.353],[.193,.69],[.41,.822]])ring(radius,y,.006)
 const pool=paint(512,512,(g,w,h)=>{
   const grad=g.createRadialGradient(256,256,0,256,256,256)
   ;[[0,'#000000'],[.18,'#060404'],[.30,'#211b17'],[.55,'#0e0b0a'],[1,'#000000']].forEach(([v,c])=>grad.addColorStop(v,c))
   g.fillStyle=grad;g.fillRect(0,0,w,h)
 })
 add(new T.PlaneGeometry(4.6,4.6),new T.MeshBasicMaterial({map:pool}),0).rotation.x=-Math.PI/2
 // A single pendant directly over the playing surface.
 const lightFace=new T.MeshBasicMaterial({color:'#fff1c8',side:T.DoubleSide})
 const trim=new T.MeshBasicMaterial({color:'#cb9850'})
 const hood=[[.024,.265],[.055,.249],[.062,.193],[.104,.167],[.139,.119],[.199,.088],[.293,.043],[.344,.017],[.348,0]]
 add(new T.LatheGeometry(hood.map(([x,y])=>new T.Vector2(x,y)),96),enamel,1.995)
 add(new T.CylinderGeometry(.013,.013,1.5,12),wood,2.994)
 add(new T.CylinderGeometry(.34,.34,.012,96),lightFace,1.99)
 add(new T.SphereGeometry(.24,48,16),lightFace,1.988).scale.y=.14
 for(const [y,rad,width] of [[1.986,.347,.008],[2.013,.346,.005],[2.038,.294,.003],[2.172,.092,.008],[2.21,.061,.005],[2.24,.058,.005]])ring(rad,y,width,trim)
 for(const o of scene.children){
   if(o.position.y>1.91){
     o.scale.x*=.8;o.scale.z*=.8
     o.position.y=1.927+(o.position.y-1.986)*.78
     o.scale.y*=.78
   }
 }
 const beam=new T.ShaderMaterial({
   transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,
   vertexShader:'varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
   fragmentShader:'varying vec2 v;void main(){float d=abs(v.x-.5)/(.5-.347*v.y); float b=pow(max(0.,1.-d*d),2.)*pow(v.y,3.8);gl_FragColor=vec4(1.,.79,.45,b*.14);}'
 })
 const shaft=add(new T.PlaneGeometry(2.15,.975),beam,1.449)
 const lamp=new T.SpotLight(0xffefd2,4.2,3.8,1.17,.82,1.45)
 lamp.position.set(0,1.907,center);lamp.target.position.set(0,.98,center);scene.add(lamp,lamp.target)
 scene.add(new T.HemisphereLight(0xffefdc,0x443222,.56))
 const edge=new T.DirectionalLight(0xbde2ff,1.33);edge.position.set(1,2,-1);scene.add(edge)
 const glow=new T.PointLight(0xffcd86,1.12,3,2);glow.position.set(-.42,2.55,center+.37);scene.add(glow)
 const chairs=makeChairs(scene)
 const seats=Array.from({length:crowd||2},(_,i)=>{
   const yaw=i*tau/(crowd||2)
   return {yaw,labelX:Math.sin(yaw)*(center+.15),labelZ:center+Math.cos(yaw)*(center+.15)}
 })
 const frustum=new T.Frustum(),clip=new T.Matrix4()
 const bounds=seats.map(({yaw})=>new T.Sphere(new T.Vector3(center*Math.sin(yaw),1.23,center+center*Math.cos(yaw)),.65))
 let eye=0,chairEye=-2,lastPose=-Infinity,viewW=0,viewH=0
 const row=(i,r)=>[Math.sin(seats[i].yaw)*r,center+Math.cos(seats[i].yaw)*r]
 const cardMats=new Map(),rect=new T.PlaneGeometry(1,1.41)
 function tableFace(c){
   if(!c)return cardTexture(null)
   return paint(288,400,(g,w,h)=>{
     g.beginPath();g.roundRect(2,2,w-4,h-4,17);g.fillStyle='#fffaee';g.fill()
     g.strokeStyle='#e2d3b2';g.lineWidth=4;g.stroke()
     const s=c.at(-1),v=c.slice(0,-1)
     g.fillStyle='♥♦'.includes(s)?'#be2436':'#101822'
     g.textAlign='center';g.textBaseline='middle'
     for(let i=0;i<2;i++){
       g.font='bold 164px Georgia';g.fillText(v,76,108,128)
       g.font='157px Georgia';g.fillText(s,211,108,128)
       g.translate(w,h);g.rotate(Math.PI)
     }
   })
 }
 function material(c){
   if(!cardMats.has(c))cardMats.set(c,new T.MeshBasicMaterial({map:tableFace(c),side:T.DoubleSide,alphaTest:.5}))
   return cardMats.get(c)
 }
 function makeCard(c,w){
   const o=new T.Mesh(rect,material(c));o.scale.setScalar(w);return o
 }
 const pack=add(new T.BoxGeometry(.128,1,.181),new T.MeshStandardMaterial({color:'#dfd1af'}),1.025)
 const out=pack.clone();scene.add(out)
 const open=makeCard(null,.132),lid=makeCard(null,.129),trash=makeCard(null,.129)
 scene.add(open,lid,trash)
 const shade=new T.MeshBasicMaterial({map:paint(128,176,g=>{
   g.fillStyle='#000';g.shadowBlur=7;g.shadowColor='#000';g.beginPath();g.roundRect(8,9,112,158,9);g.fill()
 }),opacity:.58,transparent:true,depthWrite:false})
 const shadow=(x,z,w,yaw)=>{const o=new T.Mesh(rect,shade);o.position.set(x,1.009,z);o.rotation.set(-Math.PI/2,yaw,0,'YXZ');o.scale.setScalar(w*1.17);scene.add(o);return o}
 const active=new Map(),retired=[]
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 let actors=[],state,mode=0,pan=0,tilt=0,grab,raf=0,prev=-100,disposed=false,action=-5000,by=-1,dirty=true,small=false
 const parent=canvas.parentElement
 const spot=new T.Vector3()
 const clamp=T.MathUtils.clamp
 function project(el,x,y,z,offset=0){
   if(!el)return
   spot.set(x,y,z).project(camera)
   if(el.classList.contains('mTag')){
     el.style.left=el.style.top='0'
     el.style.transform='translate3d('+((spot.x+1)*viewW/2)+'px,'+((1-spot.y)*viewH/2)+'px,0) translate(-50%,-100%)'
   }else{
     el.style.left=(spot.x+1)*50+'%';el.style.top=(1-spot.y)*50+offset+'%'
   }
   el.style.visibility=spot.z>1||spot.z<0?'hidden':''
 }
 function cameraView(){
   const a=camera.aspect
   const retreat=small?.175:0
   const poses=[
     [0,1.68,2.26+retreat,small?-.226:-.268,0,small?64:61.5],
     [2.77,2.12,center,-.298,Math.PI/2,Math.max(45,2*Math.atan(1.66/(2.77*a))*180/Math.PI)],
     [0,1.68,2*center-2.26-retreat,small?-.226:-.268,Math.PI,small?64:61.5],
     [1.73,2.63,center+2.32,-.497,.641,Math.max(49,2*Math.atan(1.63/(2.89*a))*180/Math.PI)]
   ]
   let [x,y,z,angle,yaw,fov]=poses[mode]
   if(crowd){
     // The lens stays at this seat. Only its direction changes on drag.
     const p=row(eye,crowd>=5?1.163:1.074)
     x=p[0];z=p[1];y=1.651;yaw=seats[eye].yaw;angle=-.35
     fov=small?80:crowd>=5?82:73
   }
   camera.position.set(x,y,z)
   const rows=+(parent.querySelector('.dboard')?.dataset.rows||1)
   const extra=(mode===0||mode===2)?Math.min(.2,.099*(rows-1)+(state?.table.length>3?.046:0)):0
   camera.rotation.set(angle+tilt-extra,yaw+pan,0,'YXZ')
   camera.fov=fov;camera.updateProjectionMatrix();camera.updateMatrixWorld()
   shaft.rotation.y=yaw+pan
   const self=crowd?eye:mode===0?0:mode===2?1:-1
   if(chairEye!==self){chairs(seats,self);chairEye=self}
   frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
   actors.forEach((v,i)=>{
     const visible=i!==self&&frustum.intersectsSphere(bounds[i])
     if(visible&&!v.root.visible)lastPose=-Infinity
     v.root.visible=visible
   })
   const board=parent.querySelector('.dboard')
   board.querySelectorAll('.dpair').forEach((el,i)=>{
     const p=active.get(state.table[i]?.a)
     if(!p)return
     project(el,p.x+.015,1.02,p.z+.022)
   })
   if(crowd){
     parent.querySelectorAll('.mTag').forEach(el=>{
       const i=+el.dataset.pos,[px,pz]=row(i,.89)
       project(el,px,1.714,pz)
       if(i===eye||spot.z < -1||Math.abs(spot.x)>.96||Math.abs(spot.y)>.94)el.style.visibility='hidden'
     })
     parent.classList.toggle('away',Math.cos(pan)<-.12||tilt>.71)
   }
   const reverse=mode===2
   const dealer=board.querySelector('.dbot')
   if(dealer)dealer.style.visibility=reverse?'hidden':''
   project(board.querySelector('.dpack'),pack.position.x,1.02,pack.position.z,small?-9:5.7)
   project(board.querySelector('.dout'),out.position.x,1.02,out.position.z,small?-9:5.7)
   dirty=false
 }
 function view(n){
   if(crowd){eye=n;mode=0}else mode=n
   pan=0;tilt=0;parent.dataset.view=crowd?'mine':n
   const picker=parent.querySelector(".duelCam select");if(picker)picker.value=n
   dirty=true;prev=-Infinity
 }
 function layout(){
   if(!state)return
   const {pack:stock,table:field,out:burn}=state
   const lateral=crowd?.553:Math.min(.581,Math.max(.445,camera.aspect*.61))
   for(const [base,cap,n,x] of [[pack,lid,stock.length-1,-lateral],[out,trash,burn.length,lateral]]){
     const height=Math.max(.006,n*.002)
     base.visible=cap.visible=n>0
     base.position.set(x,1.009+height/2,center-.137);base.scale.y=height
     cap.position.set(x,1.01+height,center-.137);cap.rotation.x=-Math.PI/2
   }
   open.visible=!!stock.length
   open.material=material(stock[0]||null)
   open.position.set(-lateral+(stock.length>1?.028:0),1.008,center-(stock.length>1?.007:.137))
   open.rotation.set(-Math.PI/2,.67,0,'YXZ')
   const columns=field.length>4||small&&field.length>3?3:field.length
   const multi=field.length>columns
   const w=field.length<=2?(small?.179:.192):multi?(small?.132:.158):small?.142:.15
   field.forEach(({a,d},i)=>{
     const row=Math.floor(i/columns),size=Math.min(columns,field.length-row*columns)
     const space=Math.min(w*1.62,(small?.669:.935)/size)
     const x=(i%columns-(size-1)/2)*space,z=center+(multi?(row-.5)*w*2.15:0)
     for(const c of [a,d]){
       if(!c)continue
       const item=active.get(c)
       item.x=x+(c===d?.148:-.148)*w;item.z=z+(c===d?.322:-.322)*w
       item.w=w;item.yaw=c===d?-.17:.094
       item.height=c===d?1.017:1.012
     }
   })
   dirty=true
 }
 function sync(s,event,take){
   state=s
   const now=performance.now()
   const values=new Set(s.table.flatMap(p=>[p.a,p.d]).filter(Boolean))
   for(const [key,c] of active)if(!values.has(key)){
     active.delete(key);retired.push({...c,at:now,take})
   }
   for(const c of values)if(!active.has(c)){
     const m=makeCard(c,.15);scene.add(m)
     active.set(c,{mesh:m,shadow:shadow(0,0,.1,0),at:event==='resize'?-Infinity:now,who:by})
   }
   if(s.result)action=now
   actors.forEach((o,i)=>o.update(s.hands[i].length))
   layout();prev=-Infinity
 }
 function draw(now){
   if(disposed)return
   raf=requestAnimationFrame(draw)
   // Coalesce pointer events at display refresh, independently of idle animation rate.
   if(document.hidden||!viewW||!viewH||(!dirty&&now-prev<(reduced.matches?125:mobile?32:24)))return
   prev=now
   const t=reduced.matches?0:now/1000
   if(dirty)cameraView()
   const poseDue=!mobile||now-lastPose>=32
   if(poseDue)lastPose=now
   actors.forEach((o,i)=>{
     if(!o.root.visible||!poseDue)return
     const amt=reduced.matches||i!==by||state?.result?0:clamp((now-action)/575,0,1)
     const won=state?.result==='Ничья'?0:state?.result==='Победа'?1:-1
     const f=state?.result&&!reduced.matches?Math.sin(Math.PI*clamp((now-action)/2900,0,1)):0
     o.animate(t,amt,state?.turn===i,(i?-1:1)*won*f)
   })
   for(const c of active.values()){
     const u=reduced.matches?1:clamp((now-c.at-65)/407,0,1),v=u*u*(3-2*u),sign=c.who?1:-1
     const origin=crowd?row(Math.max(0,c.who),.616):[.087*sign,center-sign*.616]
     const x=c.x*v+origin[0]*(1-v),z=c.z*v+origin[1]*(1-v)
     const y=c.height+(1-v)*.18+.055*Math.sin(u*Math.PI)
     c.mesh.position.set(x,y,z);c.mesh.scale.setScalar(c.w*(.58+.42*v))
     c.mesh.rotation.set(-Math.PI/2+.63*(1-v),c.yaw*v,sign*(1-v)*.39,'YXZ')
     c.shadow.position.set(x,1.008,z);c.shadow.scale.setScalar(c.w*1.12*(.38+.62*v));c.shadow.rotation.set(-Math.PI/2,c.yaw,0,'YXZ')
   }
   for(let i=retired.length-1;i>=0;i--){
     const c=retired[i],u=reduced.matches?1:clamp((now-c.at)/345,0,1)
     if(u>=1){scene.remove(c.mesh,c.shadow);retired.splice(i,1);continue}
     c.mesh.position.lerpVectors(spot.set(c.x,c.height,c.z),c.take?new T.Vector3(0,1.16,state.lead?1.55:.23):trash.position,u)
     c.mesh.position.y+=.092*Math.sin(Math.PI*u)
     c.mesh.rotation.z=u*Math.PI
     c.shadow.visible=false
   }
   r.render(scene,camera)
 }
 function fit(){
   const w=canvas.clientWidth,h=canvas.clientHeight;if(disposed)return;if(!w||!h){viewW=viewH=0;return}
   viewW=w;viewH=h;small=w/h<1.17
   const ratio=mobile?Math.min(window.gameEco?1:1.25,devicePixelRatio||1,Math.sqrt(360000/(w*h))):Math.min(1.75,Math.max(1.25,devicePixelRatio||1))
   r.setDrawingBufferSize(w,h,ratio)
   camera.aspect=w/h;dirty=true;prev=-Infinity;layout()
 }
 const obs=new ResizeObserver(fit);obs.observe(canvas);fit()
 function down(e){
   if(e.isPrimary&&e.button===0&&!e.target.closest('button,select,.dfan,.duelCam')&&!parent.querySelector('[aria-pressed=true]')){
     grab=[e.clientX,e.clientY,pan,tilt,e.pointerId]
   }
 }
 function drag(e){
   if(!viewW||!viewH||!grab||e.pointerId!==grab[4])return
   const x=e.clientX-grab[0],y=e.clientY-grab[1]
   if(Math.hypot(x,y)<5)return
   if(e.isTrusted&&!parent.hasPointerCapture(e.pointerId))parent.setPointerCapture(e.pointerId)
   pan=grab[2]+(crowd?Math.PI:2.95)*x/viewW;tilt=clamp(grab[3]+1.5*y/viewH,-.81,1.12);dirty=true
 }
 const stop=()=>{grab=null}
 const events={pointerdown:down,pointermove:drag,pointerup:stop,pointercancel:stop,lostpointercapture:stop,dblclick:e=>{if(!e.target.closest('button,select,.dfan'))view(crowd?eye:0)}}
 for(const [type,fn] of Object.entries(events))parent.addEventListener(type,fn)
 canvas.addEventListener('webglcontextlost',failed)
 function release(root){
   const bag=new Set()
   root.traverse(o=>{if(o.isMesh){bag.add(o.geometry);bag.add(o.material);if(o.skeleton)bag.add(o.skeleton)}})
   for(const m of bag){m.map?.dispose();m.dispose()}
 }
 players3d(bytes,center,makeCard,seats).then(pair=>{
   if(disposed){pair.forEach(v=>release(v.root));return}
   actors=pair;actors.forEach((o,i)=>{scene.add(o.root);o.update(state?.hands[i].length||0)})
   dirty=true;prev=-Infinity
 }).catch(e=>{if(!disposed){console.error(e);failed()}})
 view(0);raf=requestAnimationFrame(draw)
 function dispose(){
   disposed=true;cancelAnimationFrame(raf);obs.disconnect()
   for(const [type,fn] of Object.entries(events))parent.removeEventListener(type,fn)
   canvas.removeEventListener('webglcontextlost',failed)
   release(scene);for(const mat of cardMats.values()){mat.map.dispose();mat.dispose()}
   shade.map.dispose();shade.dispose();rect.dispose();r.dispose();r.forceContextLoss()
 }
 return Object.assign(dispose,{sync,view,look(delta){pan+=delta;dirty=true},act(i){by=i;action=performance.now()}})
}
import {cardTexture} from './card-surface.js'
import {players3d} from './duel-actors.js'

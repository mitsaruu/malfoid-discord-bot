"use strict";
(()=>{
 const each=(n,fn)=>Array.from({length:n},(_,i)=>fn(i))
 const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v)),dist=(x,y,u,v)=>Math.hypot(x-u,y-v),tau=Math.PI*2
 const rnd=(lo,hi)=>lo+Math.random()*(hi-lo)
 function depth(l,k){
  if(l.bank)return Math.max(12,l.depth[k])
  const edge=Math.min(1,k*l.step/l.taper[0],(l.depth.length-1-k)*l.step/l.taper[1])
  return l.depth[k]*Math.sqrt(edge*(2-edge))
 }
 function atX(l,x){return clamp(Math.round((x-l.x)/l.step),0,l.depth.length-1)}
 function ground(l,x){
  const u=clamp((x-l.x)/l.step,0,l.depth.length-1),k=Math.floor(u),t=u-k
  return Math.min(l.top??l.y,l.y-depth(l,k)*(1-t)-depth(l,Math.min(l.depth.length-1,k+1))*t)
 }
 function body(s){
  const x=s.edge.x+s.dx
  let y=ground(s.edge,x)-s.size
  return s.sizes.map((r,j)=>{
   if(j)y-=(s.sizes[j-1]+r)*.86
   return {x,y,r}
  })
 }

 function createSnow(c,calm=false){
 let W=0,H=0,playing=false,idxSeed=1,time=0,ledges=[],pieces=[],flakes=[],held=null,stacks=[],flights=[],lockClick=false
 let pointerId=null
 const mouse={x:0,y:0},snow=new WeakMap(),bankKey={}
 function cancel(){
   restoreHeld(held)
   lastMove46=null;pointerId=null;park(false);sweep=null;held=null;lockClick=false
 }
 function layout(seed,width,height,cards,bank=false){
   idxSeed=seed;playing=bank
   if(W!==width||H!==height){
     W=width;H=height
     flakes=each(Math.min(174,Math.round(W*H/7150)),()=>flake(false))
   }
   ledges=[]
   for(const card of cards){
     const el=card.el||card,r=card
     if(r.width<72||r.height<60||r.top+r.height< -48||r.top>H+180)continue
     ledges.push(Object.assign(surface(el,r.left+7,r.top+2,r.width-14),{left:r.left,right:r.left+r.width,top:r.top,bottom:r.top+r.height}))
   }
   if(bank)ledges.push(surface(bankKey,0,H+3,W,true))
   stacks=stacks.filter(s=>ledges.includes(s.edge))
   if(held&&!ledges.includes(held.origin))cancel()
   flights=flights.filter(b=>ledges.includes(b.origin))
   if(roll&&!ledges.includes(roll.edge))park(false)
 }
 function flake(spawn){
  const z=Math.random()
  return {x:rnd(0,W),y:spawn?-7:rnd(-8,H),vx:0,vy:0,r:.7+z*1.65,speed:19+z*35,a:rnd(0,6.3),opacity:.33+z*.57}
 }
 function surface(el,x,y,w,bank=false){
  const count=Math.ceil(w/4.5)+1
  let l=snow.get(el)
  if(!l||l.depth.length!==count){
   // Stable ridge shapes on every card, including after a redraw.
   let seed=(Math.round(w)*193+ledges.length*41903+idxSeed*7349+9193)>>>0
   function random(){seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
   const wind=random()>.5?1:-1,scale=.67+.48*random(),start=random()*tau
   const heaps=each(Math.ceil(w/98)+1,i=>({
    center:random()*w,width:12+random()*Math.min(64,w*.23),h:(i===0?6:1.6)+random()*4
   }))
   const gap=random()*w
   const target=each(count,k=>{
    const d=k*w/(count-1)
    if(bank)return 53+4*Math.sin(d*.024)+3*Math.cos(d*.046)
    let ridge=3.4+1.25*Math.sin(d*.062+start)+1.55*Math.cos(d*.026-start)+random()*.97
    for(const mound of heaps){
     const u=(d-mound.center)/mound.width
     ridge+=mound.h*Math.exp(-u*u*(wind*u>0?.76:1.87))
    }
    const hollow=1-.76*Math.exp(-(((d-gap)/(w*.096+8))**2))
    return clamp(scale*ridge*hollow,1.8,15.2)
   })
   const depth=target.map((n,k)=>bank?n-6:n*(.54+.12*Math.sin(k*.14+start)))
   const frays=each(Math.max(2,Math.round(w/72)),()=>({u:.03+.94*random(),a:2+random()*4.6,h:1.3+random()*3.2}))
   if(l)for(const s of stacks)if(s.edge===l)s.dx=clamp(s.dx*w/l.w,s.size,w-s.size)
   l=Object.assign(l||{},{el,depth,target,bank,frays,taper:[5+random()*12,5+random()*12],falling:null})
   snow.set(el,l)
  }
  return Object.assign(l,{x,y,w,step:w/(count-1)})
 }

 function deposit(l,k,n){
  for(let i=Math.max(0,k-3);i<=Math.min(l.depth.length-1,k+3);i++)
   l.depth[i]=clamp(l.depth[i]+n*(1-Math.abs(k-i)*.25),l.bank?12:1,l.bank?92:46)
 }
 function paintCap(l,dt){
  const n=l.depth.length-1
  for(let k=0;k<=n;k++){
   const limit=l.target[k]
   if(l.depth[k]<limit)l.depth[k]=Math.min(limit,l.depth[k]+dt*(l.bank?1.55:.055+limit*.016))
   if(l.falling?.[k]>0){
    const mass=l.falling[k]*(1-Math.exp(-9*dt))
    l.depth[k]=Math.min(l.bank?92:46,l.depth[k]+mass)
    l.falling[k]=l.falling[k]<.02?0:l.falling[k]-mass
   }
  }
  const max=l.bank?63:13
  const g=c.createLinearGradient(0,l.y-max,0,l.y+2)
  g.addColorStop(0,'#ffffff');g.addColorStop(.52,'#eff6fa');g.addColorStop(.88,'#dbe6ef');g.addColorStop(1,'#a9bece')
  c.fillStyle=g;c.beginPath();c.moveTo(l.x,l.y)
  c.lineTo(l.x,l.y-depth(l,0))
  for(let k=0;k<n;k++){
   const x=l.x+k*l.step,y=l.y-depth(l,k)
   c.quadraticCurveTo(x,y,x+l.step*.5,(y+l.y-depth(l,k+1))*.5)
  }
  c.lineTo(l.x+l.w,l.y-depth(l,n));c.lineTo(l.x+l.w,l.y);c.closePath();c.fill()
  if(!l.bank)for(const d of l.frays){
   const x=l.x+l.w*d.u,amount=Math.min(1,depth(l,atX(l,x))/7)
   if(amount<.35)continue
   const w=d.a*amount,h=d.h*amount
   c.beginPath();c.moveTo(x-w*1.35,l.y-.9);c.bezierCurveTo(x-w*.4,l.y-.3,x+w*.35,l.y+h*1.9,x+w*1.45,l.y-.9)
   c.fillStyle='#c2d5e0';c.fill()
  }
  c.fillStyle='#ffffffbd'
  for(let j=3;j<n;j+=7)if(depth(l,j)>3)c.fillRect(l.x+j*l.step,l.y-depth(l,j)+1,1.6,1.2)
 }

 function circle(x,y,r,fill){c.beginPath();c.arc(x,y,r,0,tau);c.fillStyle=fill;c.fill()}
 function stroke(x,y,u,v,color,width){
  c.strokeStyle=color;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()
 }
 function paintSphere(x,y,r,spin=0){
  c.save();c.translate(x,y)
  const g=c.createRadialGradient(-r*.32,-r*.54,r*.09,0,0,r*1.07)
  g.addColorStop(0,'#fffefa');g.addColorStop(.59,'#f5f7f7');g.addColorStop(.9,'#e1e8ea');g.addColorStop(1,'#c6d5dc')
  circle(0,0,r,g)
  // Rotate the packed snow. Light stays fixed in world coordinates.
  c.rotate(spin)
  for(let j=0;j<39;j++){
   const h=r*(.16+.77*((j*23)%39)/39),a=j*2.39996
   circle(Math.cos(a)*h,Math.sin(a)*h,Math.max(.36,r*(.019+.013*(j%3))),j%3?'#798c982b':'#ffffffae')
  }
  for(const [u,v] of [[-.49,-.54],[.6,.19],[-.26,.66]]){
   circle(u*r,v*r,r*.098,'#91a7b42a');circle((u-.04)*r,(v-.04)*r,r*.051,'#fffefaee')
  }
  c.restore()
 }
 function drawStack(s,now){
  if(!ledges.includes(s.edge))return
  const a=body(s),{x,y,r}=a[0],top=a.at(-1),torso=a.at(-2),t=calm?1:clamp((now-s.born)/(s.n===1?150:330),0,1)
  if(a.some(q=>!clearBall46(q.x,q.y,q.r)))return
  if(t<1){
   const f=(1-t)**3
   top.x+=(s.fromX-top.x)*f
   top.y+=(s.fromY-top.y)*f-Math.sin(t*Math.PI)*(s.n===1?1.5:2.5)
   top.r+=(s.fromR-top.r)*f
  }
  if(!clearBall46(top.x,top.y,top.r))Object.assign(top,body(s).at(-1))
  const dressed=s.n>=2,shine=clamp((t-.49)*3.3,0,1),breeze=calm?0:Math.sin(now*.002+x*.14)
  const dx=clamp((look.x-top.x)/105,-1,1),dy=clamp((look.y-top.y)/120,-1,1)
  c.save();c.lineCap='round';c.lineJoin='round'
  c.fillStyle='#80979e42';c.beginPath();c.ellipse(x,y+r*.88,r*.84,r*.115,0,0,tau);c.fill()
  if(dressed){
   c.globalAlpha=shine
   for(const z of [-1,1]){
    c.save();c.translate(x,torso.y);c.scale(z*torso.r,torso.r)
    c.rotate(.05*breeze*z-.032*z*dx)
    stroke(.75,-.08,1.14,-.2,'#483d37',.129)
    stroke(1.13,-.2,1.53,-.57,'#614a3b',.106)
    stroke(1.23,-.27,1.28,-.61,'#60483a',.087)
    stroke(1.33,-.37,1.61,-.32,'#644e42',.081)
    stroke(.97,-.19,1.13,-.23,'#a68463',.033)
    c.restore()
   }
  }
  c.globalAlpha=1
  for(const q of a)paintSphere(q.x,q.y,q.r,q===a[0]?s.spin:0)
  if(dressed){
   c.globalAlpha=shine
   for(const yy of [-.26,.16,.51]){
    const radius=torso.r*.077
    circle(x+torso.r*.077*dx,torso.y+torso.r*yy,radius,'#41494b')
    circle(x+torso.r*.077*dx-radius*.27,torso.y+torso.r*yy-radius*.28,radius*.3,'#939a99')
   }
   if(s.n===3){
    c.save();c.translate(top.x,top.y+top.r*.81);c.scale(top.r,top.r)
    c.beginPath();c.moveTo(.25,.03);c.quadraticCurveTo(.47,.51,.51+breeze*.11,1.18);c.lineTo(.9+breeze*.11,1.07);c.quadraticCurveTo(.79,.33,.57,-.06);c.closePath();c.fillStyle='#bc4535';c.fill()
    for(let i=0;i<3;i++)stroke(.54+.14*i+breeze*.11,1.1-.04*i,.59+.14*i+breeze*.11,1.26-.04*i,'#d35640',.07)
    stroke(.48+breeze*.08,.92,.79+breeze*.08,.82,'#f4af80',.075)
    for(const [v,col,w] of [[.06,'#923a31',.39],[-.015,'#d9573f',.36],[-.105,'#ed7958',.07]]){
     c.beginPath();c.moveTo(-.87,v);c.quadraticCurveTo(0,.27+v,.87,v);c.strokeStyle=col;c.lineWidth=w;c.stroke()
    }
    c.restore()
   }
   c.translate(top.x,top.y);c.scale(top.r,top.r)
   c.translate(.31*dx,.235*dy-.04)
   c.rotate(.085*dx)
   const blink=!calm&&(now+x*17)%3860<115
   for(const z of [-1,1]){
    circle(.46*z,.12,.124,'#ef917b4f')
    if(blink)stroke(.33*z-.071,-.167,.33*z+.071,-.167,'#222c2e',.085)
    else{circle(.33*z,-.17,.102,'#232828');circle(.33*z-.022,-.206,.026,'white')}
   }
   for(let j=-2;j<=2;j++)circle(j*.132,.357-j*j*.024,.034,'#464039')
   c.save();c.translate(-.045*dx,.017)
   c.beginPath();c.moveTo(-.095,-.08);c.lineTo(.78*dx,.14+.23*dy);c.lineTo(.07,.151);c.closePath();c.fillStyle='#c55629';c.fill()
   circle(0,.033,.125,'#ef7834');stroke(-.01,-.02,.52*dx,.064+.136*dy,'#ff994a',.081);c.restore()
  }
  c.restore()
 }
 // Return a broken ball to the same terrain used for collecting snow.
 function snowHeap(l,x,r){
  if(!l)return
  const w=Math.min(l.w*.46,Math.max(28,r*2.3)),u=clamp(x,l.x+12,l.x+l.w-12)
  l.falling??=l.depth.map(()=>0)
  for(let i=0;i<l.depth.length;i++){
   const d=(l.x+i*l.step-u)/w
   if(Math.abs(d)>1)continue
   const bump=(1-d*d)**2*(.64+.07*Math.sin(i*1.07)+.05*Math.cos(i*.59))
   l.falling[i]+=r*bump
  }
 }
  function restoreHeld(b,x=b?.x,y=b?.y){
   if(!b)return
   const edge=b.rest&&ledges.includes(b.rest)?b.rest:b.origin
   if(edge&&ledges.includes(edge))snowHeap(edge,x,b.r)
   if(Number.isFinite(x)&&Number.isFinite(y))burst(x,y,Math.min(b.r,10))
  }

 function burst(x,y,r){
  const n=Math.floor(r*1.3)
  for(let i=0;i<n;i++)pieces.push({x:x+rnd(-r/2,r/2),y:y+rnd(-r/2,r/2),vx:rnd(-200,200),vy:rnd(-302,68),r:rnd(1,5),life:rnd(.36,.86)})
 }
 function collapse(s){
  for(const q of body(s))burst(q.x,q.y,q.r)
  snowHeap(s.edge,s.edge.x+s.dx,s.size*(1+s.n*.32))
  stacks.splice(stacks.indexOf(s),1);
 }
 function stackAt(x,y,r,except){
  return stacks.find(s=>s!==except&&ledges.includes(s.edge)&&body(s).some(q=>dist(x,y,q.x,q.y)<r+q.r+3))
 }
 // Only an intentional drop over the crown can add a layer.
 function crown(b){
  for(const s of stacks){
   if(!ledges.includes(s.edge))continue
   const q=body(s).at(-1),y=q.y-q.r
   const gap=y-(b.y+b.r)
   if(Math.abs(b.x-q.x)<=Math.max(4,q.r*.56)&&b.y<q.y&&gap>=-Math.min(b.r*.88,q.r*.74)&&gap<=Math.max(8,b.r*.9)){
    return {s,q,y}
   }
  }
 }
 function layer(s,b){
  const tooLarge=b.r>s.sizes.at(-1)
  if(tooLarge||s.n===3){
   collapse(s)
   burst(b.x,b.y,b.r);snowHeap(s.edge,b.x,b.r*.77)
   return
  }
  Object.assign(s,origin46(b))
  s.sizes.push(b.r);s.n=s.sizes.length
  snowHeap(s.edge,s.edge.x+s.dx,s.size*(s.n===2?.52:.25))

 }
 function origin46(b){return {born:time,fromX:b.px??b.x,fromY:b.py??b.y,fromR:b.skin??b.r}}
 function place(b,l){
  if(!l||l.w<b.r*2)return burst(b.x,b.y,b.r)
  const size=b.r,desired=clamp(b.x-l.x,size,l.w-size)
  const others=stacks.filter(s=>s.edge===l).sort((a,b)=>a.dx-b.dx)
  const candidates=[desired]
  for(const s of others)candidates.push(s.dx-s.size-size-2,s.dx+s.size+size+2)
  const dx=candidates.filter(d=>d>=size&&d<=l.w-size&&others.every(s=>Math.abs(s.dx-d)>=size+s.size+1))
    .sort((a,b)=>Math.abs(a-desired)-Math.abs(b-desired))[0]
  if(dx===undefined||Math.abs(dx-desired)>size*2+40){
   snowHeap(l,b.x,size);burst(b.x,b.y,size);return
  }
  if(!clearBall46(l.x+dx,ground(l,l.x+dx)-size,size)){snowHeap(l,b.x,size);return}
  stacks.push({edge:l,dx,size,sizes:[size],n:1,spin:b.spin||0,...origin46(b)})

 }

 // Mouse hover gathers the top layer. Touch and intentional drag use the same piles.
 let roll=null,sweep=null,blocked=null
 const look={...mouse}
 let lastMove46=null
 // Sweep the actual segment, including the snow between two sparse mouse events.
 // Sweep a small round brush along the actual pointer samples. A glancing
 // stroke shaves the crest. Only contact at the base clears the full depth.
 function brush46(x,y,dx,dy,now){
  const elapsed=lastMove46===null?Infinity:Math.max(1,now-lastMove46)
  lastMove46=now
  const length=Math.hypot(dx,dy),speed=length/elapsed
  if(elapsed>110||speed<1.04)return false
  let wiped=false
  const radius=Math.min(5,2.7+speed*.33),x0=x-dx,y0=y-dy
  const left=Math.min(x,x0)-radius,right=Math.max(x,x0)+radius
  for(const l of ledges){
   const floor=l.bank?12:0,base=l.y-floor
   if(right<l.x||left>l.x+l.w||Math.min(y,y0)-radius>base||Math.max(y,y0)+radius<l.y-(l.bank?95:50))continue
   const first=atX(l,left),last=atX(l,right)
   for(let k=first;k<=last;k++){
    const u=l.x+k*l.step,top=l.y-depth(l,k)
    // Vertical section of the swept disc, including its two round ends.
    const half=radius*length,sign=Math.sign(dx)
    const extreme=s=>{
     const t=dx?clamp((u-x0+s*sign*dy*radius/length)/dx,0,1):(s*dy>0?1:0)
     const a=u-x0-dx*t
     return Math.abs(a)>radius?-s*Infinity:y0+t*dy+s*Math.sqrt(Math.max(0,radius*radius-a*a))
    }
    const low=extreme(1)
    if(top>=base||low<=top||extreme(-1)>base)continue
    const cut=Math.min(low,base)
    // At a tapered end, convert the visible cut back to stored snow mass.
    l.depth[k]=l.bank?l.y-cut:l.depth[k]*(l.y-cut)/(l.y-top)
    if(l.falling)l.falling[k]=0
    wiped=true
   }
  }
  if(wiped){park(false);blocked=null}
  return wiped
 }
  function shelf(x,y,margin=3){
  return ledges.find(l=>x>=l.x&&x<=l.x+l.w&&y<=l.y+margin&&y>=ground(l,x)-margin&&(l===roll?.edge||depth(l,atX(l,x))>1.05))
 }
 function park(keep=true){
  sweep=null
  if(!roll)return
  const b=roll;roll=null
  if(keep&&ledges.includes(b.edge)&&b.r>=8){
   b.x=clamp(b.px+(b.sx||0)*.05,b.edge.x+b.r,b.edge.x+b.edge.w-b.r)
   place(b,b.edge)
  }
 }
 function hoverSnow(e,x,y,dx,dy){
  const now=time
  if(e.pointerType!=='mouse'||e.buttons){
   lastMove46=null;park();return
  }
  if(roll&&Math.abs(dy)>42&&Math.abs(dx)<9)park()
  const sample=Number.isFinite(e.timeStamp)?e.timeStamp:now;
  const elapsed=lastMove46===null?Infinity:Math.max(1,sample-lastMove46);
  const fast=elapsed<=110&&Math.hypot(dx,dy)/elapsed>=1.04;
  if(brush46(x,y,dx,dy,sample))return;
  // Even when a fast stroke misses the solid snow, it can never seed a ball.
  if(fast){park();return}
  const edge=shelf(x,y,roll?7:3)
  if(blocked){
   if(edge===blocked.l&&Math.abs(x-blocked.x)<48&&now-blocked.t<380)return
   blocked=null
  }
  if(roll&&(edge!==roll.edge||(x-roll.prev)*roll.sign < -5||Math.abs(dx)>95)){
   park();return
  }
  if(!edge||Math.abs(dx)>95||Math.abs(dy)>42){sweep=null;return}
  if(!roll){
   if(!sweep||sweep.edge!==edge||sweep.sign*dx<0||sample-sweep.at>180||sample<sweep.at){
    sweep={edge,x,y,sign:Math.sign(dx),at:sample,started:sample,samples:1};return
   }
   sweep.at=sample;sweep.samples++
   // Coalesced mouse events must prove a sustained, deliberate stroke before we render a ball.
   if(sample-sweep.started<45||sweep.samples<3||Math.abs(x-sweep.x)<12||Math.abs(x-sweep.x)<Math.abs(y-sweep.y))return
   roll={edge,x:sweep.x,y:ground(edge,sweep.x)-2,px:sweep.x,py:ground(edge,sweep.x)-2,skin:2,r:5,sign:Math.sign(x-sweep.x),prev:sweep.x,spin:0,at:now}
  }
  const b=roll,d=(x-b.prev)*b.sign
  if(d<=0)return
  const steps=Math.ceil(d/3)
  for(let i=1;i<=steps;i++){
   const u=b.prev+(x-b.prev)*i/steps,k=atX(edge,u)
   const supply=Math.min(1,Math.max(0,depth(edge,k)-(edge.bank?12:.6))/(edge.bank?20:3.1))
   b.r+=d/steps*.127*supply
   deposit(edge,k,-d/steps*(edge.bank?1.066:.29)*supply)
   b.x=clamp(u+b.sign*b.r*.77,edge.x+b.r,edge.x+edge.w-b.r)
   b.y=ground(edge,b.x)-b.r
   if(b.r>=36){
    snowHeap(edge,b.px,b.r);burst(b.px,b.py,b.r);
    blocked={l:edge,x,t:now};park(false);return
   }
   const target=stacks.find(s=>s.edge===edge&&Math.abs(s.dx+edge.x-b.x)<=b.r+s.size-1)
   if(target){
    blocked={l:edge,x,t:now};park();return
   }
  }
  b.prev=x;b.at=now
 }
 function paintRoll(dt,now){
  if(!roll)return
  const b=roll
  if(!ledges.includes(b.edge))return park(false)
  const old=b.px
  const steps=Math.max(1,Math.ceil(dt*240)),h=dt/steps
  for(let i=0;i<steps;i++){
   accelerate46(b,b.x-b.px,0,h,.87)
   b.px=clamp(b.px+b.sx*h,b.edge.x+b.r,b.edge.x+b.edge.w-b.r)
  }
  b.spin+=(b.px-old)/b.r
  b.skin+=(b.r-b.skin)*(1-Math.exp(-dt*20))
  b.py=ground(b.edge,b.px)-b.skin
  if(!clearBall46(b.px,b.py,b.skin)){
   snowHeap(b.edge,b.px,b.skin);burst(b.px,b.py,b.skin);blocked={l:b.edge,x:b.px,t:now}
   return park(false)
  }
  if(b.r>=8)paintSphere(b.px,b.py,b.skin,b.spin)
  if(now-b.at>260)park()
 }
 function start(e){
  if(e.button!==0||!e.isPrimary)return
  const x=e.clientX,y=e.clientY
  const parked=stackAt(x,y,1),take=parked?.n===1?parked:null
  const rolling=roll&&dist(x,y,roll.px,roll.py)<roll.r+9
  if(parked&&!take)return
  const l=take?.edge||(rolling?roll.edge:shelf(x,y,playing?6:1))
  if(!l||e.target?.closest?.('button.snowBtn46, .snowDock46, .side, .veil'))return
  const moving=rolling?roll:null,rollSpin=roll?.spin||0,r=take?take.size:rolling?roll.r:13
  const cx=take?take.edge.x+take.dx:moving?moving.px:x,cy=take?body(take)[0].y:Math.min(y,ground(l,cx)-r)
  if(!clearBall46(cx,cy,r))return

  if(take)stacks.splice(stacks.indexOf(take),1)
  park(!rolling)
  held={x:cx,y:cy,tx:x,ty:y,sx:moving?.sx||0,sy:0,r,spin:take?.spin||rollSpin,vx:0,vy:0,id:e.pointerId,at:time,origin:l,rest:l}
  lastMove46=null
  lockClick=true
  if(!take&&!rolling)deposit(l,atX(l,x),-5)
  return true

 }

 function move(e){
  if(held&&held.id===e.pointerId&&!e.buttons&&e.pointerType==="mouse"){cancel();return}
  if(pointerId!==e.pointerId){pointerId=e.pointerId;lastMove46=null;sweep=null}
  const x=e.clientX,y=e.clientY,dx=x-mouse.x,dy=y-mouse.y
  mouse.x=x;mouse.y=y
  const wind=Math.min(Math.hypot(dx,dy),55)
  if(wind>1)for(let f of flakes){
   const a=x-f.x,b=y-f.y,q=1-Math.hypot(a,b)/128
   if(q>0){f.vx=clamp(f.vx+(dx*4-a*wind*.028)*q,-420,420);f.vy=clamp(f.vy+(dy*4-b*wind*.026)*q,-420,420)}
  }
  if(!held){
   const points=e.getCoalescedEvents?.()
   if(!points||points.length<2)return hoverSnow(e,x,y,dx,dy)
   let px=x-dx,py=y-dy
   for(const p of points){
    hoverSnow({pointerType:e.pointerType,buttons:e.buttons,target:e.target,timeStamp:p.timeStamp},p.clientX,p.clientY,p.clientX-px,p.clientY-py)
    px=p.clientX;py=p.clientY
   }
   return
  }
  lastMove46=null
  if(e.pointerId!==held.id)return
  const b=held,dt=Math.max(7,time-b.at)
  const inertia=1/(1+Math.max(0,b.r-12)*.032)
  b.vx=b.vx*.34+(x-b.tx)*660*inertia/dt
  b.vy=b.vy*.34+(y-b.ty)*660*inertia/dt
  b.rolling=Math.abs(x-b.tx)>Math.abs(y-b.ty)*1.5&&Math.abs(x-b.tx)/dt<1.04;b.tx=x;b.ty=y;b.at=time
 }
 // The pointer pulls through a damped spring. Inertia increases with radius.
 // Fixed short substeps also sweep contacts on fast flicks and low refresh rates.
 function accelerate46(b,dx,dy,h,traction=1){
  const mass=Math.max(.56,(b.r/13)**2.4)
  const omega=40*traction/Math.sqrt(mass),drag=1.57*omega
  const max=2050/Math.pow(mass,.29)
  b.sx=(b.sx||0)+(omega*omega*dx-drag*(b.sx||0))*h
  b.sy=(b.sy||0)+(omega*omega*dy-drag*(b.sy||0))*h
  const ratio=Math.max(1,Math.hypot(b.sx,b.sy)/max)
  b.sx/=ratio;b.sy/=ratio
 }
 // The painted ridge is inset, but its supporting panel is solid to all
 // four outside edges. Sweep each axis from the last safe position; cursor
 // coordinates never select a face or move the sphere through a panel.
 function clearBall46(x,y,r){
  return !ledges.some(l=>!l.bank&&x+r>l.left+.001&&x-r<l.right-.001&&y+r>l.top+.001&&y-r<l.bottom-.001)
 }
 function sweepBall46(b,dx,dy,flying){
  const r=b.r,startX=b.x,startY=b.y,eps=.001
  let x=startX+dx,y=startY+dy,rest=null
  if(!flying)x=clamp(x,r,W-r)
  for(const l of ledges){
   if(l.bank||startY+r<=l.top+eps||startY-r>=l.bottom-eps)continue
   if(dx>0&&startX+r<=l.left+eps)x=Math.min(x,l.left-r)
   if(dx<0&&startX-r>=l.right-eps)x=Math.max(x,l.right+r)
  }
  if(Math.abs(x-startX-dx)>eps){
   if(flying)b.vx*=-.26
   else b.sx=0
  }
  for(const l of ledges){
   if(!l.bank&&(x+r<=l.left+eps||x-r>=l.right-eps))continue
   if(!l.bank&&startY-r>=l.bottom-eps){
    if(y-r<l.bottom){
     y=l.bottom+r
     if(flying)b.vy=Math.abs(b.vy)*.18
     else b.sy=Math.max(0,b.sy)
    }
    continue
   }
   if(!l.bank&&startY+r>l.top+eps)continue
   const top=ground(l,x)
   if(y+r>=top-eps){
    y=top-r;rest=l
    if(!flying)b.sy=Math.min(0,b.sy)
   }
  }
  // Opposing ledges may leave too little room for a snowball, especially
  // after scrolling. Never cross a wall just to fit the snow surface.
  if(!clearBall46(x,y,r)){
   if(clearBall46(x,startY,r))y=startY
   else if(clearBall46(startX,startY,r)){x=startX;y=startY}
   else return false
   rest=null
  }
  b.x=x;b.y=y;b.rest=rest;b.spin+=(x-startX)/r
  return true
 }
 function followHeld46(b,dt){
  const steps=Math.max(1,Math.ceil(dt*480)),h=dt/steps
  for(let i=0;i<steps;i++){
   const old=b.x
   accelerate46(b,b.tx-b.x,b.ty-b.y,h)
   if(!sweepBall46(b,b.sx*h,b.sy*h,false)){
    restoreHeld(b,old,b.y);held=null;return
   }
   const edge=b.rest
   if(edge&&b.rolling&&Math.abs(b.sx)<1040&&Math.abs(b.ty-edge.y)<(edge.bank?100:24)&&!stackAt(b.x,b.y,b.r)){
    const k=atX(edge,b.x),supply=clamp((depth(edge,k)-(edge.bank?12:1))/5,0,1)
    const travel=Math.abs(b.x-old),next=b.r+travel*.086*supply
    if(clearBall46(b.x,ground(edge,b.x)-next,next)){
     b.r=next;deposit(edge,k,-travel*.3*supply)
     b.y=ground(edge,b.x)-b.r
    }
   }
   if(b.r>=36){snowHeap(edge||b.origin,b.x,b.r);burst(b.x,b.y,b.r);held=null;return}
  }
 }
 function release(e){
  if(!lockClick)return
  if(!held||e.pointerId!==held.id)return
  const b=held;held=null;lockClick=false
  if(e.type==='pointercancel'){restoreHeld(b);return}
  // The actual velocity survives release. A small impulse covers a flick
  // completed between frames, without teleporting the ball to the pointer.
  const age=time-b.at,flick=.32*clamp(1-age/80,0,1)
  b.vx=b.sx*(1-flick)+b.vx*flick
  b.vy=b.sy*(1-flick)+b.vy*flick
  if(b.rest&&b.vy>0)b.vy=0
  const landed=crown(b),speed=Math.hypot(b.vx,b.vy)
  b.thrown=age<100&&speed>620
  if(landed&&!b.thrown){layer(landed.s,b);return}
  const limit=1660*Math.min(1,(13/b.r)**.67)
  const factor=speed<22?0:Math.min(1,limit/speed)
  b.vx*=factor;b.vy*=factor
  flights.push(b)
 }
 function tickBalls(dt){
  flights=flights.filter(b=>{
   const n=Math.max(1,Math.ceil(dt*170))
   for(let j=0;j<n;j++){
    b.vy+=960*dt/n
    if(!sweepBall46(b,b.vx*dt/n,b.vy*dt/n,true)){snowHeap(b.origin,b.x,b.r);burst(b.x,b.y,b.r);return false}
    const s=stackAt(b.x,b.y,b.r)
    if(s){
     if(b.thrown){
      collapse(s);burst(b.x,b.y,b.r);snowHeap(s.edge,b.x,b.r*.7)
     }else{
      // A missed top placement slides down the outside without resizing either ball.
      b.x=s.edge.x+s.dx+(b.x>=s.edge.x+s.dx?1:-1)*(s.size+b.r+3)
      b.y=Math.max(b.y,ground(s.edge,b.x)-b.r*1.6)
      place(b,s.edge)
     }
     return false
    }
    if(b.rest){place(b,b.rest);return false}
    if(b.x<-50||b.x>W+50||b.y>H+45)return false
   }
   paintSphere(b.x,b.y,b.r,b.spin);return true
  })
  if(held){
   const b=held
   followHeld46(b,dt)
   if(held)paintSphere(b.x,b.y,b.r,b.spin)
  }
  pieces=pieces.filter(p=>{
   p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=759*dt;p.life-=dt
   if(p.life<0)return false
   c.globalAlpha=Math.min(1,p.life*3);circle(p.x,p.y,p.r,'#e8f7ff');return true
  })
  c.globalAlpha=1
 }

 function tick(dt,now){
  time=now
  const follow=1-Math.exp(-11*dt);look.x+=(mouse.x-look.x)*follow;look.y+=(mouse.y-look.y)*follow
  c.clearRect(0,0,W,H)
  for(const l of ledges)paintCap(l,dt)
  if(!calm||playing)for(let i=0;i<flakes.length;i++){
   const f=flakes[i],y0=f.y
   f.vx*=Math.exp(-2.2*dt);f.vy*=Math.exp(-2.2*dt)
   f.x+=(Math.cos(f.a+now*.001)*14+6+f.vx)*dt;f.y+=(f.speed+f.vy)*dt
   if(f.y>H+7||f.x<-10||f.x>W+10||f.y<-110){flakes[i]=flake(true);continue}
   const edge=ledges.find(l=>f.y>=l.y-(l.bank?93:47)&&y0<=l.y&&f.x>l.x&&f.x<l.x+l.w&&y0<=ground(l,f.x)&&f.y>=ground(l,f.x))
   if(edge){
    const k=atX(edge,f.x)
    if(edge.depth[k]<edge.target[k]+1.2)deposit(edge,k,f.r*.19)
    flakes[i]=flake(true);continue
   }
   c.globalAlpha=f.opacity
   if(f.r>2.27){c.lineWidth=.85;c.beginPath();for(let j=0;j<3;j++){const a=j*Math.PI/3+now*.00037,u=f.r*1.9*Math.sin(a),v=f.r*1.9*Math.cos(a);c.moveTo(f.x-u,f.y-v);c.lineTo(f.x+u,f.y+v)}c.strokeStyle='#efffff';c.stroke()}
   else circle(f.x,f.y,f.r,'#e9f8ff')
  }
  c.globalAlpha=1
  for(const s of stacks)drawStack(s,now)
  tickBalls(dt)
  paintRoll(dt,now)
 }

 return {layout,tick,cancel,start,move,release,
   get ledges(){return ledges},get pieces(){return pieces},get stacks(){return stacks},
   get flights(){return flights},get held(){return held},get roll(){return roll}}
 }
 function pageFor(doc){
   const id=x=>doc.getElementById(x),game=doc.body.dataset.game;
   const panel=doc.querySelector?.("main.page46:not([hidden])");
   if(panel){
     if(panel.classList.contains("profilePage46")){
       const frame=panel.querySelector("iframe"),page=frame?.contentDocument,root=page?.querySelector("main");
       if(!root)return null;
       return {root,frame,key:4,view:"profile:"+(page.body?.dataset.tab||"0"),tiles:".hero,#page section,#page article,.shopHero46,.shopStyle46,.shopPage46 .swatch,.shopPage46 .card,.shopPage46 .tile,.marketHero46,.marketCard46,.rankPerson"};
     }
     if(!panel.classList.contains("m46")||panel.dataset.folio)return null;
     return {root:panel,key:3,view:[panel.dataset.route,panel.querySelector?.(".financeTabs46 .current,.taskTabs46 .current")?.textContent].join(":"),tiles:".taskHero46,.taskRow46,.milestones46,.dailyBonus46,.finBoard46,.plasticDesk,.m46hero,.m46box,.workshopPet46"};
   }
   if(game==="lobby"){
     const root=id("game-lobby");
     if(!root||root.hidden||root.inert||root.querySelector(".p34")?.hidden===false)return null;
     return {root,key:1,tiles:".arc-story,.deck341,.sharedNews46,.arc-tile,.v-strip>*"};
   }
   if(game==="libertify"){
     const root=id("libertify");
     return root&&!root.hidden?{root,key:7,view:"libertify:"+(root.querySelector?.("[data-lib-page]:not([hidden])")?.dataset.libPage||"home"),tiles:".lib-feature,.lib-quick-grid .lib-shortcut,.lib-art-card,.lib-playlist-card,.lib-linked-card,.lib-spotify-preview"}:null;
   }
   if(game==="forecasts"){
     const root=id("forecasts");return root&&!root.hidden?{root,key:5,view:"forecasts",tiles:".pm-card,.pm-row,#pm-detail"}:null;
   }
   if(game==="exchange"){
     const root=id("exchange");return root&&!root.hidden?{root,key:6,view:"exchange:"+(root.dataset.exchangePage||"trading"),tiles:".ex-summary-cards46>article,.ex-movers46>article,#ex-catalog,#ex-bitcoin,#ex-ticket,.ex-assets"}:null;
   }
   if(game==="cases"||game==="trades"){
     const cases=id("cases"),root=id("cases-catalogue"),trades=id("cases-trades");
     if(!cases||cases.hidden)return null;
     if(trades?.hidden===false)return {root:trades,key:2,view:"trades",tiles:".tradeOffer46,.tradeDesk46"};
     if(game==="trades")return null;
     const warehouse=id("cases-warehouse"),album=id("cases-album"),detail=id("cases-case");
     if(warehouse?.hidden===false)return {root:warehouse,key:2,view:"warehouse",tiles:".inventory-header,.inventory-pet,.inventory-group"};
     if(album?.hidden===false)return {root:album,key:2,view:"album",tiles:".albumSummary46,.album35>button"};
     if(detail?.hidden===false)return {root:cases,key:2,view:root?.querySelector?.(".case-card-button[aria-pressed=true]")?.textContent||"case",tiles:".case-card,.case-pet,.case-display46,.case-opening46"};
     if(!root||root.hidden)return null;
     return {root,key:2,view:root.querySelector?.(".case-card-button[aria-pressed=true]")?.textContent||"catalogue",tiles:".case-card"};
   }
   return null;
 }
 if(typeof module!=="undefined"&&module.exports){
   module.exports={createSnow,body,ground,pageFor};return;
 }
 window.mountWinter46=()=>{
   if(document.querySelector(".snowLayer46"))return;
   const node=(name,cls,parent=document.body)=>{
     const x=document.createElement(name);x.className=cls;parent.append(x);return x
   };
   const cv=node("canvas","snowLayer46"), c=cv.getContext("2d");
   if(!c){cv.remove();return}
   cv.setAttribute("aria-hidden","true");
   const toolbar=node("div","shellToolbar46"),tools=node("div","snowTools46",toolbar),bar=node("div","snowDock46"),pad=node("div","snowPad46");
   const snowIcon46="<svg class=\"lucide lucide-snowflake\" xmlns=\"http://www.w3.org/2000/svg\" width=\"18\" height=\"18\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"m10 20-1.25-2.5L6 18\"></path>\n  <path d=\"M10 4 8.75 6.5 6 6\"></path>\n  <path d=\"m14 20 1.25-2.5L18 18\"></path>\n  <path d=\"m14 4 1.25 2.5L18 6\"></path>\n  <path d=\"m17 21-3-6h-4\"></path>\n  <path d=\"m17 3-3 6 1.5 3\"></path>\n  <path d=\"M2 12h6.5L10 9\"></path>\n  <path d=\"m20 10-1.5 2 1.5 2\"></path>\n  <path d=\"M22 12h-6.5L14 15\"></path>\n  <path d=\"m4 10 1.5 2L4 14\"></path>\n  <path d=\"m7 21 3-6-1.5-3\"></path>\n  <path d=\"m7 3 3 6h4\"></path>\n</svg>",cloudOff46="<svg class=\"lucide lucide-cloud-off\" xmlns=\"http://www.w3.org/2000/svg\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M10.94 5.274A7 7 0 0 1 15.71 10h1.79a4.5 4.5 0 0 1 4.222 6.057\"></path>\n  <path d=\"M18.796 18.81A4.5 4.5 0 0 1 17.5 19H9A7 7 0 0 1 5.79 5.78\"></path>\n  <path d=\"m2 2 20 20\"></path>\n</svg>",weatherIcon46="<svg class=\"lucide lucide-cloud-snow\" xmlns=\"http://www.w3.org/2000/svg\" width=\"16\" height=\"16\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path d=\"M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242\" /> <path d=\"M8 15h.01\" /> <path d=\"M8 19h.01\" /> <path d=\"M12 17h.01\" /> <path d=\"M12 21h.01\" /> <path d=\"M16 15h.01\" /> <path d=\"M16 19h.01\" /> </svg>",askIcon46="<svg class=\"lucide lucide-message-square\" xmlns=\"http://www.w3.org/2000/svg\" width=\"15\" height=\"15\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\">\n  <path d=\"M22 17a2 2 0 0 1-2 2H6.828a2 2 0 0 0-1.414.586l-2.202 2.202A.71.71 0 0 1 2 21.286V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z\"></path>\n</svg>";
   const route=id=>document.querySelector('[data-route46="'+id+'"]')?.click();
   const shortcut=(label,icon,action,cls="")=>{const b=node("button","shellShortcut46 "+cls,toolbar);b.type="button";b.setAttribute("aria-label",label);b.dataset.shortcut46=label;b.innerHTML=icon+'<span>'+label+'</span>';b.addEventListener("click",action);return b};
   function openAskShortcut46(origin){
     if(window.askMalfoidContext46?.(origin))return;
     const box=node("dialog","askContextDialog46"),head=node("header","askContextHeader46",box),h=node("h2","",head),close=node("button","askContextClose46",head),msg=node("p","askContextStatus46",box);
     box.setAttribute("aria-label","Спросить Малфоид");h.textContent="Спросить Малфоид";close.type="button";close.textContent="×";close.setAttribute("aria-label","Закрыть");msg.textContent="Malfoid AI сейчас недоступен. Попробуйте позже.";
     close.onclick=()=>box.close();box.addEventListener("close",()=>{box.remove();if(origin?.isConnected)origin.focus?.({preventScroll:true})},{once:true});box.showModal();
   }
   shortcut("Спросить Малфоид",askIcon46,function(){openAskShortcut46(this)});
   const gameKeys46=new Set(["words","rocket","mines","poker","durak","slots","blackjack","roulette","coinflip"]);
   const gameAccount=node("div","arc-account gameAccount46",toolbar);gameAccount.hidden=true;
   const serviceAccount=document.createElement("div");serviceAccount.className="serviceAccount46";
   const serviceProfile=node("button","serviceProfile46",serviceAccount),serviceBalance=node("span","serviceBalance46",serviceAccount),serviceBell=node("button","serviceBell46",serviceAccount);
   serviceProfile.type=serviceBell.type="button";serviceProfile.setAttribute("aria-label","Профиль игрока");serviceBell.setAttribute("aria-label","Уведомления");serviceBalance.setAttribute("aria-label","Баланс монет");
   serviceProfile.addEventListener("click",()=>document.querySelector("#game-lobby .arc-user")?.click());serviceBell.addEventListener("click",()=>document.querySelector("#game-lobby .arc-alerts")?.click());
   function placeServiceAccount(header){
     if(!header){serviceAccount.remove();return}
     const user=document.querySelector("#game-lobby .arc-user"),bell=document.querySelector("#game-lobby .arc-alerts");if(!user||!bell)return;
     const avatar=user.querySelector("i");const avatarHtml=avatar?.outerHTML||"<i>M</i>";if(serviceProfile.querySelector("i")?.outerHTML!==avatarHtml){serviceProfile.replaceChildren();serviceProfile.insertAdjacentHTML("afterbegin",avatarHtml)}
     let accountName=serviceProfile.querySelector(".serviceName46");if(!accountName)accountName=node("span","serviceName46",serviceProfile);const who=avatar?.dataset.username46||"M";if(accountName.textContent!==who)accountName.textContent=who;
     const sourceBalance=header.querySelector("#pm-balance")?.textContent?.trim()||user.querySelector("strong")?.textContent?.trim()||"—";
     if(serviceBalance.textContent!==sourceBalance)serviceBalance.textContent=sourceBalance;
     if(serviceBell.innerHTML!==bell.innerHTML)serviceBell.innerHTML=bell.innerHTML;
     serviceBell.classList.toggle("unread",bell.classList.contains("unread"));if(serviceAccount.parentNode!==header)header.append(serviceAccount);
   }

   function mirrorGameAccount(){
     const original=document.querySelector("#game-lobby .arc-account"),user=original?.querySelector(".arc-user"),bell=document.querySelector("#game-lobby .arc-alerts");if(!user||!bell)return;
     if(!gameAccount.querySelector(".gameProfile46")){
       gameAccount.replaceChildren();const profile=node("button","arc-user gameProfile46 serviceProfile46",gameAccount),wallet=node("button","gameWallet46 serviceBalance46",gameAccount),alerts=node("button","arc-alerts gameBell46 serviceBell46",gameAccount);
       for(const b of [profile,wallet,alerts])b.type="button";profile.setAttribute("aria-label","Профиль игрока");wallet.setAttribute("aria-label","Баланс монет · банк");alerts.setAttribute("aria-label","Уведомления");profile.onclick=()=>user.click();wallet.onclick=()=>route("bank");alerts.onclick=()=>bell.click();
     }
     const avatar=user.querySelector("i"),profile=gameAccount.querySelector(".gameProfile46"),wallet=gameAccount.querySelector(".gameWallet46"),alerts=gameAccount.querySelector(".gameBell46"),html=avatar?.outerHTML||"<i>M</i>";
     if(profile.querySelector("i")?.outerHTML!==html){profile.replaceChildren();profile.insertAdjacentHTML("afterbegin",html)}let who=profile.querySelector(".serviceName46");if(!who)who=node("span","serviceName46",profile);const player=avatar?.dataset.username46||"Игрок";if(who.textContent!==player)who.textContent=player;
     const value=user.querySelector("strong")?.textContent?.trim()||"—";if(wallet.textContent!==value)wallet.textContent=value;if(alerts.innerHTML!==bell.innerHTML)alerts.innerHTML=bell.innerHTML;alerts.classList.toggle("unread",bell.classList.contains("unread"));
   }

   function toolbarTarget(){
     const panel=document.querySelector("main.page46:not([hidden])");
     if(panel?.dataset.folio)return null; // special full-screen character folio has its own approved header
     if(panel?.classList.contains("profilePage46")){
       const doc=panel.querySelector("iframe")?.contentDocument;
       const header=doc?.querySelector("main>header");
       if(!header)return null;
       // A profile/shop page has its own document. Install the same shared winter
       // rules there, and keep the controls under the page title at every width.
       if(!doc.querySelector("link[data-winter-shared46]")){
         const link=doc.createElement("link");link.rel="stylesheet";link.dataset.winterShared46="";
         link.href=new URL("static/winter46.css?v=4754",document.baseURI).href;doc.head.append(link);
       }
       return {anchor:header,after:true};
     }
     const game=document.body.dataset.game;
     const main=panel||document.getElementById(({lobby:"game-lobby",ai:"ai-chat",words:"app"})[game]||game);
     if(!main||main.hidden)return null;
     if(main.id==="game-lobby"){
       const slot=main.querySelector(".winterHome46");
       if(slot)return {anchor:slot,after:false,home:true};
     }
     // Exchange and Weather have dedicated account/search rows. Insert the shared
     // toolbar as a second header row, never an extra flex child or a scene sibling.
     if(main.id==="exchange"){
       const header=main.querySelector(".ex-head");if(header)return {anchor:header,after:false};
     }
     if(main.id==="weather"){
       const header=main.querySelector(".weather-main>header");if(header)return {anchor:header,after:false,serviceHead:header,hideSnow:true};
     }
     const slot=main.querySelector(".winterSlot46");if(slot)return {anchor:slot,after:false};
     if(main.id==="cases"){
       return {anchor:main.querySelector(".cases-header"),after:false};
     }
     const header=main.querySelector(":scope>header,.arc-top,.casino-header,.rocket-header,.lib-header,.weather-header,.ex-head,.ai-topbar,.pm-head");
     // Games use the same labelled winter/account strip as the lobby, preserving game controls.
     if(gameKeys46.has(game))return header?{anchor:header,after:false,game:true}:{anchor:main,prepend:true,game:true};
     // Libertify is a two-row grid; keep its reference tools inside the header (not as a third grid child).
     if(main.id==="libertify"&&header)return {anchor:header,after:false,serviceHead:header};
     if((main.id==="ai-chat"||main.id==="forecasts")&&header)return {anchor:header,after:true,serviceHead:header,ai:main.id==="ai-chat"};
     // Browsing/service pages keep the reference's separate compact winter/AI row.
     return header?{anchor:header,after:true}: {anchor:main,prepend:true};
   }
   let frameToolbar=null;
   function placeToolbar(){
     const target=toolbarTarget();
     placeServiceAccount(target?.serviceHead);
     if(!target?.game&&gameAccount.children.length){gameAccount.hidden=true;gameAccount.replaceChildren()}
     toolbar.classList.toggle("aiToolbar46",!!target?.ai);
      tools.hidden=!!target?.hideSnow;
     const child=target?.anchor.ownerDocument!==document&&target?.anchor.ownerDocument;
     // Never adopt the live control nodes from one frame into another. Chrome drops
     // listeners when the first iframe unloads, leaving an apparently clickable button
     // with no action. The top-level controls remain the state owner; per-frame controls
     // are fresh mirrors bound for that document's lifetime.
     if(frameToolbar&&(!child||frameToolbar.ownerDocument!==child||!frameToolbar.isConnected)){
       frameToolbar.remove();frameToolbar=null;
     }
     if(!target){if(!toolbar.hidden)toolbar.hidden=true;return}
     if(child){
       if(!frameToolbar){
         frameToolbar=child.importNode(toolbar,true);
         frameToolbar.hidden=false;frameToolbar.className="shellToolbar46 referenceToolbar46";frameToolbar.querySelector(".gameAccount46")?.remove();
         const [framePlay,frameHide]=frameToolbar.querySelectorAll(".snowBtn46");
         framePlay.addEventListener("click",()=>play.click());
         frameHide.addEventListener("click",()=>hide.click());
         frameToolbar.querySelector(".shellShortcut46")?.addEventListener("click",e=>openAskShortcut46(e.currentTarget));
       }
       if(target.anchor.nextElementSibling!==frameToolbar)target.anchor.after(frameToolbar);
       const special=child.querySelector(".frameSpecial46");if(special&&special.parentNode!==frameToolbar)frameToolbar.append(special);
       const notify=child.querySelector(".frameBell46");if(notify)notify.classList.toggle("unread",!!document.querySelector("#game-lobby .arc-alerts.unread"));
       toolbar.hidden=true;
       return;
     }
     toolbar.classList.toggle("homeToolbar46",!!target.home);toolbar.classList.toggle("inlineToolbar46",!!target.inline);
     toolbar.classList.toggle("gameToolbar46",!!target.game);toolbar.classList.toggle("referenceToolbar46",!target.home&&!target.inline&&!target.game);
     if(gameAccount.hidden===!!target.game)gameAccount.hidden=!target.game;
     if(target.game)mirrorGameAccount();
     if(target.after){if(target.anchor.nextElementSibling!==toolbar)target.anchor.after(toolbar)}else if(target.prepend){if(target.anchor.firstElementChild!==toolbar)target.anchor.prepend(toolbar)}else if(toolbar.parentNode!==target.anchor)target.anchor.append(toolbar);
     if(toolbar.hidden)toolbar.hidden=false;
   }
   function mirrorToolbar(){
     if(!frameToolbar)return;
     const [framePlay,frameHide]=frameToolbar.querySelectorAll(".snowBtn46");
     for(const [copy,source] of [[framePlay,play],[frameHide,hide]]){
       if(copy.innerHTML!==source.innerHTML)copy.innerHTML=source.innerHTML;
       copy.disabled=source.disabled;
       copy.title=source.title;
       for(const name of ["aria-label","aria-pressed"]){const value=source.getAttribute(name);if(value!==null)copy.setAttribute(name,value);}
     }
   }
   document.addEventListener("load",e=>{if(e.target instanceof HTMLIFrameElement)sync()},true);
   pad.setAttribute("aria-hidden","true");
   const calm=matchMedia("(prefers-reduced-motion: reduce)").matches;
   let enabled=!calm,playing=false,scene=createSnow(c,calm),root,viewKey,frame=0,last=0,settleUntil=0;
   let dirty=true,prevent=false,active=false,capture=null,frameDoc=null,frameAbort=null,frameWatch=null;
   try{const x=localStorage.getItem("malfoid.snow.v46");if(x!==null)enabled=x==="on"}catch{}
   const button=(parent,label,run)=>{
     const b=node("button","snowBtn46",parent);
     b.type="button";b.textContent=label;b.addEventListener("click",run);return b
   };
   function save(value){
     enabled=value;
     try{localStorage.setItem("malfoid.snow.v46",enabled?"on":"off")}catch{}
   }
   const play=button(tools,"❄  Площадка",()=>{playing=!playing;if(playing)save(true);sync()});
   play.title="Добавить сугроб для лепки внизу экрана";
   const setVisible=value=>{save(value);playing=false;resetScene();sync()};
   const hide=button(tools,"Убрать снег",()=>setVisible(!enabled));
   hide.classList.add("snowSwitch46");hide.setAttribute("aria-pressed",String(!enabled));
   const dockHide=button(bar,"Отключить снег",()=>setVisible(false));dockHide.title="Отключить снег";dockHide.setAttribute("aria-label","Отключить снег");dockHide.innerHTML=cloudOff46;
   const dockReset=button(bar,"Обновить снег",()=>{resetScene();dirty=true});dockReset.title="Обновить снег";dockReset.setAttribute("aria-label","Обновить снег");dockReset.innerHTML='<svg class="lucide lucide-rotate-ccw" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12a9 9 0 1 1 9 9 8.7 8.7 0 0 1-7-3"/><path d="M3 3v9h9"/></svg>';
   button(bar,"Готово",()=>{playing=false;sync()});
   function clearCanvas(){c.save();c.setTransform(1,0,0,1,0,0);c.clearRect(0,0,cv.width,cv.height);c.restore();}
   function releaseInteraction(){
     if(capture?.el?.hasPointerCapture?.(capture.id))try{capture.el.releasePointerCapture(capture.id)}catch{}
     capture=null;
     scene.cancel();prevent=false;
   }
   function resetScene(){releaseInteraction();scene=createSnow(c,calm);clearCanvas();last=0;dirty=true;settleUntil=performance.now()+400;}
   function sync(){
     const page=pageFor(document);
     bindFrame(page?.frame);
     const blocked=document.hidden||!!document.querySelector("dialog[open],.arc-overlay:not([hidden]),.activity-sidebar[aria-modal=true],.case-reel:not([hidden])")||!!page?.frame?.contentDocument?.querySelector("dialog[open]");
     const key=page?.view||page?.key;
     if(page?.root!==root||key!==viewKey){root=page?.root;viewKey=key;playing=false;resetScene()}
     placeToolbar();
     // Snow preferences are available everywhere; particles/dragging stay off in actual games/chat.
     if(tools.hidden)tools.hidden=false;
     play.disabled=!page;
     play.title=page?"Дополнительная площадка для лепки внизу экрана":"Площадка доступна на обзорных страницах";
     active=!!page&&!blocked&&enabled;
     hide.setAttribute("aria-pressed",String(!enabled));
     play.setAttribute("aria-pressed",String(playing));
     const stateKey=String(enabled);
     if(play.dataset.visual46!==stateKey){
       play.dataset.visual46=stateKey;
       play.innerHTML=snowIcon46+'<span>Площадка</span>';play.setAttribute("aria-label","Площадка для снега");
       hide.innerHTML=(enabled?cloudOff46:weatherIcon46)+'<span>'+(enabled?"Убрать снег":"Вернуть снег")+'</span>';hide.setAttribute("aria-label",enabled?"Убрать снег":"Вернуть снег");hide.title=enabled?"Убрать снег":"Вернуть снег";
     }
     mirrorToolbar();
     cv.hidden=!active;cv.classList.toggle("atPlay46",playing&&active);bar.hidden=pad.hidden=!playing||!active;
     dirty=true;
     if(!active){releaseInteraction();clearCanvas();cancelAnimationFrame(frame);frame=0;last=0;return}
     if(!frame)frame=requestAnimationFrame(loop)
   }
   function measure(){
     dirty=false;
     const page=pageFor(document);
     if(!page)return;
     const w=innerWidth,h=innerHeight,p=Math.min(2,devicePixelRatio,Math.sqrt(3000000/(w*h)));
     const width=Math.round(w*p),height=Math.round(h*p);
     if(cv.width!==width||cv.height!==height){cv.width=width;cv.height=height;c.setTransform(p,0,0,p,0,0)}
     const offset=page.frame?.getBoundingClientRect()||{left:0,top:0};
     const boxes=Array.from(page.root.querySelectorAll(page.tiles),el=>{
       const {left,top,width,height}=el.getBoundingClientRect();
       return {left:left+offset.left,top:top+offset.top,width,height,el};
     }).filter(b=>!page.frame||b.top>=offset.top-1&&b.top<offset.bottom&&b.left>=offset.left-1&&b.left<offset.right);
     scene.layout(page.key,w,h,boxes,playing)
   }
   function loop(now){
     frame=0;if(!active)return;
     if(dirty||now<settleUntil||scene.held||scene.roll||scene.flights.length)measure();
     scene.tick(last?Math.min(.05,(now-last)/1000):0,now);last=now;
     frame=requestAnimationFrame(loop);
   }
   const skip=e=>e.target.closest?.(".shellToolbar46,.snowTools46,.snowDock46,.activity-sidebar,.game-menu-bar,.arc-account,.arc-search,.arc-tools,.modes341,.v-arrows,.switchNews46,main>header,#tabs,.shopNav46,.shopFilters46,.inventory-drag-area,.trade-heading,.case-open-actions,.upgrade-options,.contract-options,.ex-housing,#ex-plot,#ex-tv,#ex-marks,#ex-panels,#ex-ticket,input,select,textarea,dialog,a,[contenteditable=true]");
   function translated(e,frame){
     if(!frame)return e;
     const r=frame.getBoundingClientRect(),point=p=>({clientX:p.clientX+r.left,clientY:p.clientY+r.top,timeStamp:p.timeStamp});
     return {...point(e),target:e.target,pointerId:e.pointerId,pointerType:e.pointerType,isPrimary:e.isPrimary,button:e.button,buttons:e.buttons,type:e.type,detail:e.detail,relatedTarget:e.relatedTarget,
       getCoalescedEvents:()=>Array.from(e.getCoalescedEvents?.()||[],point),preventDefault:()=>e.preventDefault(),stopPropagation:()=>e.stopPropagation(),stopImmediatePropagation:()=>e.stopImmediatePropagation()};
   }
   function down(e){
     prevent=false;
     if(!active||skip(e))return;
     if(dirty)measure();
     if(!scene.start(e))return;
     prevent=true;e.preventDefault();e.stopPropagation();
     try{const el=e.target?.setPointerCapture?e.target:cv;el.setPointerCapture?.(e.pointerId);capture={el,id:e.pointerId}}catch{}
   }
   function move(e){
     if(!active)return;
     if(!scene.held&&skip(e)){scene.cancel();return}
     scene.move(e)
   }
   function release(e){
     if(!active||!scene.held||e.pointerId!==scene.held.id)return;
     scene.release(e);capture=null;setTimeout(()=>prevent=false,0)
   }
   function click(e){if(prevent&&e.detail){prevent=false;e.preventDefault();e.stopImmediatePropagation()}}
   function out(e){if(!e.relatedTarget&&!scene.held)scene.cancel()}
   addEventListener("pointerdown",down,true);
   addEventListener("pointermove",move,{passive:true});
   addEventListener("pointerup",release,true);
   addEventListener("pointercancel",release,true);
   addEventListener("click",click,true);
   addEventListener("pointerout",out);
   function bindFrame(frame){
     const next=frame?.contentDocument||null;
     if(next===frameDoc)return;
     frameAbort?.abort();frameWatch?.disconnect();frameDoc=next;
     if(!next)return;
     frameAbort=new AbortController();const signal=frameAbort.signal;
     const listen=(name,fn,opts={})=>next.addEventListener(name,e=>fn(translated(e,frame)),{...opts,signal});
     listen("pointerdown",down,{capture:true});listen("pointermove",move,{passive:true});listen("pointerup",release,{capture:true});listen("pointercancel",release,{capture:true});listen("click",click,{capture:true});listen("pointerout",out);
     next.addEventListener("scroll",()=>dirty=true,{capture:true,passive:true,signal});
     next.addEventListener("keydown",e=>{if(e.key==="Escape"&&playing&&active){playing=false;sync()}},{signal});
     frameWatch=new MutationObserver(records=>{if(records.some(r=>!frameToolbar?.contains(r.target)))sync()});
     frameWatch.observe(next.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-tab","hidden","open","inert"]});
   }
   addEventListener("blur",releaseInteraction);
   addEventListener("keydown",e=>{if(e.key==="Escape"&&playing&&active){playing=false;sync()}});
   addEventListener("resize",()=>{dirty=true;settleUntil=performance.now()+400;sync()});
   addEventListener("scroll",()=>dirty=true,{capture:true,passive:true});
   addEventListener("transitionstart",()=>{dirty=true;settleUntil=performance.now()+400},true);
   addEventListener("transitionend",()=>dirty=true,true);
   addEventListener("animationstart",()=>{dirty=true;settleUntil=performance.now()+400},true);
   addEventListener("animationend",()=>dirty=true,true);
   document.addEventListener("visibilitychange",sync);
   const watcher=new MutationObserver(records=>{
     if(records.some(r=>r.target!==cv&&r.target!==bar&&r.target!==pad&&!toolbar.contains(r.target)))sync()
   });
   watcher.observe(document.body,{subtree:true,childList:true,attributes:true,attributeFilter:["data-game","data-route","data-folio","hidden","open","aria-modal","inert"]});
   sync()
 }
})();

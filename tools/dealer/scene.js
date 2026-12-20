import {figureFactory} from './duel-actors.js'
import {chips} from './chips.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {room,paint,makeChairs} from './room.js';

import {places,onlineCards,Z} from './online.mjs';
import {makeGesture} from './gesture.js';
import {deck,contact,release,smooth,timing,travel,pitch} from './motion.mjs';

import {cardTexture} from './card-surface.js'
export function layout(game,state,narrow=false,online=false){
  if(online||game==="blackjack")return onlineCards(game,state,narrow);
  const t=state?.table,rows=[];
  if(!t)return rows;
  const poker=game==='poker';
  function row(id,cards,x,z,w,max,offset=0){
    const step=Math.min(w*1.065,(max-w)/Math.max(1,cards.length-1));
    cards.forEach((value,i)=>rows.push({key:id+i,value,x:x+step*(i-(cards.length-1)/2),z,w,i,order:i*2+offset}));
  }
  if(poker){
    const me=t.seats[t.you],bot=t.seats.find(s=>s.bot)??t.seats[1-t.you];
    const off=t.dealer===t.you?1:0;
    row('p',me.cards??[],0,Z+.815,.141,.54,off);
    row('d',bot.cards??[null,null],0,Z-.71,.158,.57,1-off);
    const width=narrow ? .13 : .15;
    row('b',t.board,(t.board.length-5)*width*1.065/2,Z+.08,width,.87,10);
  }else{
    const hands=t.players.find(p=>p.id===state.user_id)?.hands??[];
    const spread=Math.min(.435,(narrow ? .84 : 1.28)/hands.length);
    hands.forEach((hand,j)=>row('p'+j+'/',hand.cards,(j-(hands.length-1)/2)*spread,1.037,
      hands.length>2 ? (narrow ? .092 : .135) : .166,hands.length===1?(narrow ? .69 : .786):spread-.018));
    row('d',t.dealer?.cards??[],0,.533,.187,narrow ? .75 : 1,1);
  }
  return rows.sort((a,b)=>a.order-b.order);
}

let model;
export async function createScene(canvas,game,bytes,failed){
  const loader=new GLTFLoader();
  if(!model) model=(bytes?Promise.resolve(bytes):fetch('static/malfoid-dealer.glb?v=1').then(r=>{
    if(!r.ok)throw Error('GLB '+r.status);return r.arrayBuffer();
  })).catch(e=>{model=null;throw e});
  const gltf=await loader.parseAsync(await model,'');
  const renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'low-power'});
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.035,32);
  scene.background=new T.Color('#131424');
  room(scene,game);const bets=chips(scene,game);
  let result=0,since=-1e5;
  let readyAt=0
  function react(n){result=n;since=Math.max(readyAt,performance.now())}
  const makePlayer=figureFactory(gltf.scene,gltf.animations[0])
  const people=[]
  function seatPlayers(){
    for(const seat of layoutSeats){
      if(!people[seat.index]){
        const player=makePlayer(seat.index)
        player.root.name='Player '+(seat.index+1)
        people.push(player);scene.add(player.root)
      }
      people[seat.index].place(seat.yaw,1.31,Z,layoutSeats.length)
    }
  }
  function showPlayers(){
    const self=lens?-1:observer
    chairs(layoutSeats,self)
    people.forEach((v,i)=>{v.root.visible=i<layoutSeats.length&&i!==self})
  }
  const girl=gltf.scene;
  scene.add(girl);
  const mixer=new T.AnimationMixer(girl);
  mixer.clipAction(gltf.animations[0]).play();
  const gesture=makeGesture(girl,mixer);
  const expression=girl.getObjectByName('Expression');
  const materials=new Map();
  function paper(label){
    if(!materials.has(label))materials.set(label,new T.MeshBasicMaterial({map:cardTexture(label),alphaTest:.47}));
    return materials.get(label);
  }
  const rect=new T.PlaneGeometry(1,1.39);
  const gold=new T.MeshBasicMaterial({color:0xffcc54,side:T.DoubleSide});
  function highlight(labels){
    for(const c of live.values()){
      if(!c.halo){c.halo=new T.Mesh(rect,gold);c.halo.rotation.x=-Math.PI/2;c.halo.position.y=-.002;c.halo.scale.set(1.09,1.065,1);c.group.add(c.halo)}
      c.halo.visible=labels.includes(c.value)
    }
  }
  function face(value,back=false){
    const mesh=new T.Mesh(rect,paper(value));
    mesh.rotation.x=-Math.PI/2;
    if(back)mesh.rotation.y=Math.PI;
    return mesh;
  }
  const stack=new T.Mesh(new T.BoxGeometry(deck.w,.043,deck.w*1.39),new T.MeshBasicMaterial({map:paint(64,128,(g,w,h)=>{
    g.fillStyle='#efe4c8';g.fillRect(0,0,w,h);
    for(let i=0;i<32;i++){
      g.fillStyle=i%4?'#a4937d':'#7e7360';
      g.fillRect(0,i*4,w,1);
    }
    const shade=g.createLinearGradient(0,0,0,h);
    shade.addColorStop(0,'#0000');shade.addColorStop(1,'#130d0644');
    g.fillStyle=shade;g.fillRect(0,0,w,h);
  })}));
  stack.position.set(deck.x,deck.y-.022,deck.z);stack.rotation.y=deck.angle;scene.add(stack);
  const top=face(null);top.scale.setScalar(deck.w);top.position.y=.0217;stack.add(top);
  const cardShade=paint(96,128,(g,w,h)=>{
    g.shadowColor='#001217';g.shadowBlur=6;g.fillStyle='#061618';
    g.beginPath();g.roundRect(6,7,w-12,h-14,6);g.fill();
  });
  const matShadow=new T.MeshBasicMaterial({map:cardShade,transparent:true,opacity:.52,depthWrite:false});
  const shadows=['DigitL10','DigitR10'].map(name=>{
    const mesh=new T.Mesh(rect,new T.MeshBasicMaterial({transparent:true,depthWrite:false,map:paint(128,128,g=>{
      const shade=g.createRadialGradient(64,64,0,64,64,64)
      shade.addColorStop(0,'#000c');shade.addColorStop(1,'#0000');g.fillStyle=shade;g.fillRect(0,0,128,128)
    })}))
    mesh.rotation.x=-Math.PI/2;mesh.scale.setScalar(.234);scene.add(mesh)
    const p=new T.Vector3(),hand=girl.getObjectByName(name)
    return ()=>{hand.getWorldPosition(p);mesh.position.set(p.x,1.001,Math.max(.227,p.z));mesh.material.opacity=T.MathUtils.clamp((1.29-p.y)*3,0,.62)}
  })
  const live=new Map();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let online=false,lastState,round,raf,prev=-100,lastKey,disposed=false;
  let lens=0,observer=0,yaw=0,tilt=0,held=null,layoutSeats=[],onProjection,dirty=true
  canvas.style.touchAction='none';canvas.style.cursor='grab'
  let zoom=1, pinch=0
  function center(){lens=0;yaw=tilt=0;zoom=1;dirty=true}
  function zoomBy(amount){
    if(lens)center()
    zoom=T.MathUtils.clamp(zoom+amount,1,3)
    dirty=true
  }
  function wheel(e){
    if(e.ctrlKey||e.metaKey||!e.deltaY)return
    if(zoom===1&&e.deltaY>0)return
    e.preventDefault()
    zoomBy(-Math.sign(e.deltaY)*.25)
  }
  function touch(e){
    if(e.touches.length!==2){pinch=0;return}
    const [a,b]=e.touches,d=Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)
    held=null
    if(pinch)zoomBy(zoom*(d/pinch-1))
    pinch=d
  }
  function focus(n){
    center();lens=n;dirty=true
    prev=-Infinity;render(performance.now())
  }
  function setEye(i,cb){
    if(i!==observer)center()
    observer=i;showPlayers();onProjection=cb;dirty=true
    frameEye()
  }
  function frameEye(){
    const seat=layoutSeats[observer]||layoutSeats[0]||{eyeX:0,eyeZ:Z+1.63,dx:0,dz:1,yaw:0}
    const back=!narrow()&&layoutSeats.length>2?.122:0
    camera.position.set(seat.eyeX+seat.dx*back,1.69,seat.eyeZ+seat.dz*back)
    // Keep both the hand and its adjacent stack in a portrait frame.
    const closeHand=game==="poker"&&!online&&camera.aspect<1.17
    const target=closeHand?1+(zoom-1)*.62:zoom
    if(camera.zoom!==target){
      const diff=target-camera.zoom
      camera.zoom=motion.matches||window.gameReduced||Math.abs(diff)<.005?target:camera.zoom+diff*.32
      camera.updateProjectionMatrix()
      dirty=true
    }
    const pitchDown=Math.atan2(.69,.81+back)
    const blend=Math.min(1,(camera.zoom-1)*(closeHand?.81:.65))
    const pitch=T.MathUtils.lerp(.324,pitchDown,blend)
    if(closeHand)camera.position.x+=blend*.071
    camera.rotation.set(-pitch+tilt,seat.yaw+yaw,0,'YXZ')
    if(lens){
      const [x,y,z,look,pan]=[
        null,[.05,1.44,narrow()?1.37:.97,-.124,0],[0,3.06,4.49,-.51,0],
        [0,1.65,Z,-.11,Math.PI],[0,1.67,Z+2.36,.51,0],
        [2.76,2.23,3.24,-.33,.84]
      ][lens]
      camera.position.set(x,y,z);camera.rotation.set(look+tilt,pan+yaw,0,'YXZ')
    }
    camera.updateMatrixWorld()
    if(dirty){showPlayers();onProjection?.(anchors());dirty=false}
  }
  function press(e){
    if(!e.isPrimary||e.button!==0)return
    held={id:e.pointerId,x:e.clientX,y:e.clientY,yaw,tilt}
    if(e.isTrusted)canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing'
  }
  function pointer(e){
    if(!held||held.id!==e.pointerId)return
    yaw=held.yaw+(e.clientX-held.x)*3.65/canvas.clientWidth
    tilt=T.MathUtils.clamp(held.tilt+(e.clientY-held.y)*1.6/canvas.clientHeight,-1.10,1.78)
    dirty=true
  }
  function leave(){held=null;canvas.style.cursor='grab'}
  const events={wheel,touchstart:touch,touchmove:touch,touchend:touch,touchcancel:touch,pointerdown:press,pointermove:pointer,pointerup:leave,pointercancel:leave,lostpointercapture:leave,dblclick:center}
  for(const [name,fn] of Object.entries(events))canvas.addEventListener(name,fn)
  const chairs=makeChairs(scene)
  const narrow=()=>canvas.clientWidth/canvas.clientHeight<.96;
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h||disposed)return;
    renderer.setPixelRatio(Math.min(window.gameEco?1:1.75,Math.max(1.35,window.devicePixelRatio||1),2020/w));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    dirty=true;camera.fov=Math.min(92,Math.max(66,2*Math.atan(.542/camera.aspect)*180/Math.PI));
    camera.updateProjectionMatrix();
    if(lastState)bets.sync(lastState,online);if(lastState)for(const d of layout(game,lastState,narrow(),online))Object.assign(live.get(d.key)??{},d);
    prev=-Infinity;
    render(performance.now());
  }
  function remove(c){
    scene.remove(c.group,c.shadow);
    c.shadow.material.dispose();
  }
  function clear(){
    for(const c of live.values())remove(c);
    live.clear();
  }
  function sync(state,animate,slow=false,multiplayer=false){
    if(online!==multiplayer){clear();lastKey=undefined;online=multiplayer}
    const t=state?.table;
    layoutSeats=places(game,state);if(layoutSeats.length&&!online&&game==="poker")layoutSeats=[{...layoutSeats[0],dx:0,dz:1,yaw:0,eyeX:0,eyeZ:Z+1.63,labelX:0,labelZ:Z+1.395}];seatPlayers();showPlayers();dirty=true;bets.sync(state,online);const items=layout(game,state,narrow(),online);
    const key=JSON.stringify([t?.id,items.map(x=>[x.key,x.value])]);
    // The lobby can gain new seats without changing any cards.
    lastState=state;
    for(const c of live.values())if(c.halo)c.halo.visible=false
    if(key===lastKey)return 0;
    lastKey=key;
    if(t?.id!==round){clear();round=t?.id;since=-1e5;readyAt=0}
    const moving=animate&&!window.gameReduced&&!motion.matches&&!document.hidden;
    let delay=0,end=0;
    // On a double down, finish the player's draw before turning the hole card.
    if(live.size&&game==='blackjack')items.sort((a,b)=>Number(a.key[0]==='d')-Number(b.key[0]==='d'));
    if(live.size&&game==='poker')items.sort((a,b)=>Number(b.key[0]==='b')-Number(a.key[0]==='b'));
    const keep=new Set(live.values());
    const split=game==='blackjack'&&live.size&&items.some(d=>d.key.startsWith('p')&&!live.has(d.key)&&d.i===0);
    const next=new Map();
    const inFlight=new Set();
    for(const d of items){
      let c=live.get(d.key);
      if(split&&d.key[0]==='p'){
        c=[...keep].find(k=>k.seat===d.seat&&k.value===d.value&&k.key[0]==='p');
      }
      if(!c){
        const group=new T.Group(),front=face(d.value),back=face(null,true);
        const shadow=new T.Mesh(rect,matShadow.clone());shadow.rotation.x=-Math.PI/2;
        group.add(front,back);scene.add(group,shadow);
        c={group,front,shadow,action:'deal',...d,...timing(d)};
        if(moving){
          Object.assign(c,gesture.sample(c));
          c.delay=delay;
          end=Math.max(end,delay+c.end);
          delay+=c.beat;
        }
      }else{
        keep.delete(c);
        c.delay=undefined;
        if(online&&moving&&c.action==='deal'&&c.value===d.value&&c.start+c.scale*c.end>performance.now()){
          // Another player can act before the last opening card lands.
          inFlight.add(c);
        }else if(c.value!==d.value){
          c.front.material=paper(d.value);
          c.action='reveal';
          delay=Math.max(delay,end);
          c.delay=delay;
          delay+=425;
          end=Math.max(end,delay);
        }else if(c.x!==d.x||c.w!==d.w){
          c.action='slide';
          c.from={x:c.x,w:c.w};
          c.delay=0;
          end=Math.max(end,260);
        }
        Object.assign(c,d);
      }
      next.set(d.key,c);
    }
    for(const c of keep)remove(c);
    live.clear();
    // Keep even a ten-seat opening short compared with the server turn clock.
    const now=performance.now(),scale=(slow?2:1)*(online?Math.max(.5,Math.min(.88,6900/Math.max(1,end))):1);
    let resume=now;
    for(const c of inFlight)resume=Math.max(resume,c.start+c.scale*c.beat);
    for(const [k,c] of next){
      live.set(k,c);
      if(inFlight.has(c))continue;
      c.scale=scale;
      c.start=moving&&c.delay!=null?resume+c.delay*scale:-Infinity;
      c.heard=c.landed=false;
    }
    readyAt=moving&&end?resume+end*scale:now
    return Math.max(0,Math.ceil(readyAt-now));
  }
  function draw(now){
    if(disposed)return;
    raf=requestAnimationFrame(draw);
    render(now);
  }
  function render(now){
    if(!canvas.clientWidth||document.hidden)return;
    const reduced=motion.matches||window.gameReduced;
    if(now-prev<(reduced?115:15))return;
    prev=now;
    const t=reduced?0:now/1000;
    let active,phase=0;
    for(const c of live.values()){
      c.elapsed=reduced?Infinity:(now-c.start)/c.scale;
      if(c.action==='deal'&&c.elapsed>=0&&c.elapsed<c.beat){
        active=c;phase=c.elapsed/c.beat;
      }
    }
    const age=reduced?10:Math.max(0,(now-since)/1000)
    const pulse=smooth(0,.42,age)*(1-smooth(2.06,3.35,age))
    const grip=gesture.pose(active,phase,t,{age,result,pulse});
    const blink=Math.max(0,1-Math.abs(t%4.5-3.85)/.115)
    expression.morphTargetInfluences[0]=Math.max(blink,Math.max(0,1-Math.abs(age-.51)/.18)*(result>0?.89:.68))
    expression.morphTargetInfluences[1]=pulse*(result>0?.87:result<0?1:.35)
    expression.morphTargetInfluences[2]=pulse*(result<0?1:result>0?.32:.56)
    for(const c of live.values()){
      const dt=c.elapsed,m=c.group;
      const deal=c.action==='deal',reveal=c.action==='reveal';
      m.visible=c.shadow.visible=!deal||dt>=c.beat*contact;
      if(!m.visible)continue;
      let yaw=(c.yaw||0)+(c.key[0]==='b'?0:(c.i%2?-.036:.036));
      let roll=c.value?0:1,w=c.w;
      const height=1.008+.0014*c.i;
      m.position.set(c.x,height,c.z);
      if(deal&&dt<c.beat*release+c.glide){
        const u=dt/c.beat;
        const peel=smooth(contact,release,u);
        const {slide,momentum,lift,roll:turn}=travel(c,dt);
        const spin=T.MathUtils.clamp((c.x-c.launch.x)*.93,-.42,.42);
        if(u<release){
          m.position.copy(grip).add(c.offset);
          m.position.y=Math.max(deck.y,m.position.y);
        }else{
          m.position.x=pitch(c.launch.x,c.x,c.tangent.x,slide,momentum);
          m.position.z=pitch(c.launch.z,c.z,c.tangent.z,slide,momentum);
          m.position.y=height+(c.launch.y-height)*lift;
          const progress=Math.min(1,(dt-c.beat*release)/c.glide);
          m.position.x+=spin*.079*Math.sin(progress*Math.PI)**2;
          m.position.y+=(.022+.085*Math.sin(Math.PI*progress))*Math.sin(progress*Math.PI)**2;
        }
        roll=turn;
        yaw=T.MathUtils.lerp(deck.angle+.08*peel,yaw,slide)+momentum*(spin+.1)*2.6;
        w=T.MathUtils.lerp(deck.w,c.w,smooth(contact,release+.47,u));
        // Maintain clearance around the rotating long edge, even on a short pitch.
        const gap=Math.max(m.position.z-w*.72-deck.z-deck.w*.71,
          Math.abs(m.position.x-deck.x)-(deck.w+w)/2);
        const clearance=T.MathUtils.lerp(deck.y,height,smooth(-.015,.022,gap));
        m.position.y=Math.max(m.position.y,clearance+Math.sin(roll*Math.PI)*w*.51+.018*momentum);
      }else if(reveal&&dt<425){
        roll=1-smooth(0,425,dt);
        m.position.y+=Math.sin(roll*Math.PI)*w*.54;
        m.position.x-=Math.sin(roll*Math.PI)*w*.17;
      }else if(c.action==='slide'&&dt<260){
        const u=smooth(0,260,dt);
        m.position.x=T.MathUtils.lerp(c.from.x,c.x,u);
        w=T.MathUtils.lerp(c.from.w,c.w,u);
      }
      if(dt>=0&&Number.isFinite(dt)&&!c.heard&&(deal||reveal)){
        window.GameAudio?.play(reveal?'cards.flip':'cards.deal');c.heard=true;
      }
      if(deal&&!c.landed&&Number.isFinite(dt)&&dt>=c.beat*release+.75*c.glide){
        window.GameAudio?.play('cards.place');c.landed=true;
      }
      const f=deal?smooth(contact,release,dt/c.beat)*(1-smooth(release,release+.29,dt/c.beat)):0
      m.rotation.set(-.073*f,yaw,-roll*Math.PI+.095*f,'YXZ');
      m.scale.setScalar(w);
      const air=Math.max(0,m.position.y-height);
      c.shadow.position.set(m.position.x+.003+air*.13,1.003,m.position.z+.004+air*.3);
      c.shadow.scale.set(w*(.19+.95*Math.abs(Math.cos(roll*Math.PI)))+air*.8,w*1.14+air*.56,1);
      c.shadow.rotation.z=yaw;
      c.shadow.material.opacity=.52/(1+air*26);
    }

    bets.draw(now);
    frameEye()
    const base=girl.userData.baseY??=girl.position.y;
    girl.position.y=base+(reduced?0:.0023*Math.sin(t*2.1));
    for(const shade of shadows)shade()
    people.forEach((player,i)=>{
      if(!player.root.visible)return
      const receiving=active?.seat===i
      player.animate(t,receiving?phase:0,receiving,0)
    })
    renderer.render(scene,camera);
  }
  const resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(canvas);resize();

  canvas.addEventListener('webglcontextlost',failed);
  draw(performance.now());
  function anchors(){
    camera.updateMatrixWorld();
    return layoutSeats.map(({labelX,labelZ,dx,dz,index})=>{
      const v=new T.Vector3(labelX-.086*dx,narrow()?1.808:1.777,labelZ-.086*dz).project(camera)
      const limit=narrow()?.87:.89
      const x=T.MathUtils.clamp(v.x,-limit,limit)
      return {x:(1+x)*50,y:Math.max((1-v.y)*50,x<-.5?(narrow()?22:18):0),show:!lens&&index!==observer&&v.z>0&&v.z<1&&Math.abs(v.x)<1.05&&Math.abs(v.y)<.85}
    })
  }
  return {setEye,focus,center,zoomBy,turn(sign){yaw+=sign*Math.PI/6;dirty=true},highlight,react,sync,anchors,restart(){clear();since=-1e5;lastKey=undefined},replay(){
    const snapshot=lastState;clear();since=-1e5;lastKey=undefined
    sync(snapshot,true,true,online)
  },settle(){
    readyAt=0;for(const c of live.values())c.start=-Infinity;
    prev=-Infinity;
    render(performance.now());
  },dispose(){
    bets.dispose();disposed=true;cancelAnimationFrame(raf);resizeObserver.disconnect();
    for(const [name,fn] of Object.entries(events))canvas.removeEventListener(name,fn)
    canvas.removeEventListener('webglcontextlost',failed);
    mixer.stopAllAction();
    const resources=new Set([...materials.values(),matShadow,gold,rect]);
    scene.traverse(o=>{if(o.isSprite)resources.add(o.material);if(o.isMesh){if(Array.isArray(o.material)){for(const mat of o.material)resources.add(mat)}else resources.add(o.material);resources.add(o.geometry);if(o.skeleton)resources.add(o.skeleton)}});
    for(const r of resources){r.map?.dispose();r.dispose()}
    renderer.dispose();
    renderer.forceContextLoss();
  }};
}
export {darkRoom} from './durak-table.js';

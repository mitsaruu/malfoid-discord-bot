import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {room,paint} from './room.js';

import {places,onlineCards} from './online.mjs';
import {makeGesture} from './gesture.js';
import {deck,contact,release,smooth,timing,travel,pitch} from './motion.mjs';

function cardTexture(label){
  return paint(288,400,(g,w,h)=>{
    g.beginPath();g.roundRect(2,2,w-4,h-4,17);
    g.fillStyle=label?'#fff9e9':'#18313c';g.fill();
    g.strokeStyle='#e3c18d';g.lineWidth=4;g.stroke();g.clip();
    g.textAlign='center';g.textBaseline='middle';
    if(!label){
      g.strokeStyle='#baab7470';g.lineWidth=2;
      for(let x=-h;x<w+h;x+=30){
        g.beginPath();g.moveTo(x,0);g.lineTo(x+h,h);g.moveTo(x,h);g.lineTo(x+h,0);g.stroke();
      }
      g.strokeStyle='#ffe0a2';g.lineWidth=5;g.strokeRect(16,16,w-32,h-32);
      g.translate(w/2,h/2);g.rotate(Math.PI/4);g.fillStyle='#153341';g.fillRect(-65,-65,130,130);
      g.strokeRect(-65,-65,130,130);g.rotate(-Math.PI/4);
      g.fillStyle='#ffdfa3';g.font='90px Georgia';g.fillText('♠',0,0);
      return;
    }
    const suit=label.slice(-1),rank=label.slice(0,-1);
    g.fillStyle='♥♦'.includes(suit)?'#b52743':'#162330';
    for(let i=0;i<2;i++){
      g.font='bold 92px Georgia, serif';g.fillText(rank,54,60,92);
      g.font='64px Georgia';g.fillText(suit,52,133);
      g.translate(w,h);g.rotate(Math.PI);
    }
    g.font='148px Georgia';g.fillText(suit,144,204);
  });
}

export function layout(game,state,narrow=false,online=false){
  if(online)return onlineCards(game,state,narrow);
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
    row('p',me.cards??[],0,1.082,.141,.54,off);
    row('d',bot.cards??[null,null],0,.462,.158,.57,1-off);
    const width=narrow ? .13 : .15;
    row('b',t.board,(t.board.length-5)*width*1.065/2,.804,width,.87,10);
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
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(44,1,.04,10);
  scene.background=new T.Color('#131424');
  room(scene);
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
  const live=new Map();
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  let online=false,lastState,round,raf,prev=-100,lastKey,disposed=false;
  let pan=0,aim=0;
  function pointer(e){
    if(e.pointerType==='mouse')aim=(e.clientX-canvas.getBoundingClientRect().left)/canvas.clientWidth-.5;
  }
  function leave(){aim=0}
  const narrow=()=>canvas.clientWidth/canvas.clientHeight<.96;
  function resize(){
    const {clientWidth:w,clientHeight:h}=canvas;
    if(!w||!h||disposed)return;
    renderer.setPixelRatio(Math.min(window.gameEco?1:1.75,Math.max(1.35,window.devicePixelRatio||1),2020/w));
    renderer.setSize(w,h,false);camera.aspect=w/h;
    camera.fov=Math.max(44,2*Math.atan(.275/camera.aspect)*180/Math.PI);
    camera.updateProjectionMatrix();
    if(lastState)for(const d of layout(game,lastState,narrow(),online))Object.assign(live.get(d.key)??{},d);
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
    const items=layout(game,state,narrow(),online);
    const key=JSON.stringify([t?.id,items.map(x=>[x.key,x.value])]);
    // The lobby can gain new seats without changing any cards.
    lastState=state;
    if(key===lastKey)return 0;
    lastKey=key;
    if(t?.id!==round){clear();round=t?.id}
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
    const now=performance.now(),scale=(slow?2:1)*(online?Math.min(.86,3600/Math.max(1,end)):1);
    let resume=now;
    for(const c of inFlight)resume=Math.max(resume,c.start+c.scale*c.beat);
    for(const [k,c] of next){
      live.set(k,c);
      if(inFlight.has(c))continue;
      c.scale=scale;
      c.start=moving&&c.delay!=null?resume+c.delay*scale:-Infinity;
      c.heard=c.landed=false;
    }
    return moving&&end?Math.ceil(resume-now+end*scale):0;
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
    const grip=gesture.pose(active,phase,t);
    expression.morphTargetInfluences[0]=Math.max(0,1-Math.abs(t%4.5-3.85)/.115);
    for(const c of live.values()){
      const dt=c.elapsed,m=c.group;
      const deal=c.action==='deal',reveal=c.action==='reveal';
      m.visible=c.shadow.visible=!deal||dt>=c.beat*contact;
      if(!m.visible)continue;
      let yaw=c.key[0]==='b'?0:(c.i%2?-.048:.045);
      let roll=c.value?0:1,w=c.w;
      const height=1.008+.0014*c.i;
      m.position.set(c.x,height,c.z);
      if(deal&&dt<c.beat*release+c.glide){
        const u=dt/c.beat;
        const peel=smooth(contact,release,u);
        const {slide,momentum,lift,roll:turn}=travel(c,dt);
        const spin=T.MathUtils.clamp((c.x-c.launch.x)*.85,-.26,.26);
        if(u<release){
          m.position.copy(grip).add(c.offset);
          m.position.y=Math.max(deck.y,m.position.y);
        }else{
          m.position.x=pitch(c.launch.x,c.x,c.tangent.x,slide,momentum);
          m.position.z=pitch(c.launch.z,c.z,c.tangent.z,slide,momentum);
          m.position.y=height+(c.launch.y-height)*lift;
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
      m.rotation.set(0,yaw,-roll*Math.PI,'YXZ');
      m.scale.setScalar(w);
      const air=Math.max(0,m.position.y-height);
      c.shadow.position.set(m.position.x+.003+air*.13,1.003,m.position.z+.004+air*.3);
      c.shadow.scale.set(w*(.19+.95*Math.abs(Math.cos(roll*Math.PI)))+air*.8,w*1.14+air*.56,1);
      c.shadow.rotation.z=yaw;
      c.shadow.material.opacity=.52/(1+air*26);
    }
    pan+=(aim-pan)*.05;
    camera.position.set(reduced?0:pan*.105+.01*Math.sin(t*.4),2.1,2.24);
    camera.lookAt(0,1.19,.55);
    renderer.render(scene,camera);
  }
  const resizeObserver=new ResizeObserver(resize);
  resizeObserver.observe(canvas);resize();
  canvas.addEventListener('pointermove',pointer);
  canvas.addEventListener('pointerleave',leave);
  canvas.addEventListener('webglcontextlost',failed);
  draw(performance.now());
  function anchors(){
    camera.updateMatrixWorld();
    return places(game,lastState,narrow()).map(({x,z,front,width})=>{
      const v=new T.Vector3(x,1.01,z).project(camera);
      const edge=new T.Vector3(x+width,1.01,z).project(camera);
      return {x:(1+v.x)*50,y:(1-v.y)*50+(front?9:game==='poker'?-14:-7.1),width:Math.abs(edge.x-v.x)*49};
    });
  }
  return {sync,anchors,restart(){clear();lastKey=undefined},settle(){
    for(const c of live.values())c.start=-Infinity;
    prev=-Infinity;
    render(performance.now());
  },dispose(){
    disposed=true;cancelAnimationFrame(raf);resizeObserver.disconnect();
    canvas.removeEventListener('pointermove',pointer);canvas.removeEventListener('pointerleave',leave);
    canvas.removeEventListener('webglcontextlost',failed);
    mixer.stopAllAction();
    const resources=new Set([...materials.values(),matShadow,rect]);
    scene.traverse(o=>{if(o.isMesh){resources.add(o.material);resources.add(o.geometry);if(o.skeleton)resources.add(o.skeleton)}});
    for(const r of resources){r.map?.dispose();r.dispose()}
    renderer.dispose();
    renderer.forceContextLoss();
  }};
}

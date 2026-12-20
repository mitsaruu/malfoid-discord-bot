import * as T from 'three'
import {paint} from './room.js'
import {chipPlaces,Z} from './online.mjs'
export function chips(scene,game){
 const assets=new Map(),geom=new T.CylinderGeometry(.032,.032,.009,26),live=[]
 function material(n){
   if(assets.has(n))return assets.get(n)
   const color=({25:'#367ca6',50:'#b03242',100:'#138968',500:'#7451a2',1000:'#cf8718'})[n]||'#344963'
   const cap=paint(128,128,g=>{
      g.fillStyle=color;g.fillRect(0,0,128,128);g.translate(64,64);g.fillStyle='#ffefd2'
      for(let j=0;j<8;j++){g.fillRect(-6,-64,12,17);g.rotate(Math.PI/4)}
      g.beginPath();g.arc(0,0,41,0,Math.PI*2);g.strokeStyle='#ffdf95';g.lineWidth=4;g.stroke()
      g.font='bold '+(n>999?31:37)+'px Georgia';g.textAlign='center';g.fillText(n,0,12)
   })
   const stripe=paint(128,24,g=>{g.fillStyle=color;g.fillRect(0,0,128,24);g.fillStyle='#ffe9be';for(let j=0;j<8;j++)g.fillRect(j*16,2,5,17);g.fillStyle='#0007';g.fillRect(0,19,128,5)})
   const top=new T.MeshBasicMaterial({map:cap}),side=new T.MeshBasicMaterial({map:stripe})
   const mat=[side,top,top];assets.set(n,mat);return mat
 }
 function units(sum){
   let a=[]
   if(sum>20000){const bundle=Math.floor(sum/10000)*1000;for(let i=0;i<10;i++)a.push(bundle);sum-=bundle*10}
   for(const [v,min] of [[1000,5000],[500,1500],[100,500],[50,50],[25,25]])while(sum>=min){a.push(v);sum-=v}
   if(sum>0)a.push(sum)
   return a
 }
 const spot=(x,z,i)=>new T.Vector3(x+(Math.floor(i/9)%4)*.068,1.006+i%9*.0092,z-Math.floor(i/36)*.068)
 let id,spots,bank,initial
 function pile(sum,x,z,who,offset=0){
   units(sum).forEach((value,i)=>{
     const m=new T.Mesh(geom,material(value));m.position.copy(spot(x,z,offset+i));
     if(game==='poker'&&who>=0){
       const p=spots[who],k=offset+i
       const side=(p.solo?-1:1)*((p.solo?.225:spots.length===10?.093:.143)+(Math.floor(k/9)%2)*.07)
       const radial=(p.solo?.025:.187)+Math.floor(k/18)*.071
       m.position.set(p.x-side*p.dz-radial*p.dx,m.position.y,p.z+side*p.dx-radial*p.dz)
     }
     m.rotation.y=i*.4
     scene.add(m);live.push({m,value,who})
   })
 }
 function sync(state,online){

   const t=state?.table
   const key=JSON.stringify([online,t?.you,t?.id,t?.pot,t?.seats?.map(p=>[p.stack,p.street_bet]),t?.players?.map(p=>p.hands.map(h=>h.bet))])
   if(key===id)return
   const prior=spots,old=initial
   id=key;spots=chipPlaces(game,state,online)
   live.forEach(c=>scene.remove(c.m));live.length=0
   if(!t){initial=null;return}
   bank=[-.105,Z-.16]
   const poker=game==='poker'
   if(poker)pile(t.pot||0,...bank,-1)
   initial=t
   for(const p of spots){
     if(poker){
       const player=t.seats[p.index]
       pile(player.stack||0,p.x,p.z,p.index)
       const delta=old?.id===t.id?(player.street_bet||0)-(old.seats[p.index]?.street_bet||0):0
       if(delta>0&&!window.gameReduced&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
         const start=live.length;pile(delta,p.x,p.z,p.index)
         live.slice(start).forEach((c,i)=>{
           c.from=c.m.position.clone();c.to=spot(...bank,i)
           c.start=performance.now()+Math.min(i*35,330);c.duration=510;c.transient=true
         })
       }
     }else{
       const hands=t.players[p.index].hands
       hands.forEach((h,j)=>{
         const off=(j-(hands.length-1)/2)*p.width/hands.length
         pile(h.bet||0,p.x-.24*p.dx+off*p.dz,p.z-.24*p.dz-off*p.dx,-1)
       })
     }
   }
 }
 function draw(now){
   for(const c of live)if(c.from){
     const u=c.duration?Math.max(0,Math.min(1,(now-c.start)/c.duration)):1
     c.m.position.lerpVectors(c.from,c.to,u*u*(3-2*u));c.m.position.y+=Math.sin(u*Math.PI)*.066
     c.m.rotation.y=u*4;c.m.rotation.z=.13*Math.sin(u*Math.PI)
     if(u===1){c.from=null;if(c.transient)c.m.visible=false}
   }
 }
 return {sync,draw,dispose(){geom.dispose();for(const mat of assets.values())for(const m of new Set(mat)){m.map.dispose();m.dispose()}}}
}

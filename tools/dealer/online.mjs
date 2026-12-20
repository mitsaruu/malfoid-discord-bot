// Coordinates belong to the table. Seat zero is the host, never the camera.
export const Z=1.156,R=1.09
const angles={1:[0],2:[-90,90],6:[0,-54,-105,-146,117,59],7:[0,-46,-92,-138,138,92,46],10:[16,-16,-48,-80,-112,-144,144,112,80,48]}
export function places(game,state){
 const t=state?.table;if(!t)return []
 const list=game==='poker'?t.seats:t.players
 return list.map((p,index)=>{
   const a=(angles[list.length]?.[index]??(index-(list.length-1)/2)*Math.min(64,274/(list.length-1)))*Math.PI/180
   const x=.824*Math.sin(a),z=Z+.824*Math.cos(a)
   const yaw=Math.atan2(x,z-Z)
   const dx=Math.sin(yaw),dz=Math.cos(yaw)
   const distance=.805
   const width=game==='blackjack'?Math.min(.94,4.35/list.length):list.length>7?.255:.28
   return {front:index===(game==="poker"?t.you:list.findIndex(v=>v.id===state.user_id)),index,x,z,width,yaw,hero:index===0,dx,dz,eyeX:x+distance*dx,eyeZ:z+distance*dz,
     labelX:1.395*Math.sin(a),labelZ:Z+1.395*Math.cos(a)}
 })
}
export function chipPlaces(game,state,online){
 const seats=places(game,state)
 if(game!=='poker'||online)return seats
 // Heads-up against the dealer uses two fixed hands, independent of the button.
 return seats.map(p=>({...p,solo:true,x:0,z:Z+(p.front?.815:-.71),dx:0,dz:p.front?1:-1}))
}
export function onlineCards(game,state,narrow){
 const t=state?.table;if(!t)return []
 if(t.status==='lobby'||t.phase==='lobby')return []
 const poker=game==='poker',loc=places(game,state,narrow),items=[]
 const total=loc.length+(poker?0:1)
 function hand(key,cards,x,z,span,order,seat,max){
   const w=Math.min(max,span/(1+1.145*(cards.length-1))),step=Math.min(w*1.23,(span-w)/Math.max(1,cards.length-1))
   const p=loc[seat],yaw=p?.yaw||0
   cards.forEach((value,i)=>{
     const offset=(i-(cards.length-1)/2)*step
     items.push({key:key+'/'+i,value,i,seat:seat<0?undefined:seat,yaw,x:x+offset*Math.cos(yaw),z:z-offset*Math.sin(yaw),w,order:i*total+order})
   })
 }
 for(const {index,x,z,width,hero} of loc){
   if(poker){
     const s=t.seats[index];hand('p'+index,s.cards??(s.folded||t.status==="finished"?[]:[null,null]),x,z,width,(index-(t.dealer??0)-1+total)%total,index,loc.length>7?.104:.119)
   }else{
     const hs=t.players[index].hands,slot=width/hs.length
     hs.forEach((h,j)=>hand('p'+index+'/'+j,h.cards,x+(j-(hs.length-1)/2)*slot*loc[index].dz,z-(j-(hs.length-1)/2)*slot*loc[index].dx,slot*.87,index+j*16*total,index,.132))
   }
 }
 if(poker){
   const w=.132
   t.board.forEach((value,i)=>items.push({key:'b'+i,value,i,x:(i-2)*w*1.245,z:Z+.082,w,order:total*2+i}))
 }else hand('d',t.dealer?.cards??[],0,Z-.40,.56,total-1,-1,.123)
 return items.sort((a,b)=>a.order-b.order)
}

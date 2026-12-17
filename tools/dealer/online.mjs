// Table coordinates, clockwise. Keep the local seat in the near row, even
// when other players fold. Spectators share a fixed view from seat zero.
export function places(game,state,narrow) {
  const t=state?.table;
  if(!t)return [];
  const poker=game==='poker';
  const people=poker?t.seats:t.players;
  const n=people.length;
  const you=poker?t.you:people.findIndex(p=>p.id===state.user_id);
  const near=n<=4?n:Math.ceil(n/2);
  return people.map((p,index)=>{
    const slot=(index-Math.max(0,you??0)+Math.floor(near/2)+n)%n;
    const front=slot<near;
    const count=front?near:n-near;
    const column=front?near-1-slot:slot-near;
    const span=front?(narrow ? .735:1.13):poker?(narrow?1:1.53):(narrow ? .88:1.31);
    const width=Math.min(.46,span/count);
    return {index,front,width,x:(column-(count-1)/2)*width,z:front?1.075:poker ? .49:.806};
  });
}

export function onlineCards(game,state,narrow){
  const t=state?.table,items=[];
  const poker=game==='poker';
  if(!t||t.status==='lobby'||t.phase==='lobby')return items;
  const seats=places(game,state,narrow);
  const n=seats.length;
  function hand(id,cards,x,z,span,order,seat){
    const w=Math.min(id==='d'&&n>4 ? .119 : .145,span/(1+.53*(cards.length-1)));
    const step=Math.min(w*1.065,(span-w)/Math.max(1,cards.length-1));
    cards.forEach((value,i)=>items.push({
      key:id+'/'+i,value,i,seat,x:x+(i-(cards.length-1)/2)*step,z,w,order:order(i)
    }));
  }
  for(const {index,x,z,width} of seats){
    if(poker){
      const s=t.seats[index];
      const cards=s.cards??(s.folded||t.status==='finished'?[]:[null,null]);
      hand('p'+index,cards,x,z,width*.9,i=>i*n+(index-t.dealer-1+n)%n,index);
    }else{
      const hands=t.players[index].hands;
      hands.forEach((h,j)=>{
        const slot=width/hands.length;
        hand('p'+index+'/'+j,h.cards,x+(j-(hands.length-1)/2)*slot,z,slot*.91,
          i=>i*(n+1)+index+j*(n+1)*16,index);
      });
    }
  }
  if(poker){
    const w=narrow ? .13:.148;
    t.board.forEach((value,i)=>items.push({key:'b'+i,value,i,x:(i-2)*w*1.067,z:.782,w,order:n*2+i}));
  }else{
    hand('d',t.dealer?.cards??[],0,n>4 ? .441:.55,narrow ? .8:1,i=>i*(n+1)+n);
  }
  return items.sort((a,b)=>a.order-b.order);
}

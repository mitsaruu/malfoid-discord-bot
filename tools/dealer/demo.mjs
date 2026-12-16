// Offline preview only. Never bundled in the server's client.
const ranks = '2 3 4 5 6 7 8 9 10 J Q K A'.split(' ');
function shoe(first=[]){
  const cards=[...'♥♦♠♣'].flatMap(s=>ranks.map(r=>r+s)).filter(c=>!first.includes(c));
  for(let i=cards.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1));
    [cards[i],cards[j]]=[cards[j],cards[i]];
  }
  return [...cards,...first.slice().reverse()];
}
const value=c=>ranks.indexOf(c.slice(0,-1))+2;
const points=c=>value(c)===14?11:Math.min(10,value(c));
function score(cards){
  let sum=cards.reduce((s,c)=>s+points(c),0);
  for(const card of cards)if(sum>21&&points(card)===11)sum-=10;
  return sum;
}
export function blackjack(){
  let balance=2000,round=0,deck,hands=[],dealer=[],active=0;
  const hand=(cards,bet)=>({cards,bet,done:score(cards)>=21});
  function options(){
    const h=hands[active];
    if(!h)return ['join'];
    const actions=['hit','stand'];
    if(h.bet<=balance&&h.cards.length===2){
      actions.push('double');
      if(hands.length<4&&points(h.cards[0])===points(h.cards[1]))actions.push('split');
    }
    return actions;
  }
  function move(action,{bet}={}){
    if(action!=='state'&&!options().includes(action))throw Error('Этот ход недоступен');
    if(action==='join'){
      bet=Number(bet);
      if(!Number.isSafeInteger(bet)||bet<10||bet>balance)throw Error('Проверьте ставку');
      deck=shoe(round++===0?['8♠','K♦','8♥','6♣']:[]);
      balance-=bet;
      const a=deck.pop(),b=deck.pop();
      hands=[hand([a,deck.pop()],bet)];dealer=[b,deck.pop()];active=0;
      if(score(dealer)===21)hands[0].done=true;
    }else if(action!=='state'){
      const h=hands[active];
      if(action==='split'){
        balance-=h.bet;
        const split=h.cards.map(c=>hand([c,deck.pop()],h.bet));
        if(points(h.cards[0])===11)split.forEach(h=>h.done=true);
        hands.splice(active,1,...split);
      }else{
        if(action==='double'){balance-=h.bet;h.bet*=2}
        if(action!=='stand')h.cards.push(deck.pop());
        h.done=action!=='hit'||score(h.cards)>=21;
      }
    }
    while(hands[active]?.done)active++;
    const finished=active===hands.length;
    if(finished&&hands.length&&!hands[0].outcome){
      const natural=cards=>cards.length===2&&score(cards)===21;
      if(hands.some(h=>score(h.cards)<=21&&!(hands.length===1&&natural(h.cards))))
        while(score(dealer)<17)dealer.push(deck.pop());
      const d=score(dealer);
      for(const h of hands){
        const p=score(h.cards),bj=hands.length===1&&natural(h.cards);
        h.outcome=p>21?'bust':natural(dealer)?bj?'push':'loss':bj?'blackjack':p===d?'push':d>21||p>d?'win':'loss';
        h.payout=Math.floor(h.bet*({win:2,push:1,blackjack:2.5}[h.outcome]||0));balance+=h.payout;
      }
      if(balance<10)balance=2000;
    }
    return structuredClone({user_id:'me',balance,min_bet:10,max_bet:balance,max_players:7,actions:options(),
      table:!round?null:{id:String(round),phase:finished?'result':'playing',current_user:'me',
        dealer:{cards:finished?dealer:[dealer[0],null],total:finished?score(dealer):points(dealer[0])},
        players:[{id:'me',name:'Вы',bet:hands[0].bet,hands:hands.map((h,i)=>({...h,total:score(h.cards),active:i===active}))}]}});
  }
  move('join',{bet:100});
  return move;
}

// Compare the best five-card subset, including wheel straights and all kickers.
export function strength(cards){
  if(cards.length>5)return Math.max(...cards.map((_,i)=>strength(cards.filter((_,j)=>j!==i))));
  const v=cards.map(value).sort((a,b)=>b-a);
  const groups=[...new Set(v)].map(x=>[v.filter(y=>y===x).length,x]).sort((a,b)=>b[0]-a[0]);
  const flush=cards.every(c=>c.at(-1)===cards[0].at(-1));
  const high=groups.length===5?(v[0]-v[4]===4?v[0]:v.join()==='14,5,4,3,2'?5:0):0;
  const a=groups[0][0],b=groups[1][0];
  const rank=flush&&high?8:a===4?7:a===3&&b===2?6:flush?5:high?4:a===3?3:b===2?2:a===2?1:0;
  const key=high?[high]:groups.map(g=>g[1]);
  return rank*1e6+key.reduce((s,x,i)=>s+x*15**(4-i),0);
}
export function poker(){
  let t,deck,id=0,hole;
  function pay(i,n){
    const s=t.seats[i];n=Math.min(s.stack,n);
    s.stack-=n;s.committed+=n;s.street_bet+=n;s.all_in=!s.stack;t.pot+=n;
  }
  function finish(winner){
    if(winner==null){
      const a=strength([...t.seats[0].cards,...t.board]),b=strength([...hole,...t.board]);
      t.seats[1].cards=hole;t.seats[0].rank=Math.floor(a/1e6);t.seats[1].rank=Math.floor(b/1e6);
      winner=a===b?-1:a>b?0:1;
    }
    const winners=winner<0?[0,1]:[winner];
    t.status='finished';t.actor=null;t.actions=null;t.pots=[{amount:t.pot,winners}];
    t.seats.forEach((s,i)=>{s.won=winners.includes(i)?t.pot/winners.length:0;s.returned=0;s.stack+=s.won});
  }
  function next(){
    if(t.board.length===5)return finish();
    t.street=['flop','turn','river'][Math.max(0,t.board.length-2)];
    t.board.push(deck.pop());if(t.board.length===1)t.board.push(deck.pop(),deck.pop());
    t.seats.forEach(s=>s.street_bet=0);
    if(t.seats.some(s=>!s.stack))return next();
    const [me,bot]=t.seats;
    const good=strength([...hole,...t.board])>=1e6;
    const amount=Math.min(me.stack,bot.stack,(good||Math.random()<.22)?Math.max(10,Math.floor(t.pot*.36)):0);
    pay(1,amount);t.last_action={seat:1,kind:amount?'bet':'check',amount};
  }
  function move(action,{amount}={}){
    if(action==='solo_start'){
      if(t?.status==='playing')throw Error('Раздача продолжается');
      const stacks=t?.seats.every(s=>s.stack>=10)?t.seats.map(s=>s.stack):[200,200];
      deck=shoe(id++?[]:['A♠','Q♥','J♣','10♣','Q♣','9♦','4♠']);
      const seats=stacks.map((stack,i)=>({stack,id:i?null:'me',name:i?'Malfoid':'Вы',bot:!!i,
        cards:i?null:[deck.pop(),deck.pop()],rank:null,street_bet:0,committed:0}));
      hole=[deck.pop(),deck.pop()];
      t={id:String(id),you:0,actor:0,status:'playing',street:'preflop',board:[],dealer:0,turn:0,
        small_blind_seat:0,big_blind_seat:1,pot:0,seats};
      pay(0,5);pay(1,10);
    }else if(action!=='state'){
      if(!t?.actions?.[action])throw Error('Этот ход недоступен');
      const [me,bot]=t.seats;
      if(action==='fold'){me.folded=true;finish(1)}
      else{
        const max=Math.min(me.stack+me.street_bet,bot.stack+bot.street_bet);
        const to=action==='raise'?amount:action==='all_in'?max:bot.street_bet;
        if(!Number.isSafeInteger(to)||to>max||action==='raise'&&to<t.actions.raise.min)throw Error('Недопустимый размер ставки');
        pay(0,to-me.street_bet);
        const due=to-bot.street_bet;
        const pair=t.board.length?strength([...hole,...t.board])>=1e6:value(hole[0])===value(hole[1]);
        if(due>t.pot*.35&&!pair&&Math.random()<.53){
          bot.folded=true;t.last_action={seat:1,kind:'fold'};finish(0);
        }else{pay(1,due);next()}
      }
      t.turn++;
    }
    if(t?.status==='playing'){
      const [a,b]=t.seats;
      const max=Math.min(a.stack+a.street_bet,b.stack+b.street_bet);
      const min=b.street_bet+Math.max(10,b.street_bet);
      t.actions={check:b.street_bet===a.street_bet,call:b.street_bet-a.street_bet,
        fold:true,all_in:max>b.street_bet,raise:max>=min?{min,max,opening:!b.street_bet}:null};
    }
    return structuredClone({mode:'solo',training_stack:200,small_blind:5,big_blind:10,table:t});
  }
  move('solo_start');
  return move;
}

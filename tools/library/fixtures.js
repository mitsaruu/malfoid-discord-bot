const engines={blackjack:blackjack(),poker:poker()};
let balance=61885,seq=0,flip,spin,field,mines,hand,revision=0;
const clock={},users=['Luna','Vesper','Mira','Ash','Влад','Lev','Max','Sol'];
const wordGames={},day=new Date().toISOString().slice(0,10);
let language='ru';
const random=n=>Math.floor(Math.random()*n);
const next=()=>String(++seq);
function timer(k,length){
  clock[k]??=performance.now();
  const elapsed=performance.now()-clock[k];
  return {id:String(1+Math.floor(elapsed/length)),ms:Math.floor(elapsed%length)};
}
const {pets,cases,capacity,activeLimit,valueRate,olegCost}=caseData;
const format=n=>Number(n).toLocaleString('ru-RU');
const orders=new Map();
let secret=false;
const sprite=()=>secret?petImages['stellochka.webp']?.split(',')[1]:null;
function reject(message,status=400){throw Object.assign(new Error(message),{status})}
function draw(pack){
  let roll=Math.random()*100;
  const tier=pack.pool.find(r=>(roll-=r.chance)<0)||pack.pool.at(-1);
  const candidates=pack.pets.filter(p=>p.rarity===tier.rarity);
  return candidates[random(candidates.length)];
}
function entry(pet,lvl=1,active=true,id=next()){
  const raw=pet.income*(4+lvl-1)/4;
  const rate=pet.key==='fat_oleg'?pet.income+lvl-1:raw%2===0.5?Math.floor(raw):Math.round(raw);
  const cost=pet.key==='fat_oleg'?olegCost:pet.income*20*lvl;
  return {id,pet,level:String(lvl),active,rate,income:format(active?rate:0)+'/ч',income_rate:format(rate)+'/ч',
    sale_price:String(rate*valueRate),upgrade_price:lvl===5?null:String(cost)};
}
let owned=pets.slice(0,8).map((pet,i)=>entry(pet,i%4+1,i<4));
let offers=[{id:'one',sender:'1',recipient:'preview',sender_name:'Luna',recipient_name:'Влад',offered:pets[12],requested:pets[1],status:'pending'}];
const openings=pets.slice(0,7).map((pet,i)=>({id:next(),name:users[i],case_key:cases[i%3].id,pet}));
function collection(path,b){
  const info={name:'Влад',balance:String(balance),inventory_full:false};
  if(path==='api/cases')return {...info,cases,balance:format(balance),inventory_full:owned.length>=capacity,secret_unlocked:secret,secret_sprite:sprite()};
  if(path.endsWith('/history'))return {openings};
  if(path.endsWith('/leaderboard'))return {players:users.map((name,i)=>({name,id:String(i),xp:i*980,chat_level:4+i,income:1350-70*i,balance:85000-6200*i,pets:pets.slice(i,i+3)}))};
  if(path.endsWith('/trades')){
    if(b?.action==='create')offers.unshift({id:next(),sender:'preview',sender_name:'Влад',recipient:'1',recipient_name:'Luna',offered:owned.find(p=>p.id===b.offered)?.pet,requested:pets[12],status:'pending'});
    else if(b)offers=offers.filter(o=>o.id!==b.id);
    return {viewer:'preview',offers,pets:[...owned.map(p=>({...p,owner:'preview',name:'Влад'})),{id:'other',owner:'1',pet:pets[12],name:'Luna'}]};
  }
  if(path.endsWith('/open')){
    if(orders.has(b.request_id))return orders.get(b.request_id);
    const pack=cases.find(c=>c.id===b.case);
    if(!pack||pack.cost!==b.expected_price)reject('Цена изменилась',409);
    if(owned.length>=capacity)reject('Склад заполнен');
    if(balance<+pack.cost)reject('Недостаточно монет');
    const pet=draw(pack),item=entry(pet,1,owned.filter(x=>x.active).length<activeLimit);
    balance-=Number(pack.cost);owned.unshift(item);
    openings.unshift({id:next(),name:'Влад',me:true,pet,case_key:b.case});
    if(pet.key==='stellochka')secret=true;
    const outcome={balance:format(balance),pet,income:item.income_rate,sale_price:format(item.sale_price),
      inventory_full:owned.length>=capacity,sprite:pet.key==='stellochka'?sprite():null};
    orders.set(b.request_id,outcome);
    return outcome;
  }
  if(path.endsWith('/sell')){
    for(const p of owned)if(b.ids.includes(p.id))balance+=Number(p.sale_price);
    owned=owned.filter(p=>!b.ids.includes(p.id));
  }
  if(path.endsWith('/move')){
    const p=owned.find(p=>p.id===b.id),swap=owned.find(p=>p.id===b.replace);
    if(b.active&&!swap&&owned.filter(p=>p.active).length>=activeLimit)reject('Нет свободных мест');
    if(swap)swap.active=false;
    p.active=b.active;
  }
  if(path.endsWith('/upgrade')){
    const p=owned.find(p=>p.id===b.id);
    if(!p?.upgrade_price||p.level!==String(b.level))reject('Проверьте уровень питомца');
    if(balance<+p.upgrade_price)reject('Недостаточно монет');
    balance-=Number(p.upgrade_price);p.level=String(+p.level+1);
  }
  owned=owned.map(p=>entry(p.pet,+p.level,p.active,p.id));
  return {...info,balance:format(balance),hourly_income:String(owned.reduce((n,p)=>p.active?n+p.rate:n,0)),
    inventory_full:owned.length>=capacity,capacity,active_limit:activeLimit,pets:owned,secret_sprite:sprite(),
    upgrade_targets:pets.filter(p=>!['secret','beyond'].includes(p.rarity)).map(pet=>({pet,sale_price:String(pet.income*valueRate),income:format(pet.income)+'/ч'}))};
}
function word(path,b){
  if(path.includes('rating')){
    const top=users.map((name,i)=>({id:String(i),rank:i+1,name,wins:12-i,average:2.5+.2*i}));
    return {month:day.slice(0,7),top,me:{...top[4],played:10,distribution:[0,1,3,2,2,0]}};
  }
  if(path.endsWith('players'))return {players:[]};
  if(b?.lang)language=b.lang;
  const s=wordGames[language]??={lang:language,day,balance,rows:[],letters:{},max_guesses:6,rewards:[600,400,300,200,150,100]};
  const answer=language==='ru'?'ветер':'wolke';
  if(path.endsWith('guess')&&!s.finished){
    const w=b.word,chars=[...answer];
    const marks=[...w].map((c,i)=>{if(c===answer[i]){chars[i]=null;return 'correct'}return 'absent'});
    [...w].forEach((c,i)=>{if(marks[i]!=='correct'&&chars.includes(c)){marks[i]='present';chars[chars.indexOf(c)]=null}if(s.letters[c]!=='correct')s.letters[c]=marks[i]});
    s.rows.push({word:w,marks});s.won=w===answer;s.finished=s.won||s.rows.length===6;
    if(s.finished)s.answer=answer;
  }
  return {state:s};
}
function minefield(action,b){
  if(action==='start'){
    mines=new Set();while(mines.size<b.mine_count)mines.add(random(25));
    field={id:next(),cells:Array(25).fill('hidden'),status:'active',remaining_ms:180000,stake:+b.bet,mine_count:b.mine_count,safe_count:0,multiplier:100};
    balance-=field.stake;
  }
  if(action==='reveal'&&field.status==='active'){
    if(mines.has(b.cell)){field.cells[b.cell]='hit';field.status='lost'}
    else{
      field.cells[b.cell]='safe';field.safe_count++;
      let factor=99;
      for(let j=0;j<field.safe_count;j++)factor*=(25-j)/(25-mines.size-j);
      field.multiplier=Math.floor(factor);field.cashout=Math.floor(field.stake*field.multiplier/100);
      if(field.safe_count===25-mines.size)action='cashout';
    }
  }
  if(action==='cashout'&&field.status==='active'){field.status='paid';field.payout=field.cashout;balance+=field.payout}
  if(field&&field.status!=='active')field.cells=field.cells.map((v,i)=>v==='hidden'?mines.has(i)?'mine':'safe':v);
  return {round:field,revision:field?.id,idle_seconds:180,house_edge_bps:100};
}
const symbols=['🍒','🍋','🔔','💎','7','portrait'].map((icon,i)=>({icon,name:['Вишня','Лимон','Колокол','Кристалл','Семёрка','Малфоид'][i],payouts:[2+i,4+i*2,8+i*5]}));
const paylines=[[1,1,1,1,1],[0,0,0,0,0],[2,2,2,2,2],[0,1,2,1,0],[2,1,0,1,2]].map((rows,i)=>({rows,name:'Линия '+(i+1)}));
function slots(action,b){
  if(!spin||action==='spin'){
    const boards=Array.from({length:b?.boards||1},()=>{
      const grid=Array.from({length:3},()=>Array.from({length:5},()=>random(6)));
      if(!spin)grid[1]=[0,0,0,2,3];
      const wins=[];let payout=0;
      paylines.forEach(({rows},line)=>{
        const symbol=grid[rows[0]][0];let count=1;
        while(count<5&&grid[rows[count]][count]===symbol)count++;
        if(count>2){const multiplier=symbols[symbol].payouts[count-3];wins.push({line,symbol,count,multiplier});payout+=multiplier*Number(b?.bet||10)}
      });
      return {wins,grid,payout};
    });
    spin={id:next(),stake:boards.length*Number(b?.bet||10),boards,payout:boards.reduce((v,c)=>v+c.payout,0)};
  }
  return {spin,symbols,paylines};
}
let wheel,flight;
function roulette(action,b){
  const {ms,id}=timer('wheel',18800);
  if(id!==wheel?.id)wheel={id,number:random(37),your_bets:[],bets:[],bet_count:0,player_count:0};
  wheel.phase=ms<10300?'betting':ms<15800?'spinning':'results';
  wheel.remaining_ms=(ms<10300?10300:ms<15800?15800:18800)-ms;
  wheel.duration_ms=5500;
  if(action==='bet'&&wheel.phase==='betting'){
    const bet={...b,amount:+b.bet,name:'Влад',user_id:'preview'};
    wheel.bets.push(bet);wheel.your_bets.push(bet);wheel.bet_count++;wheel.player_count=1;
  }
  return {round:wheel,round_id:id,user_id:'preview',max_bets:40,history:[7,27,17,0,9,5,14,32,28].map(number=>({number})),last_result:wheel.phase==='results'?wheel:null};
}
function rocket(action,b){
  const {ms,id}=timer('launch',22000);
  if(flight?.id!==id)flight={id,stake:null};
  const elapsed_ms=Math.max(0,Math.min(ms-6500,13000));
  const multiplier=Math.floor(100*2**(Math.max(0,(elapsed_ms-1200)/7000)**1.35));
  if(action==='start'){flight.stake=+b.bet;flight.auto=b.auto?Math.round(+b.auto*100):null}
  if(action==='cashout'||(flight.auto&&flight.auto<=multiplier&&!flight.payout))flight.payout=Math.floor(flight.stake*multiplier/100);
  Object.assign(flight,{elapsed_ms,multiplier,status:ms<6500?'countdown':ms<19500?'flying':'crashed',next_launch_ms:ms<6500?6500-ms:28500-ms,can_bet:ms<6500,can_cashout:ms>=6500&&ms<19500});
  return {flight,bets:users.slice(0,5).map((name,i)=>({name,id:String(i),stake:120+i*20,status:i*55+140<multiplier?'paid':'active',multiplier:i*55+140,payout:Math.floor((120+i*20)*(i*55+140)/100)})),history:[241,143,578,111,205,170,380].map((peak,i)=>({id:String(i),peak,players:[]}))};
}
function durak(action,b){
  const card=(rank,suit)=>({id:rank+suit,rank,suit});
  if(!hand||action==='start')hand={hand:[card('7','♦'),card('9','♠'),card('10','♣'),card('J','♥'),card('K','♠'),card('A','♦')],table:[],trump:card('6','♥'),status:'playing',opponent_count:6,deck_count:24,phase:'attack'};
  if(action==='move'){
    const attack=hand.hand.find(c=>c.id===b.card);
    if(attack){
      hand.hand=hand.hand.filter(c=>c!==attack);
      hand.table=[{attack,defense:card('A','♥')}];hand.phase='throw';
    }else{hand.table=[];hand.phase='attack'}
    if(!hand.hand.length)hand.status='won';
    revision++;
  }
  const attack=hand.phase==='attack';
  return {game:{...hand,revision:'demo-'+revision,actions:[attack?'attack':'pass'],legal_cards:attack?hand.hand.map(c=>c.id):[]}};
}
return async(path,b)=>{
  const [,area,k,a]=path.split('/');
  const action=area==='rocket'?k:a;
  let data;
  if(area==='ai')return structuredClone(chat(path,b));
  if(area==='weather')return weather(path);
  if(area==='libertify'){
    if(b)reject(offline);
    return {tracks:[],playlists:[],results:[]};
  }
  if(area==='library')return {balance,level:12,counts:{rocket:8,mines:3,blackjack:2,durak:4,poker:6,slots:2,words:5,roulette:6,cases:12,coinflip:1}};
  if(area==='cases')data=collection(path,b);
  else if(area==='rocket')data=rocket(action,b);
  else if(area==='games'){
    if(k==='exchange'||k==='forecasts')return market(k,a,b);
    if((engines[k]&&b?.mode==='online')||(k==='durak'&&a.startsWith('online_')))return serverTable(k,a);
    if(engines[k])data=engines[k](a,b);
    else if(k==='coinflip'){
      if(a==='flip'){
        const result=random(2)?'heads':'tails';
        flip={result,id:next(),stake:+b.bet,payout:result===b.side?b.bet*2:0};balance+=flip.payout-flip.stake;
      }
      data={flip};
    }else if(k==='slots')data=slots(a,b);
    else if(k==='mines')data=minefield(a,b);
    else if(k==='durak')data=durak(a,b);
    else if(k==='roulette')data=roulette(a,b);
  }else data=word(path,b);
  return structuredClone({balance,min_bet:10,max_bet:10000,...data});
};

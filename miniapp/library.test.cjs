const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const code=fs.readFileSync(require.resolve('./library.js'),'utf8');
const summary=Function(code+'\nreturn gameLobbySummary')();
const seats=[{id:'p',name:'Player',cards:['K♣','2♥']},{id:'v',name:'Visitor'}];
function poker(extra,mode='online'){
  return {game:'poker',mode,at:0,data:{min_buy_in:100,max_seats:10,
    table:{status:'playing',remaining_ms:5000,seats,actor:0,you:0,...extra}}};
}
function blackjack(phase,user='v'){
  return {game:'blackjack',mode:'online',at:100,data:{min_bet:10,max_players:7,user_id:user,
    table:{phase,players:seats,current_user:'v',remaining_ms:3000}}};
}
test('Only seated players resume live hands, including seat zero. Earliest turn first',()=>{
  const {games,rooms}=summary([poker({}),blackjack('playing'),poker({actor:1,remaining_ms:500},'solo')],200);
  assert.deepEqual(games.map(g=>[g.game,g.mode,g.turn]),[
    ['blackjack','online',true],['poker','online',true],['poker','solo',false]]);
  assert.equal(rooms.length,0);
});
test('Do not resume spectated, expired or settled games',()=>{
  assert.deepEqual(summary([poker({you:null}),poker({status:'finished'}),poker({remaining_ms:50}),
    blackjack('playing','other'),blackjack('result')],100),{rooms:[],games:[]});
});
test('Room previews include stakes but never hands or full rooms',()=>{
  const waiting=poker({status:'lobby',you:null}),full=poker({status:'lobby',you:null});
  full.data.max_seats=2;
  const {rooms,games}=summary([waiting,full,blackjack('lobby','other'),blackjack('lobby')],1);
  assert.deepEqual(rooms.map(r=>[r.game,r.n,r.max,r.price]),[
    ['poker',2,10,'Взнос от 100'],['blackjack',2,7,'Ставка от 10']]);
  assert.deepEqual(rooms[0].players,['Player','Visitor']);
  assert.ok(!JSON.stringify(rooms).includes('K♣'));
  assert.equal(games.length,1);
  assert.equal(games[0].turn,false);
});
test('Durak room ID, stake and active mode survive selection',()=>{
  const room={id:'id-42',mode:'transfer',players:seats,capacity:4,stake:25};
  const item={game:'durak',mode:'online',data:{rooms:[room],you:'v'}};
  const {rooms}=summary([item]);
  assert.equal(rooms[0].id,room.id);
  assert.equal(rooms[0].price,'Переводной · 25 мон.');
  item.data.room={...room,status:'playing',game:{turn:'v'}};
  const active=summary([item]);
  assert.equal(active.rooms.length,0);
  assert.equal(active.games[0].turn,true);
});
test('Only pending solo games appear and words preserve the server language',()=>{
  const {games}=summary([{game:'durak',mode:'solo',data:{game:{status:'playing',hand:['7']}}},
    {game:'mines',data:{round:{status:'active',safe_count:2}}},
    {game:'words',data:{players:[{me:true,marks:[[]],finished:false}],lang:'de'}},
    {game:'mines',data:{round:{status:'paid'}}},{game:'words',data:{players:[{me:false,marks:[[]]},{me:true,marks:[]}],lang:'ru'}}]);
  assert.deepEqual(games.map(g=>g.details),['Карт в руке · 1','Открыто клеток · 2','5 Buchstaben · 1 из 6']);
});

test('English word progress is labelled separately in the lobby',()=>{
  const {games}=summary([{game:'words',data:{players:[{me:true,marks:[[],[]],finished:false}],lang:'en'}}]);
  assert.equal(games[0].details,'5 Letters · 2 из 6');
});


test("public profile bridge requests only a valid pinned Discord member id",()=>{
 const request=Function(code+"\nreturn publicProfileRequest46")();
 assert.deepEqual(request("123456789012345678"),{studio:"visit",target:"123456789012345678"});
 assert.equal(request("123/456"),null);assert.equal(request("0"),null);assert.equal(request("1e9"),null);assert.equal(request({target:"123"}),null);
});
